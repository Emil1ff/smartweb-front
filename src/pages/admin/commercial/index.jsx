import {
  CheckCircle2,
  CreditCard,
  Globe2,
  KeyRound,
  LoaderCircle,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { TablePagination } from "@/components/ui/TablePagination";
import { useTablePagination } from "@/hooks/useTablePagination";
import { platformBillingApi } from "@/services/api";

const tabs = [
  ["providers", "Ödəniş inteqrasiyaları", KeyRound],
  ["plans", "Planlar", CreditCard],
  ["transactions", "Əməliyyatlar", RefreshCw],
  ["domains", "Domen nəzarəti", Globe2],
];

export default function CommercialCenterPage() {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [tab, setTab] = useState("providers");
  const [data, setData] = useState({ providers: [], plans: [], transactions: [], domains: [] });
  const [state, setState] = useState({ loading: true, error: "", message: "" });

  const reload = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const [providers, plans, transactions, domains] = await Promise.all([
        platformBillingApi.providers(language, token),
        platformBillingApi.plans(language, token),
        platformBillingApi.transactions(language, token),
        platformBillingApi.domains(language, token),
      ]);
      setData({
        providers: providers.data.providers ?? [],
        plans: plans.data.plans ?? [],
        transactions: transactions.data.transactions ?? [],
        domains: domains.data.domains ?? [],
      });
      setState((current) => ({ ...current, loading: false }));
    } catch (error) {
      setState({ loading: false, error: error.message, message: "" });
    }
  }, [language, token]);

  useEffect(() => {
    const timer = window.setTimeout(() => void reload(), 0);
    return () => window.clearTimeout(timer);
  }, [reload]);

  async function run(operation, success) {
    setState((current) => ({ ...current, loading: true, error: "", message: "" }));
    try {
      await operation();
      await reload();
      setState((current) => ({ ...current, message: success }));
    } catch (error) {
      setState({ loading: false, error: error.message, message: "" });
    }
  }

  return (
    <div className="dashboard-page">
      <header className="mb-6 rounded-3xl border border-indigo-100 bg-gradient-to-br from-white via-white to-indigo-50 p-6 shadow-sm">
        <p className="text-xs font-black uppercase tracking-[.18em] text-indigo-600">Commercial control plane</p>
        <h1 className="mt-2 text-3xl font-black text-slate-950">Ödəniş, plan və domen mərkəzi</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Provider açarlarını koddan kənarda idarə edin, Workspace planlarını müəyyənləşdirin və xüsusi domenlərin vəziyyətinə platforma səviyyəsində nəzarət edin.
        </p>
      </header>

      <nav className="mb-5 flex flex-wrap gap-2" aria-label="Commercial center sections">
        {tabs.map(([key, label, Icon]) => (
          <button
            className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition ${tab === key ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-200"}`}
            key={key}
            onClick={() => setTab(key)}
            type="button"
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </nav>

      {state.error && <Notice tone="error">{state.error}</Notice>}
      {state.message && <Notice>{state.message}</Notice>}
      {state.loading && data.providers.length === 0 ? (
        <div className="grid min-h-52 place-items-center rounded-3xl border border-slate-200 bg-white"><LoaderCircle className="size-7 animate-spin text-indigo-600" /></div>
      ) : tab === "providers" ? (
        <Providers key={data.providers.map((item) => `${item.key}:${item.version}`).join("|")} providers={data.providers} run={run} language={language} token={token} />
      ) : tab === "plans" ? (
        <Plans plans={data.plans} run={run} language={language} token={token} />
      ) : tab === "transactions" ? (
        <Transactions transactions={data.transactions} run={run} language={language} token={token} />
      ) : (
        <Domains domains={data.domains} run={run} language={language} token={token} />
      )}
    </div>
  );
}

function Providers({ providers, run, language, token }) {
  const [selectedKey, setSelectedKey] = useState(providers[0]?.key ?? "MANUAL");
  const provider = providers.find((item) => item.key === selectedKey);
  const [form, setForm] = useState(() => providerForm(provider));

  const save = () => run(
    () => platformBillingApi.saveProvider(language, token, selectedKey, {
      displayName: form.displayName,
      mode: form.mode,
      publicConfig: { instructions: form.instructions },
      ...(form.secretKey ? { secretKey: form.secretKey } : {}),
      ...(form.webhookSecret ? { webhookSecret: form.webhookSecret } : {}),
      ...(provider ? { version: provider.version } : {}),
    }),
    "Provider konfiqurasiyası şifrəli şəkildə saxlanıldı.",
  );

  return <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
    <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="px-2 text-xs font-black uppercase tracking-[.15em] text-slate-400">Provider reyestri</p>
      <div className="mt-3 space-y-2">
        {providers.map((item) => <button className={`w-full rounded-2xl border p-4 text-left ${selectedKey === item.key ? "border-indigo-300 bg-indigo-50" : "border-slate-100"}`} key={item.key} onClick={() => { setSelectedKey(item.key); setForm(providerForm(item)); }} type="button">
          <span className="flex items-center justify-between gap-2"><strong>{item.displayName}</strong><Status value={item.status} /></span>
          <span className="mt-2 block text-xs text-slate-500">{item.key} · {item.mode}</span>
        </button>)}
      </div>
      <button className="mt-3 w-full rounded-xl border border-dashed border-slate-300 px-3 py-3 text-sm font-bold text-slate-500" onClick={() => { setSelectedKey("STRIPE"); setForm(providerForm({ displayName: "Stripe", mode: "TEST" })); }} type="button">+ Yeni provider konfiqurasiyası</button>
    </section>
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-xl font-black">{selectedKey} konfiqurasiyası</h2><p className="mt-1 text-sm text-slate-500">Secret dəyərlər yalnız yazılır; server onları AES-256-GCM ilə şifrələyir və geri qaytarmır.</p></div>
        {provider && <Status value={provider.status} />}
      </div>
      {provider && !provider.adapterInstalled && <Notice tone="warning"><ShieldAlert className="size-4" /> Açar saxlanıla bilər, amma bu provider üçün backend adapteri quraşdırılmayıb. Aktivləşdirmə bloklanacaq.</Notice>}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Field label="Görünən ad" value={form.displayName} onChange={(value) => setForm({ ...form, displayName: value })} />
        <Select label="Rejim" value={form.mode} onChange={(value) => setForm({ ...form, mode: value })} options={["TEST", "LIVE"]} />
        <Field label={`API secret ${provider?.credentialMask ? `(${provider.credentialMask})` : ""}`} type="password" placeholder={provider?.credentialsConfigured ? "Dəyişmirsə boş saxlayın" : "Secret açarı daxil edin"} value={form.secretKey} onChange={(value) => setForm({ ...form, secretKey: value })} />
        <Field label="Webhook secret" type="password" placeholder="Dəyişmirsə boş saxlayın" value={form.webhookSecret} onChange={(value) => setForm({ ...form, webhookSecret: value })} />
        <label className="md:col-span-2"><span className="mb-1.5 block text-sm font-bold text-slate-700">İctimai ödəniş təlimatı</span><textarea className="min-h-24 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-indigo-400" value={form.instructions} onChange={(event) => setForm({ ...form, instructions: event.target.value })} /></label>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button onClick={save}>Konfiqurasiyanı saxla</Button>
        {provider?.status !== "ACTIVE" && <Button variant="secondary" disabled={!provider?.adapterInstalled} onClick={() => run(() => platformBillingApi.activateProvider(language, token, provider.key, provider.version), "Provider aktiv edildi.")}>Aktiv et</Button>}
        {provider?.status === "ACTIVE" && <Button variant="secondary" onClick={() => run(() => platformBillingApi.disableProvider(language, token, provider.key, provider.version), "Provider dayandırıldı.")}>Dayandır</Button>}
      </div>
    </section>
  </div>;
}

function Plans({ plans, run, language, token }) {
  return <section className="grid gap-4 lg:grid-cols-2">
    {plans.map((plan) => <PlanCard key={plan.id} plan={plan} onSave={(body) => run(() => platformBillingApi.savePlan(language, token, plan.code, body), `${plan.code} planı yeniləndi.`)} />)}
  </section>;
}

function PlanCard({ plan, onSave }) {
  const [editing, setEditing] = useState(false);
  const [amount, setAmount] = useState(plan.amountMinor);
  const [entitlements, setEntitlements] = useState(JSON.stringify(plan.entitlements, null, 2));
  return <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
    <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-black text-indigo-600">{plan.code}</p><h2 className="mt-1 text-xl font-black">{plan.name}</h2></div><Status value={plan.status} /></div>
    <p className="mt-3 text-sm text-slate-500">{plan.description}</p>
    <p className="mt-5 text-3xl font-black">{(plan.amountMinor / 100).toFixed(2)} <small className="text-sm text-slate-500">{plan.currency}/{plan.interval === "MONTHLY" ? "ay" : "il"}</small></p>
    {editing ? <div className="mt-5 space-y-3"><Field label="Qiymət (qəpiklə)" type="number" value={amount} onChange={(value) => setAmount(Number(value))} /><label><span className="mb-1.5 block text-sm font-bold">Entitlements JSON</span><textarea className="min-h-56 w-full rounded-xl border border-slate-200 p-3 font-mono text-xs" value={entitlements} onChange={(event) => setEntitlements(event.target.value)} /></label><div className="flex gap-2"><Button onClick={() => { onSave({ name: plan.name, description: plan.description, amountMinor: amount, currency: plan.currency, interval: plan.interval, trialDays: plan.trialDays, status: plan.status, isPublic: plan.isPublic, entitlements: JSON.parse(entitlements), version: plan.version }); setEditing(false); }}>Saxla</Button><Button variant="secondary" onClick={() => setEditing(false)}>Ləğv et</Button></div></div> : <Button className="mt-5" variant="secondary" onClick={() => setEditing(true)}>Planı redaktə et</Button>}
  </article>;
}

function Transactions({ transactions, run, language, token }) {
  const pagination = useTablePagination(transactions, 20);
  if (!transactions.length) return <Empty text="Hələ ödəniş əməliyyatı yoxdur." />;
  return <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-4">Workspace</th><th className="p-4">Provider</th><th className="p-4">Məbləğ</th><th className="p-4">Status</th><th className="p-4">Tarix</th><th className="p-4" /></tr></thead><tbody>{pagination.rows.map((item) => <tr className="border-t border-slate-100" key={item.id}><td className="p-4 font-bold">{item.workspace?.name}</td><td className="p-4">{item.provider.key}</td><td className="p-4">{(item.amountMinor / 100).toFixed(2)} {item.currency}</td><td className="p-4"><Status value={item.status} /></td><td className="p-4 text-slate-500">{new Date(item.createdAt).toLocaleString()}</td><td className="p-4">{item.provider.key === "MANUAL" && item.status === "PENDING" && <Button onClick={() => run(() => platformBillingApi.confirmManual(language, token, item.id, item.version), "Ödəniş təsdiqləndi və plan aktivləşdi.")}>Təsdiqlə</Button>}</td></tr>)}</tbody></table></div><TablePagination {...pagination} /></section>;
}

function Domains({ domains, run, language, token }) {
  if (!domains.length) return <Empty text="Domen qeydi yoxdur." />;
  return <section className="grid gap-4 lg:grid-cols-2">{domains.map((domain) => <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm" key={domain.id}><div className="flex items-start justify-between gap-3"><div><h2 className="font-black">{domain.hostname}</h2><p className="mt-1 text-xs text-slate-500">{domain.application?.workspace?.name} / {domain.application?.name}</p></div><Status value={domain.status} /></div><div className="mt-4 flex flex-wrap gap-2 text-xs"><span className="rounded-lg bg-slate-100 px-2 py-1">{domain.type}</span><span className="rounded-lg bg-slate-100 px-2 py-1">TLS: {domain.tlsStatus}</span>{domain.isPrimary && <span className="rounded-lg bg-indigo-50 px-2 py-1 text-indigo-700">PRIMARY</span>}</div>{domain.type === "CUSTOM" && <div className="mt-4 flex gap-2">{domain.status === "SUSPENDED" ? <Button onClick={() => run(() => platformBillingApi.activateDomain(language, token, domain.id, { version: domain.version }), "Domen aktiv edildi.")}>Aktiv et</Button> : <Button variant="secondary" onClick={() => run(() => platformBillingApi.suspendDomain(language, token, domain.id, { version: domain.version, reason: "ROOT_REVIEW" }), "Domen dayandırıldı.")}>Dayandır</Button>}</div>}</article>)}</section>;
}

function providerForm(provider) { return { displayName: provider?.displayName ?? "", mode: provider?.mode ?? "TEST", instructions: provider?.publicConfig?.instructions ?? "", secretKey: "", webhookSecret: "" }; }
function Status({ value }) { const positive = ["ACTIVE", "SUCCEEDED", "PAID", "VERIFIED"].includes(value); return <span className={`rounded-full px-2.5 py-1 text-xs font-black ${positive ? "bg-emerald-50 text-emerald-700" : value === "PENDING" || value === "OPEN" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>{value}</span>; }
function Notice({ children, tone = "success" }) { return <div className={`my-4 flex items-center gap-2 rounded-xl border p-3 text-sm font-bold ${tone === "error" ? "border-rose-200 bg-rose-50 text-rose-700" : tone === "warning" ? "border-amber-200 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{tone === "success" && <CheckCircle2 className="size-4" />}{children}</div>; }
function Empty({ text }) { return <div className="grid min-h-52 place-items-center rounded-3xl border border-dashed border-slate-300 bg-white text-sm text-slate-500">{text}</div>; }
function Field({ label, onChange, ...props }) { return <label><span className="mb-1.5 block text-sm font-bold text-slate-700">{label}</span><input className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-400" onChange={(event) => onChange(event.target.value)} {...props} /></label>; }
function Select({ label, options, onChange, ...props }) { return <label><span className="mb-1.5 block text-sm font-bold text-slate-700">{label}</span><select className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" onChange={(event) => onChange(event.target.value)} {...props}>{options.map((option) => <option key={option}>{option}</option>)}</select></label>; }
