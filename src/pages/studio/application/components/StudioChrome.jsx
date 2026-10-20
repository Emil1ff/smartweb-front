import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Database,
  Eye,
  Globe2,
  LoaderCircle,
  Rocket,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { LiveUpdates } from "@/components/live/LiveUpdates";
import { publishingApi } from "@/services/api";
import {
  APPLICATION_ACTIONS,
  canOpenLiveApplication,
  effectiveApplicationStatus,
  hasApplicationAction,
} from "@/features/applicationLifecycle/applicationLifecyclePolicy";
import {
  studioNavigation,
  studioNavigationGroups,
} from "../studioNavigation";

export function StudioChrome({ application, builder, section, children }) {
  const navigate = useNavigate();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [previewing, setPreviewing] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const published = canOpenLiveApplication(application);
  const canPublish = hasApplicationAction(
    application,
    APPLICATION_ACTIONS.PUBLISH,
  );
  const lifecycleStatus = effectiveApplicationStatus(application);
  const saving = builder.mutationStatus === "loading";
  const saveFailed = builder.mutationStatus === "failed";

  const openPreview = useCallback(async () => {
    const tab = window.open("about:blank", "_blank");
    setPreviewing(true);
    setPreviewError("");

    try {
      const response = await publishingApi.createPreview(
        language,
        token,
        application.id,
        { ttlSeconds: 300 },
      );
      const path = `${response.data.previewToken.runtimePath.replace(/\/$/, "")}/site`;
      if (tab) tab.location.href = path;
      else window.location.href = path;
    } catch (error) {
      tab?.close();
      setPreviewError(error.message);
    } finally {
      setPreviewing(false);
    }
  }, [application.id, language, token]);

  useEffect(() => {
    const handler = () => openPreview();
    window.addEventListener("smartweb:open-preview", handler);
    return () => window.removeEventListener("smartweb:open-preview", handler);
  }, [openPreview]);

  const goToSection = (key) =>
    navigate(`/studio/applications/${application.slug}/${key}`);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-950 dark:bg-slate-950 dark:text-white lg:grid lg:grid-cols-[272px_1fr]">
      <LiveUpdates area="studio" />
      <aside className="hidden h-screen flex-col border-r border-slate-800 bg-slate-950 text-white lg:sticky lg:top-0 lg:flex">
        <div className="flex h-20 items-center gap-3 border-b border-white/10 px-5">
          <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-cyan-500">
            <Database className="size-5" />
          </span>
          <div>
            <p className="font-black">SmartWeb</p>
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-cyan-400">
              Builder Studio
            </p>
          </div>
        </div>

        <div className="m-4 rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-[10px] font-black uppercase tracking-[.18em] text-slate-500">
            Hazırda qurduğunuz sistem
          </p>
          <p className="mt-2 truncate font-black">{application?.name}</p>
          <p className="mt-1 text-xs text-slate-400">
            {application?.panelMode === "MULTIPLE"
              ? `${builder.panels.length} əlaqəli panel`
              : "Tək idarəetmə paneli"}
          </p>
        </div>

        <nav
          aria-label="Studio bölmələri"
          className="flex-1 space-y-5 overflow-y-auto px-4 pb-4"
        >
          {studioNavigationGroups.map((group) => (
            <section key={group.label}>
              <p className="mb-2 px-3 text-[10px] font-black uppercase tracking-[.18em] text-slate-600">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map(([key, label, Icon]) => (
                  <button
                    aria-current={section === key ? "page" : undefined}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-bold transition ${
                      section === key
                        ? "bg-indigo-500 text-white shadow-lg shadow-indigo-950/40"
                        : "text-slate-300 hover:bg-white/8 hover:text-white"
                    }`}
                    key={key}
                    onClick={() => goToSection(key)}
                  >
                    <Icon className="size-4" />
                    {label}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </nav>

        <button
          className="m-4 flex items-center gap-3 rounded-xl border border-white/10 p-3 text-sm font-bold text-slate-300 hover:bg-white/8"
          onClick={() => navigate("/studio/workspaces")}
        >
          <ArrowLeft className="size-4" />
          İş sahələrinə qayıt
        </button>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/92 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/92">
          <div className="flex min-h-20 flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-7">
            <div>
              <p className="text-xs font-black uppercase tracking-[.18em] text-indigo-600 dark:text-indigo-400">
                SmartWeb Studio
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-black">{application?.name}</h1>
                <span
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-black ${
                    saveFailed
                      ? "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
                      : saving
                        ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"
                        : "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                  }`}
                >
                  {saveFailed ? (
                    <AlertCircle className="size-3" />
                  ) : saving ? (
                    <LoaderCircle className="size-3 animate-spin" />
                  ) : (
                    <CheckCircle2 className="size-3" />
                  )}
                  {saveFailed
                    ? "Son dəyişiklik saxlanmadı"
                    : saving
                      ? "Dəyişiklik saxlanılır..."
                      : "Dəyişikliklər saxlanılıb"}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                disabled={previewing}
                onClick={openPreview}
                variant="secondary"
              >
                <Eye className="size-4" />
                {previewing ? "Hazırlanır..." : "Önizlə"}
              </Button>
              {published && (
                <Button
                  onClick={() =>
                    window.open(
                      `/sites/${encodeURIComponent(application.slug)}`,
                      "_blank",
                    )
                  }
                  variant="secondary"
                >
                  <Globe2 className="size-4" />
                  Canlı saytı aç
                </Button>
              )}
              {canPublish && (
                <Button onClick={() => goToSection("publish")}>
                  <Rocket className="size-4" />
                  Yayım mərkəzi
                </Button>
              )}
            </div>
          </div>

          {previewError && (
            <div
              className="border-t border-rose-100 bg-rose-50 px-7 py-2 text-xs font-bold text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
              role="alert"
            >
              {previewError}
            </div>
          )}

          {["MAINTENANCE", "ARCHIVED"].includes(lifecycleStatus) && (
            <div
              className="border-t border-amber-200 bg-amber-50 px-7 py-2 text-xs font-bold text-amber-800"
              role="status"
            >
              Tətbiq {lifecycleStatus} vəziyyətindədir. Canlı runtime bağlı ola bilər; dəyişikliklər yalnız serverin verdiyi əməliyyatlarla aparılır.
            </div>
          )}

          <nav
            aria-label="Studio bölmələri"
            className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 dark:border-slate-800 lg:hidden"
          >
            {studioNavigation.map(([key, label]) => (
              <button
                aria-current={section === key ? "page" : undefined}
                className={`shrink-0 rounded-lg px-3 py-2 text-xs font-bold ${
                  section === key
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                }`}
                key={key}
                onClick={() => goToSection(key)}
              >
                {label}
              </button>
            ))}
          </nav>
        </header>

        <main className="mx-auto max-w-[1600px] p-4 sm:p-7 lg:p-9">
          {children}
        </main>
      </div>
    </div>
  );
}
