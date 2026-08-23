import { ArrowLeft, Check, ReceiptText, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageState } from "@/components/ui/PageState";
import { TablePagination } from "@/components/ui/TablePagination";
import { useTablePagination } from "@/hooks/useTablePagination";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { workspaceBillingApi } from "@/services/api";
import { liveMatchesWorkspace, liveTypeStartsWith } from "@/utils/liveEvents";

export default function WorkspaceBillingPage() {
  const { workspaceId } = useParams();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [data, setData] = useState(null);
  const [plans, setPlans] = useState([]);
  const [providers, setProviders] = useState([]);
  const [providerKey, setProviderKey] = useState("");
  const [state, setState] = useState({ loading: true, error: "", message: "" });
  const [confirmAction, setConfirmAction] = useState(null);

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const [overview, availablePlans, availableProviders] = await Promise.all([
        workspaceBillingApi.overview(language, token, workspaceId),
        workspaceBillingApi.publicPlans(language),
        workspaceBillingApi.publicProviders(language),
      ]);
      const nextProviders = availableProviders.data.providers ?? [];
      setData(overview.data);
      setPlans(availablePlans.data.plans ?? []);
      setProviders(nextProviders);
      setProviderKey((current) => current || nextProviders[0]?.key || "");
      setState((current) => ({ ...current, loading: false }));
    } catch (error) {
      setState({ loading: false, error: error.message, message: "" });
    }
  }, [language, token, workspaceId]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useLiveDomainEvent(
    (event) =>
      liveMatchesWorkspace(event, workspaceId) &&
      liveTypeStartsWith(event, "platform.billing."),
    () => {
      void load();
    },
  );

  async function subscribe(plan) {
    if (!providerKey) {
      setState((current) => ({ ...current, error: "Aktiv ödəniş üsulu yoxdur." }));
      return;
    }
    setState({ loading: true, error: "", message: "" });
    try {
      const response = await workspaceBillingApi.checkout(language, token, workspaceId, {
        planCode: plan.code,
        providerKey,
        idempotencyKey: crypto.randomUUID(),
      });
      const instructions = response.data.checkout?.instructions?.text;
      await load();
      setState((current) => ({
        ...current,
        message: response.data.transaction.status === "SUCCEEDED"
          ? `${plan.name} planı aktivdir.`
          : `Ödəniş sorğusu yaradıldı. ${instructions ?? "Təsdiqdən sonra plan aktivləşəcək."}`,
      }));
    } catch (error) {
      setState({ loading: false, error: error.message, message: "" });
    }
  }

  async function cancelSubscription() {
    if (!data?.subscription?.version) return;
    setState({ loading: true, error: "", message: "" });
    try {
      await workspaceBillingApi.cancel(language, token, workspaceId, {
        version: data.subscription.version,
        atPeriodEnd: true,
      });
      await load();
      setState((current) => ({
        ...current,
        message: "Abunə dövrün sonunda ləğv olunacaq.",
      }));
    } catch (error) {
      setState({ loading: false, error: error.message, message: "" });
    }
  }

  const invoicePagination = useTablePagination(data?.invoices ?? [], 10);
  if (state.loading && !data) return <PageState type="loading" title="Plan məlumatları yüklənir" />;
  const effectiveCode = data?.effectivePlan?.code;
  const subscription = data?.subscription;
  const canCancel = subscription
    && ["ACTIVE", "TRIALING"].includes(subscription.status)
    && !subscription.cancelAtPeriodEnd
    && effectiveCode
    && effectiveCode !== "FREE";
  return <div className="dashboard-page">
    <Link className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-indigo-600" to="/studio/workspaces"><ArrowLeft className="size-4" /> İş sahələrinə qayıt</Link>
    <header className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <p className="text-xs font-black uppercase tracking-[.18em] text-indigo-600">Workspace billing</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl font-black">Plan və ödəniş</h1><p className="mt-2 text-sm text-slate-500">Plan bütün əlaqəli panellərə, landing-ə və domen limitlərinə birlikdə tətbiq olunur.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-2xl bg-emerald-50 px-4 py-2 text-sm font-black text-emerald-700">Cari plan: {effectiveCode ?? "FREE"}</span>
          {subscription?.cancelAtPeriodEnd && <span className="rounded-2xl bg-amber-50 px-4 py-2 text-sm font-black text-amber-700">Dövr sonunda ləğv</span>}
          {canCancel && <Button variant="secondary" onClick={() => setConfirmAction({ type: "cancel" })}>Abunəni ləğv et</Button>}
        </div>
      </div>
      <label className="mt-5 block max-w-sm"><span className="mb-2 block text-sm font-bold text-slate-700">Ödəniş üsulu</span><select className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm" onChange={(event) => setProviderKey(event.target.value)} value={providerKey}>{providers.map((provider) => <option key={provider.key} value={provider.key}>{provider.displayName} ({provider.mode})</option>)}</select>{!providers.length && <span className="mt-2 block text-xs font-bold text-rose-600">Root panelində aktiv ödəniş provider-i qurulmayıb.</span>}</label>
      {subscription?.status === "INCOMPLETE" || data?.transactions?.some((item) => item.status === "PENDING") ? (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-800">
          Manual ödəniş gözlənilir. Root təsdiqləyəndən sonra plan aktiv olacaq.
        </p>
      ) : null}
    </header>
    {state.error && <p className="mt-4 rounded-xl bg-rose-50 p-4 text-sm font-bold text-rose-700">{state.error}</p>}
    {state.message && <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm font-bold text-emerald-700">{state.message}</p>}

    <section className="mt-5 grid gap-4 lg:grid-cols-2">
      {plans.map((plan) => {
        const current = plan.code === effectiveCode;
        return <article className={`relative overflow-hidden rounded-3xl border bg-white p-6 shadow-sm ${current ? "border-indigo-400 ring-2 ring-indigo-100" : "border-slate-200"}`} key={plan.id}>
          {current && <span className="absolute right-4 top-4 rounded-full bg-indigo-600 px-3 py-1 text-xs font-black text-white">CARİ PLAN</span>}
          <span className="grid size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600"><Sparkles className="size-5" /></span>
          <h2 className="mt-5 text-2xl font-black">{plan.name}</h2><p className="mt-2 min-h-12 text-sm leading-6 text-slate-500">{plan.description}</p>
          <p className="mt-5 text-4xl font-black">{(plan.amountMinor / 100).toFixed(2)} <small className="text-sm text-slate-500">{plan.currency}/ay</small></p>
          <ul className="mt-5 space-y-2 text-sm text-slate-700"><Entitlement label="Xüsusi domen" value={plan.entitlements?.custom_domain?.enabled ? `${plan.entitlements.custom_domain.max} ədəd` : "Daxil deyil"} /><Entitlement label="Panel limiti" value={plan.entitlements?.application_panels?.max} /><Entitlement label="Komanda üzvü" value={plan.entitlements?.team_members?.max} /><Entitlement label="Saxlama" value={`${plan.entitlements?.storage_mb?.max ?? 0} MB`} /></ul>
          <Button className="mt-6 w-full" disabled={current || state.loading || !providerKey} onClick={() => plan.amountMinor > 0 ? setConfirmAction({ type: "subscribe", plan }) : subscribe(plan)} variant={current ? "secondary" : "primary"}>{current ? "Aktiv plan" : plan.amountMinor ? "Planı seç və ödə" : "Pulsuz plana keç"}</Button>
        </article>;
      })}
    </section>

    <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-xl bg-slate-100"><ReceiptText className="size-4" /></span><div><h2 className="font-black">Son hesablar</h2><p className="text-xs text-slate-500">Ödəniş və aktivləşmə tarixçəsi</p></div></div>
      <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs uppercase text-slate-400"><tr><th className="py-3">Nömrə</th><th>Plan</th><th>Məbləğ</th><th>Status</th><th>Tarix</th></tr></thead><tbody>{invoicePagination.rows.map((invoice) => <tr className="border-t border-slate-100" key={invoice.id}><td className="py-3 font-mono text-xs">{invoice.number}</td><td>{invoice.plan?.name}</td><td>{(invoice.totalMinor / 100).toFixed(2)} {invoice.currency}</td><td><strong>{invoice.status}</strong></td><td className="text-slate-500">{new Date(invoice.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table>{!data?.invoices?.length && <p className="py-8 text-center text-sm text-slate-500">Hələ hesab yaradılmayıb.</p>}<TablePagination {...invoicePagination} /></div>
    </section>
    {confirmAction && (
      <ConfirmDialog
        busy={state.loading}
        confirmLabel={confirmAction.type === "cancel" ? "Ləğv et" : "Ödə"}
        danger={confirmAction.type === "cancel"}
        description={
          confirmAction.type === "cancel"
            ? "Abunə dövrün sonunda ləğv edilsin?"
            : `${confirmAction.plan.name} planı üçün ödəniş sorğusu yaradılsın?`
        }
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          setConfirmAction(null);
          if (confirmAction.type === "cancel") cancelSubscription();
          else subscribe(confirmAction.plan);
        }}
        title={confirmAction.type === "cancel" ? "Abunəni ləğv et" : "Ödəniş təsdiqi"}
      />
    )}
  </div>;
}

function Entitlement({ label, value }) { return <li className="flex items-center justify-between gap-3"><span className="flex items-center gap-2"><Check className="size-4 text-emerald-600" />{label}</span><strong>{value ?? "—"}</strong></li>; }
