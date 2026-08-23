import {
  CheckCircle2,
  LoaderCircle,
  PauseCircle,
  Puzzle,
  ShieldAlert,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { platformCapabilitiesApi } from "@/services/api";
import { liveTypeStartsWith } from "@/utils/liveEvents";

const availabilityLabels = {
  AVAILABLE: "Hazırdır",
  BETA: "Beta",
  PLANNED: "Planlanır",
  RETIRED: "Retired",
};

export default function CapabilitiesGovernancePage() {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [items, setItems] = useState([]);
  const [state, setState] = useState({ loading: true, error: "", message: "" });
  const [busyKey, setBusyKey] = useState("");

  const reload = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const response = await platformCapabilitiesApi.list(language, token);
      setItems(response.data.items ?? []);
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
    (event) => liveTypeStartsWith(event, "platform.capability."),
    () => {
      void reload();
    },
  );

  async function toggle(item, enable) {
    setBusyKey(item.key);
    setState((current) => ({ ...current, error: "", message: "" }));
    try {
      const body = {
        ...(item.policy?.version ? { version: item.policy.version } : {}),
        reason: enable
          ? "Root enabled for tenant catalog installs."
          : "Root disabled for tenant catalog installs.",
      };
      if (enable) {
        await platformCapabilitiesApi.enable(language, token, item.key, body);
      } else {
        await platformCapabilitiesApi.disable(language, token, item.key, body);
      }
      await reload();
      setState((current) => ({
        ...current,
        message: enable
          ? `${item.name} tenant quraşdırması üçün açıldı.`
          : `${item.name} tenant quraşdırması üçün bağlandı.`,
      }));
    } catch (error) {
      await reload();
      setState({ loading: false, error: error.message, message: "" });
    } finally {
      setBusyKey("");
    }
  }

  return (
    <div className="dashboard-page">
      <header className="mb-6 rounded-3xl border border-indigo-100 bg-gradient-to-br from-white via-white to-indigo-50 p-6 shadow-sm">
        <p className="text-xs font-black uppercase tracking-[.18em] text-indigo-600">
          Capability governance
        </p>
        <h1 className="mt-2 text-3xl font-black text-slate-950">
          Funksiya kataloqu siyasəti
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
          Quraşdırıla bilən kataloq funksiyalarını deploy etmədən qlobal açın
          və ya bağlayın. CORE funksiyalar həmişə aktivdir.{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">
            commerce.payments-billing
          </code>{" "}
          üçün əlavə olaraq Workspace commerce bayrağı tələb olunur.
        </p>
      </header>

      {state.error && (
        <p
          className="mb-4 rounded-2xl bg-rose-50 p-4 text-sm font-bold text-rose-700"
          role="alert"
        >
          {state.error}
        </p>
      )}
      {state.message && (
        <p className="mb-4 rounded-2xl bg-emerald-50 p-4 text-sm font-bold text-emerald-700">
          {state.message}
        </p>
      )}

      {state.loading && items.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 bg-white">
          <PageState type="loading" title="Funksiyalar yüklənir" />
        </div>
      ) : (
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="font-black text-slate-950">Kataloq siyasətləri</h2>
            <p className="mt-1 text-sm text-slate-500">
              Sətir yoxdursa siyasət ENABLED sayılır. DISABLED olan funksiya
              Studio-da quraşdırılmır.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {items.map((item) => {
              const disabled = item.policy?.status === "DISABLED";
              const busy = busyKey === item.key;
              return (
                <article
                  className="flex flex-wrap items-start justify-between gap-4 px-5 py-4"
                  key={item.key}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="grid size-9 place-items-center rounded-xl bg-indigo-50 text-indigo-700">
                        <Puzzle className="size-4" />
                      </span>
                      <strong className="text-slate-950">{item.name}</strong>
                      <Badge
                        tone={
                          item.availability === "PLANNED" ? "amber" : "emerald"
                        }
                      >
                        {availabilityLabels[item.availability] ??
                          item.availability}
                      </Badge>
                      <Badge tone={disabled ? "rose" : "emerald"}>
                        {disabled ? "Platforma bağlı" : "Platforma açıq"}
                      </Badge>
                      {item.providerRegistered ? (
                        <Badge tone="indigo">Provider var</Badge>
                      ) : (
                        <Badge tone="slate">Provider yoxdur</Badge>
                      )}
                    </div>
                    <p className="mt-2 text-sm text-slate-500">
                      {item.description}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">
                      {item.key}
                      {item.policy?.reason ? ` · ${item.policy.reason}` : ""}
                    </p>
                    {item.key === "commerce.payments-billing" && (
                      <p className="mt-2 flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">
                        <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
                        Workspace commerce bayrağı ayrıca Commercial Center-dən
                        idarə olunur.
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {disabled ? (
                      <Button
                        disabled={busy}
                        onClick={() => toggle(item, true)}
                      >
                        {busy ? (
                          <LoaderCircle className="size-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="size-4" />
                        )}
                        Aç
                      </Button>
                    ) : (
                      <Button
                        disabled={busy || item.availability === "PLANNED"}
                        onClick={() => toggle(item, false)}
                        variant="secondary"
                      >
                        {busy ? (
                          <LoaderCircle className="size-4 animate-spin" />
                        ) : (
                          <PauseCircle className="size-4" />
                        )}
                        Bağla
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
            {!items.length && (
              <p className="px-5 py-10 text-center text-sm text-slate-500">
                Kataloqda idarə olunan funksiya yoxdur.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function Badge({ children, tone }) {
  const tones = {
    emerald: "bg-emerald-50 text-emerald-700",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
    indigo: "bg-indigo-50 text-indigo-700",
    slate: "bg-slate-100 text-slate-600",
  };
  return (
    <span
      className={`rounded-lg px-2 py-1 text-[10px] font-black ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
