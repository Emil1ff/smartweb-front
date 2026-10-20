import {
  CheckCircle2,
  AppWindow,
  CreditCard,
  Globe2,
  KeyRound,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import { TablePagination } from "@/components/ui/TablePagination";
import { useTablePagination } from "@/hooks/useTablePagination";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { platformApplicationsApi, platformBillingApi } from "@/services/api";
import { liveTypeStartsWith } from "@/utils/liveEvents";
import {
  APPLICATION_ACTIONS,
  DOMAIN_ACTIONS,
  applicationLifecycle,
  effectiveApplicationStatus,
  hasApplicationAction,
  hasDomainAction,
  isApplicationDomainEvent,
  isPlatformSuspension,
  suspensionDetails,
} from "@/features/applicationLifecycle/applicationLifecyclePolicy";

const tabs = [
  ["providers", "Ödəniş inteqrasiyaları", KeyRound],
  ["plans", "Planlar", CreditCard],
  ["commerce", "Workspace commerce", ShieldAlert],
  ["transactions", "Əməliyyatlar", RefreshCw],
  ["applications", "Tətbiq lifecycle", AppWindow],
  ["domains", "Domen nəzarəti", Globe2],
];

const EMPTY_ENTITLEMENTS = {
  workspaces: { max: 1 },
  applications: { max: 1 },
  application_panels: { max: 2 },
  landing: { enabled: true, max: 1 },
  custom_domain: { enabled: false, max: 0 },
  team_members: { max: 2 },
  storage_mb: { max: 250 },
};

export default function CommercialCenterPage() {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [tab, setTab] = useState("providers");
  const [data, setData] = useState({
    providers: [],
    plans: [],
    commerceWorkspaces: [],
    transactions: [],
    applications: [],
    domains: [],
  });
  const [state, setState] = useState({ loading: true, error: "", message: "" });

  const reload = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const [providers, plans, commerce, transactions, applications, domains] = await Promise.all([
        platformBillingApi.providers(language, token),
        platformBillingApi.plans(language, token),
        platformBillingApi.commerceWorkspaces(language, token),
        platformBillingApi.transactions(language, token),
        platformApplicationsApi.list(language, token),
        platformBillingApi.domains(language, token),
      ]);
      setData({
        providers: providers.data.providers ?? [],
        plans: plans.data.plans ?? [],
        commerceWorkspaces: commerce.data.workspaces ?? [],
        transactions: transactions.data.transactions ?? [],
        applications: applications.data.applications ?? [],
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

  useLiveDomainEvent(
    (event) =>
      isApplicationDomainEvent(event) ||
      liveTypeStartsWith(
        event,
        "platform.billing.",
        "platform.payment.",
        "platform.workspace.",
        "platform.application.",
        "builder.application.",
      ),
    () => {
      void reload();
    },
    300,
  );

  async function run(operation, success) {
    setState((current) => ({ ...current, loading: true, error: "", message: "" }));
    try {
      await operation();
      await reload();
      setState((current) => ({ ...current, message: success }));
    } catch (error) {
      await reload();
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
        <div className="rounded-3xl border border-slate-200 bg-white"><PageState title="Kommersiya məlumatları yüklənir" type="loading" /></div>
      ) : tab === "providers" ? (
        <Providers key={data.providers.map((item) => `${item.key}:${item.version}`).join("|")} providers={data.providers} run={run} language={language} token={token} />
      ) : tab === "plans" ? (
        <Plans plans={data.plans} run={run} language={language} token={token} />
      ) : tab === "commerce" ? (
        <CommerceWorkspaces workspaces={data.commerceWorkspaces} run={run} language={language} token={token} />
      ) : tab === "transactions" ? (
        <Transactions transactions={data.transactions} />
      ) : tab === "applications" ? (
        <PlatformApplications applications={data.applications} busy={state.loading} run={run} language={language} token={token} />
      ) : (
        <Domains domains={data.domains} busy={state.loading} run={run} language={language} token={token} />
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
  const [creating, setCreating] = useState(false);
  return <section className="space-y-4">
    <div className="flex justify-end">
      <Button onClick={() => setCreating(true)}>+ Yeni plan</Button>
    </div>
    {creating && (
      <PlanEditor
        initial={{
          code: "",
          name: "",
          description: "",
          amountMinor: 0,
          currency: "AZN",
          interval: "MONTHLY",
          trialDays: 0,
          status: "DRAFT",
          isPublic: false,
          entitlements: EMPTY_ENTITLEMENTS,
        }}
        onCancel={() => setCreating(false)}
        onSave={(code, body) => run(async () => {
          await platformBillingApi.savePlan(language, token, code, body);
          setCreating(false);
        }, `${code} planı yaradıldı.`)}
      />
    )}
    <div className="grid gap-4 lg:grid-cols-2">
      {plans.map((plan) => (
        <PlanCard
          key={plan.id}
          plan={plan}
          onArchive={() => run(
            () => platformBillingApi.savePlan(language, token, plan.code, {
              name: plan.name,
              description: plan.description,
              amountMinor: plan.amountMinor,
              currency: plan.currency,
              interval: plan.interval,
              trialDays: plan.trialDays,
              status: "ARCHIVED",
              isPublic: false,
              entitlements: plan.entitlements,
              version: plan.version,
            }),
            `${plan.code} arxivləndi.`,
          )}
          onSave={(body) => run(
            () => platformBillingApi.savePlan(language, token, plan.code, body),
            `${plan.code} planı yeniləndi.`,
          )}
        />
      ))}
    </div>
  </section>;
}

function PlanCard({ plan, onSave, onArchive }) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    return (
      <PlanEditor
        initial={plan}
        onCancel={() => setEditing(false)}
        onSave={(code, body) => {
          onSave(body);
          setEditing(false);
        }}
      />
    );
  }
  const limits = plan.entitlements ?? {};
  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black text-indigo-600">{plan.code}</p>
          <h2 className="mt-1 text-xl font-black">{plan.name}</h2>
        </div>
        <Status value={plan.status} />
      </div>
      <p className="mt-3 text-sm text-slate-500">{plan.description}</p>
      <p className="mt-5 text-3xl font-black">
        {(plan.amountMinor / 100).toFixed(2)}{" "}
        <small className="text-sm text-slate-500">
          {plan.currency}/{plan.interval === "MONTHLY" ? "ay" : "il"}
        </small>
      </p>
      <ul className="mt-4 space-y-1 text-sm text-slate-600">
        <li>Workspace: {limits.workspaces?.max ?? "—"}</li>
        <li>Panel: {limits.application_panels?.max ?? "—"}</li>
        <li>Landing: {limits.landing?.enabled === false ? "bağlı" : limits.landing?.max ?? "—"}</li>
        <li>Üzv: {limits.team_members?.max ?? "—"}</li>
        <li>Saxlama: {limits.storage_mb?.max ?? "—"} MB</li>
        <li>Domen: {limits.custom_domain?.enabled ? limits.custom_domain?.max : "yox"}</li>
      </ul>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setEditing(true)}>Planı redaktə et</Button>
        {plan.status !== "ARCHIVED" && !plan.isSystem && (
          <Button variant="secondary" onClick={onArchive}>Arxivlə</Button>
        )}
      </div>
    </article>
  );
}

function PlanEditor({ initial, onSave, onCancel }) {
  const isCreate = !initial.id;
  const [form, setForm] = useState(() => ({
    code: initial.code ?? "",
    name: initial.name ?? "",
    description: initial.description ?? "",
    amountMinor: initial.amountMinor ?? 0,
    currency: initial.currency ?? "AZN",
    interval: initial.interval ?? "MONTHLY",
    trialDays: initial.trialDays ?? 0,
    status: initial.status ?? "DRAFT",
    isPublic: Boolean(initial.isPublic),
    version: initial.version,
    workspaces: Number(initial.entitlements?.workspaces?.max ?? 1),
    applications: Number(initial.entitlements?.applications?.max ?? 1),
    panels: Number(initial.entitlements?.application_panels?.max ?? 2),
    landingEnabled: initial.entitlements?.landing?.enabled !== false,
    landingMax: Number(initial.entitlements?.landing?.max ?? 1),
    domainEnabled: Boolean(initial.entitlements?.custom_domain?.enabled),
    domainMax: Number(initial.entitlements?.custom_domain?.max ?? 0),
    teamMembers: Number(initial.entitlements?.team_members?.max ?? 2),
    storageMb: Number(initial.entitlements?.storage_mb?.max ?? 250),
  }));
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  function submit() {
    const code = form.code.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]{1,39}$/.test(code)) {
      window.alert("Plan kodu A-Z ilə başlamalıdır (məs: STARTER).");
      return;
    }
    if (!form.name.trim()) {
      window.alert("Plan adı mütləqdir.");
      return;
    }
    onSave(code, {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      amountMinor: Number(form.amountMinor) || 0,
      currency: form.currency,
      interval: form.interval,
      trialDays: Number(form.trialDays) || 0,
      status: form.status,
      isPublic: form.isPublic,
      entitlements: {
        workspaces: { max: Number(form.workspaces) || 0 },
        applications: { max: Number(form.applications) || 0 },
        application_panels: { max: Number(form.panels) || 0 },
        landing: {
          enabled: form.landingEnabled,
          max: Number(form.landingMax) || 0,
        },
        custom_domain: {
          enabled: form.domainEnabled,
          max: form.domainEnabled ? Number(form.domainMax) || 0 : 0,
        },
        team_members: { max: Number(form.teamMembers) || 0 },
        storage_mb: { max: Number(form.storageMb) || 0 },
      },
      ...(form.version ? { version: form.version } : {}),
    });
  }

  return (
    <article className="rounded-3xl border border-indigo-200 bg-white p-6 shadow-sm lg:col-span-2">
      <h2 className="text-xl font-black">{isCreate ? "Yeni plan" : `${initial.code} redaktə`}</h2>
      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {isCreate && <Field label="Kod" value={form.code} onChange={(value) => set("code", value.toUpperCase())} placeholder="STARTER" />}
        <Field label="Ad" value={form.name} onChange={(value) => set("name", value)} />
        <Field label="Qiymət (qəpiklə)" type="number" value={form.amountMinor} onChange={(value) => set("amountMinor", value)} />
        <Select label="Interval" value={form.interval} onChange={(value) => set("interval", value)} options={["MONTHLY", "YEARLY"]} />
        <Select label="Status" value={form.status} onChange={(value) => set("status", value)} options={["DRAFT", "ACTIVE", "ARCHIVED"]} />
        <Select label="İctimai" value={form.isPublic ? "yes" : "no"} onChange={(value) => set("isPublic", value === "yes")} options={[["yes", "Bəli"], ["no", "Xeyr"]]} />
        <Field label="Workspace max" type="number" value={form.workspaces} onChange={(value) => set("workspaces", value)} />
        <Field label="Tətbiq max" type="number" value={form.applications} onChange={(value) => set("applications", value)} />
        <Field label="Panel max" type="number" value={form.panels} onChange={(value) => set("panels", value)} />
        <Field label="Landing max" type="number" value={form.landingMax} onChange={(value) => set("landingMax", value)} />
        <Select label="Landing aktiv" value={form.landingEnabled ? "yes" : "no"} onChange={(value) => set("landingEnabled", value === "yes")} options={[["yes", "Bəli"], ["no", "Xeyr"]]} />
        <Field label="Üzv max" type="number" value={form.teamMembers} onChange={(value) => set("teamMembers", value)} />
        <Field label="Saxlama MB" type="number" value={form.storageMb} onChange={(value) => set("storageMb", value)} />
        <Select label="Custom domain" value={form.domainEnabled ? "yes" : "no"} onChange={(value) => set("domainEnabled", value === "yes")} options={[["yes", "Bəli"], ["no", "Xeyr"]]} />
        <Field label="Domain max" type="number" value={form.domainMax} onChange={(value) => set("domainMax", value)} />
        <label className="md:col-span-2 xl:col-span-3">
          <span className="mb-1.5 block text-sm font-bold text-slate-700">Təsvir</span>
          <textarea className="min-h-20 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-indigo-400" value={form.description} onChange={(event) => set("description", event.target.value)} />
        </label>
      </div>
      <div className="mt-5 flex gap-2">
        <Button onClick={submit}>Saxla</Button>
        <Button variant="secondary" onClick={onCancel}>Ləğv et</Button>
      </div>
    </article>
  );
}

function CommerceWorkspaces({ workspaces, run, language, token }) {
  if (!workspaces.length) return <Empty text="Aktiv workspace yoxdur." />;
  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 p-5">
        <h2 className="text-lg font-black">Workspace commerce</h2>
        <p className="mt-1 text-sm text-slate-500">
          SmartWeb SaaS ödənişindən ayrı: workspace-in öz müştərilərindən ödəniş qəbul etməsinə icazə.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="p-4">Workspace</th>
              <th className="p-4">Tip</th>
              <th className="p-4">Apps</th>
              <th className="p-4">Üzvlər</th>
              <th className="p-4">Commerce</th>
              <th className="p-4" />
            </tr>
          </thead>
          <tbody>
            {workspaces.map((workspace) => (
              <tr className="border-t border-slate-100" key={workspace.id}>
                <td className="p-4 font-bold">{workspace.name}<span className="mt-1 block text-xs font-normal text-slate-500">{workspace.slug}</span></td>
                <td className="p-4">{workspace.type}</td>
                <td className="p-4">{workspace.applicationCount}</td>
                <td className="p-4">{workspace.memberCount}</td>
                <td className="p-4"><Status value={workspace.commerceEnabled ? "ACTIVE" : "DISABLED"} /></td>
                <td className="p-4">
                  <Button
                    variant="secondary"
                    onClick={() => run(
                      () => platformBillingApi.setWorkspaceCommerce(language, token, workspace.id, {
                        enabled: !workspace.commerceEnabled,
                        version: workspace.version,
                      }),
                      workspace.commerceEnabled
                        ? `${workspace.name} commerce dayandırıldı.`
                        : `${workspace.name} commerce aktiv edildi.`,
                    )}
                  >
                    {workspace.commerceEnabled ? "Dayandır" : "Aktiv et"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Transactions({ transactions }) {
  const pagination = useTablePagination(transactions, 20);
  if (!transactions.length) return <Empty text="Hələ ödəniş əməliyyatı yoxdur." />;
  return <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="p-4">Workspace</th><th className="p-4">Provider</th><th className="p-4">Məbləğ</th><th className="p-4">Status</th><th className="p-4">Tarix</th><th className="p-4" /></tr></thead><tbody>{pagination.rows.map((item) => <tr className="border-t border-slate-100" key={item.id}><td className="p-4 font-bold">{item.workspace?.name}</td><td className="p-4">{item.provider.key}</td><td className="p-4">{(item.amountMinor / 100).toFixed(2)} {item.currency}</td><td className="p-4"><Status value={item.status} /></td><td className="p-4 text-slate-500">{new Date(item.createdAt).toLocaleString()}</td><td className="p-4">{item.provider.key === "MANUAL" && item.status === "PENDING" && <span className="text-xs font-bold text-amber-700">Legacy checkout bağlanıb</span>}</td></tr>)}</tbody></table></div><TablePagination {...pagination} /></section>;
}

function PlatformApplications({ applications, busy, run, language, token }) {
  const [reasons, setReasons] = useState({});
  if (!applications.length) return <Empty text="Tətbiq qeydi yoxdur." />;
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      {applications.map((application) => {
        const status = effectiveApplicationStatus(application);
        const lifecycle = applicationLifecycle(application);
        const suspension = suspensionDetails(application);
        const canSuspend = hasApplicationAction(
          application,
          APPLICATION_ACTIONS.PLATFORM_SUSPEND,
        );
        const canReactivate =
          isPlatformSuspension(application) &&
          hasApplicationAction(
            application,
            APPLICATION_ACTIONS.PLATFORM_REACTIVATE,
          );
        const reason = reasons[application.id] ?? "ROOT_REVIEW";
        const reasonValid = /^[A-Z][A-Z0-9_]{2,63}$/.test(reason);
        return (
          <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm" key={application.id}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-black">{application.name}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {application.workspace?.name ?? application.workspaceId} · {application.slug}
                </p>
              </div>
              <Status value={status} />
            </div>
            <div className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
              <span className="rounded-lg bg-slate-100 px-2 py-1">Version #{lifecycle.version ?? "—"}</span>
              <span className="rounded-lg bg-slate-100 px-2 py-1">
                Əvvəlki status: {suspension.statusBeforeSuspension ?? "—"}
              </span>
              <span className="rounded-lg bg-amber-50 px-2 py-1 text-amber-800">
                Mənbə: {suspension.source ?? "—"}
              </span>
              <span className="rounded-lg bg-amber-50 px-2 py-1 text-amber-800">
                Səbəb: {suspension.reasonCode ?? "—"}
              </span>
            </div>
            {canSuspend && (
              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
                  onChange={(event) =>
                    setReasons((current) => ({
                      ...current,
                      [application.id]: event.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9_]/g, ""),
                    }))
                  }
                  placeholder="Reason code"
                  value={reason}
                />
                <Button
                  disabled={busy || !reasonValid}
                  variant="secondary"
                  onClick={() =>
                    run(
                      () =>
                        platformApplicationsApi.suspend(
                          language,
                          token,
                          application.id,
                          { version: lifecycle.version, reasonCode: reason.trim() },
                        ),
                      `${application.name} platform səviyyəsində dayandırıldı.`,
                    )
                  }
                >
                  Dayandır
                </Button>
              </div>
            )}
            {canReactivate && (
              <Button
                className="mt-4"
                disabled={busy}
                onClick={() =>
                  run(
                    () =>
                      platformApplicationsApi.reactivate(
                        language,
                        token,
                        application.id,
                        { version: lifecycle.version },
                      ),
                    `${application.name} platform suspension-dan çıxarıldı.`,
                  )
                }
              >
                Platform suspension-u aç
              </Button>
            )}
            {status === "SUSPENDED" && !canReactivate && (
              <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                Bu suspension platform mənbəli deyil və ya server reaktivasiya səlahiyyəti verməyib.
              </p>
            )}
          </article>
        );
      })}
    </section>
  );
}

function Domains({ domains, busy, run, language, token }) {
  if (!domains.length) return <Empty text="Domen qeydi yoxdur." />;
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      {domains.map((domain) => {
        const suspension = suspensionDetails(domain);
        const canSuspend = hasDomainAction(
          domain,
          DOMAIN_ACTIONS.PLATFORM_SUSPEND,
        );
        const canReactivate =
          isPlatformSuspension(domain) &&
          hasDomainAction(domain, DOMAIN_ACTIONS.PLATFORM_REACTIVATE);
        return (
          <article className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm" key={domain.id}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-black">{domain.hostname}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {domain.application?.workspace?.name} / {domain.application?.name}
                </p>
              </div>
              <Status value={domain.status} />
            </div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-slate-100 px-2 py-1">{domain.type}</span>
              <span className="rounded-lg bg-slate-100 px-2 py-1">TLS: {domain.tlsStatus}</span>
              {domain.isPrimary && <span className="rounded-lg bg-indigo-50 px-2 py-1 text-indigo-700">PRIMARY</span>}
            </div>
            {(suspension.source || suspension.reasonCode) && (
              <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs font-semibold text-amber-800">
                {suspension.source ?? "UNKNOWN"}
                {suspension.reasonCode ? ` · ${suspension.reasonCode}` : ""}
              </p>
            )}
            {domain.type === "CUSTOM" && (
              <div className="mt-4 flex gap-2">
                {canSuspend && (
                  <Button
                    disabled={busy}
                    variant="secondary"
                    onClick={() =>
                      run(
                        () =>
                          platformBillingApi.suspendDomain(language, token, domain.id, {
                            version: domain.version,
                            reasonCode: "ROOT_REVIEW",
                          }),
                        "Domen platform səviyyəsində dayandırıldı.",
                      )
                    }
                  >
                    Dayandır
                  </Button>
                )}
                {canReactivate && (
                  <Button
                    disabled={busy}
                    onClick={() =>
                      run(
                        () =>
                          platformBillingApi.reactivateDomain(language, token, domain.id, {
                            version: domain.version,
                          }),
                        "Platform domen suspension-u açıldı.",
                      )
                    }
                  >
                    Platform suspension-u aç
                  </Button>
                )}
              </div>
            )}
            {domain.status === "SUSPENDED" && !canReactivate && (
              <p className="mt-3 text-xs font-semibold text-slate-500">
                Başqa mənbənin suspension səbəbi bu səthdən təmizlənmir.
              </p>
            )}
          </article>
        );
      })}
    </section>
  );
}

function providerForm(provider) { return { displayName: provider?.displayName ?? "", mode: provider?.mode ?? "TEST", instructions: provider?.publicConfig?.instructions ?? "", secretKey: "", webhookSecret: "" }; }
function Status({ value }) { const positive = ["ACTIVE", "SUCCEEDED", "PAID", "VERIFIED"].includes(value); return <span className={`rounded-full px-2.5 py-1 text-xs font-black ${positive ? "bg-emerald-50 text-emerald-700" : value === "PENDING" || value === "OPEN" ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>{value}</span>; }
function Notice({ children, tone = "success" }) { return <div className={`my-4 flex items-center gap-2 rounded-xl border p-3 text-sm font-bold ${tone === "error" ? "border-rose-200 bg-rose-50 text-rose-700" : tone === "warning" ? "border-amber-200 bg-amber-50 text-amber-800" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>{tone === "success" && <CheckCircle2 className="size-4" />}{children}</div>; }
function Empty({ text }) { return <PageState title={text} type="empty" />; }
function Field({ label, onChange, ...props }) { return <label><span className="mb-1.5 block text-sm font-bold text-slate-700">{label}</span><input className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-indigo-400" onChange={(event) => onChange(event.target.value)} {...props} /></label>; }
function Select({ label, options, onChange, ...props }) {
  return (
    <label>
      <span className="mb-1.5 block text-sm font-bold text-slate-700">{label}</span>
      <select className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm" onChange={(event) => onChange(event.target.value)} {...props}>
        {options.map((option) => {
          const value = Array.isArray(option) ? option[0] : option;
          const text = Array.isArray(option) ? option[1] : option;
          return <option key={value} value={value}>{text}</option>;
        })}
      </select>
    </label>
  );
}
