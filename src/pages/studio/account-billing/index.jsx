import {
  ArrowLeft,
  Check,
  CreditCard,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { accountBillingApi } from "@/services/api";

export default function AccountBillingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [overview, setOverview] = useState(null);
  const [plans, setPlans] = useState([]);
  const [providers, setProviders] = useState([]);
  const [providerKey, setProviderKey] = useState("");
  const [state, setState] = useState({ loading: true, error: "", message: "" });
  const returnTo = safeReturnPath(searchParams.get("returnTo"));
  const upgradeIntent = searchParams.get("intent") === "multi-panel";

  useEffect(() => {
    let active = true;
    loadAccountBilling(language, token)
      .then(({ account, availablePlans, nextProviders }) => {
        if (!active) return;
        setOverview(account.data);
        setPlans(availablePlans.data?.plans ?? []);
        setProviders(nextProviders);
        setProviderKey((current) => current || nextProviders[0]?.key || "");
        setState((current) => ({ ...current, loading: false }));
      })
      .catch((error) => {
        if (active)
          setState({ loading: false, error: error.message, message: "" });
      });
    return () => {
      active = false;
    };
  }, [language, token]);

  async function selectPlan(plan) {
    if (!providerKey) {
      setState((current) => ({
        ...current,
        error:
          "Aktiv test ödəniş üsulu yoxdur. Root panelindən provider aktivləşdirilməlidir.",
      }));
      return;
    }
    setState({ loading: true, error: "", message: "" });
    try {
      const response = await accountBillingApi.checkout(language, token, {
        planCode: plan.code,
        providerKey,
        idempotencyKey: crypto.randomUUID(),
      });
      if (response.data?.returnReady && returnTo) {
        navigate(returnTo, { replace: true });
        return;
      }
      const { account, availablePlans, nextProviders } =
        await loadAccountBilling(language, token);
      setOverview(account.data);
      setPlans(availablePlans.data?.plans ?? []);
      setProviders(nextProviders);
      setState((current) => ({
        ...current,
        message: response.data?.simulated
          ? `${plan.name} test ödənişi ilə aktivləşdirildi. Real pul tutulmadı.`
          : `${plan.name} planı aktivləşdirildi.`,
      }));
    } catch (error) {
      setState({ loading: false, error: error.message, message: "" });
    }
  }

  if (state.loading && !overview)
    return (
      <div className="grid min-h-96 place-items-center">
        <LoaderCircle className="size-8 animate-spin text-indigo-600" />
      </div>
    );

  const currentCode = overview?.subscription?.plan?.code ?? "FREE";
  return (
    <div className="dashboard-page">
      {returnTo && (
        <Link
          className="mb-5 inline-flex items-center gap-2 text-sm font-bold text-slate-500 hover:text-indigo-600"
          to={returnTo}
        >
          <ArrowLeft className="size-4" /> Seçimə qayıt
        </Link>
      )}
      <header className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="grid gap-6 p-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="text-xs font-black uppercase tracking-[.18em] text-indigo-600">
              SmartWeb hesab planı
            </p>
            <h1 className="mt-2 text-3xl font-black text-slate-950">
              Plan və ödəniş
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Bu ödəniş SmartWeb istifadəniz üçündür. Yaratdığınız saytın öz
              müştərilərindən ödəniş alması ayrıca workspace funksiyasıdır.
            </p>
          </div>
          <span className="rounded-2xl bg-emerald-50 px-5 py-3 text-sm font-black text-emerald-700">
            Cari plan: {currentCode}
          </span>
        </div>
        {upgradeIntent && (
          <div className="border-t border-indigo-100 bg-indigo-50 px-6 py-4 text-sm font-bold text-indigo-800">
            Çoxpanelli sistem üçün uyğun plan seçin. Test ödənişindən sonra iş
            sahəsi formuna avtomatik qayıdacaqsınız.
          </div>
        )}
      </header>

      <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        <ShieldCheck className="size-5 shrink-0" />
        <strong>Test rejimi:</strong> real provider açarı olmadığı üçün pul
        tutulmur; əməliyyat simulated kimi bazaya və audit jurnalına yazılır.
        <select
          className="ml-auto rounded-xl border border-amber-300 bg-white px-3 py-2 font-bold"
          onChange={(event) => setProviderKey(event.target.value)}
          value={providerKey}
        >
          {providers.map((provider) => (
            <option key={provider.key} value={provider.key}>
              {provider.displayName} ({provider.mode})
            </option>
          ))}
        </select>
      </div>

      {state.error && (
        <p className="mt-4 rounded-xl bg-rose-50 p-4 text-sm font-bold text-rose-700">
          {state.error}
        </p>
      )}
      {state.message && (
        <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm font-bold text-emerald-700">
          {state.message}
        </p>
      )}

      <section className="mt-5 grid gap-4 lg:grid-cols-2">
        {plans.map((plan) => {
          const current = plan.code === currentCode;
          const multiPanel = plan.entitlements?.multi_panel?.enabled === true;
          return (
            <article
              className={`relative rounded-3xl border bg-white p-6 shadow-sm ${
                current
                  ? "border-indigo-400 ring-2 ring-indigo-100"
                  : "border-slate-200"
              }`}
              key={plan.id}
            >
              <span className="grid size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
                <Sparkles className="size-5" />
              </span>
              <h2 className="mt-5 text-2xl font-black">{plan.name}</h2>
              <p className="mt-2 min-h-12 text-sm leading-6 text-slate-500">
                {plan.description}
              </p>
              <p className="mt-5 text-4xl font-black">
                {(plan.amountMinor / 100).toFixed(2)}{" "}
                <small className="text-sm text-slate-500">
                  {plan.currency}/ay
                </small>
              </p>
              <ul className="mt-5 space-y-3 text-sm">
                <Feature
                  label="İş sahəsi"
                  value={plan.entitlements?.workspaces?.max}
                />
                <Feature
                  label="Dashboard paneli"
                  value={plan.entitlements?.application_panels?.max}
                />
                <Feature
                  label="Landing"
                  value={plan.entitlements?.landing?.max}
                />
                <Feature
                  label="Çoxpanel"
                  value={multiPanel ? "Aktiv" : "Yoxdur"}
                />
              </ul>
              <Button
                className="mt-6 w-full"
                disabled={current || state.loading || !providerKey}
                onClick={() => selectPlan(plan)}
                variant={current ? "secondary" : "primary"}
              >
                <CreditCard className="size-4" />
                {current ? "Aktiv plan" : "Test ödənişi ilə seç"}
              </Button>
            </article>
          );
        })}
      </section>
    </div>
  );
}

async function loadAccountBilling(language, token) {
  const [account, availablePlans, availableProviders] = await Promise.all([
    accountBillingApi.overview(language, token),
    accountBillingApi.publicPlans(language),
    accountBillingApi.publicProviders(language),
  ]);
  return {
    account,
    availablePlans,
    nextProviders: availableProviders.data?.providers ?? [],
  };
}

function Feature({ label, value }) {
  return (
    <li className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-slate-600">
        <Check className="size-4 text-emerald-600" /> {label}
      </span>
      <strong>{value ?? "—"}</strong>
    </li>
  );
}

function safeReturnPath(value) {
  return typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//")
    ? value
    : "";
}
