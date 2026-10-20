import {
  Bell,
  ChevronRight,
  Database,
  Eye,
  Home,
  LogOut,
  Menu,
  PanelsTopLeft,
  Rocket,
  Settings,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import { publishApplication } from "@/store/slices/builderSlice";
import { logoutUser } from "@/store/slices/authSlice";
import {
  createRuntimeRequestKey,
  loadHostedRuntime,
  loadPreview,
  loadPublishedRuntime,
  resetRuntime,
} from "@/store/slices/runtimeSlice";
import {
  applicationAccessApi,
  applicationSystemApi,
  applicationsApi,
  builderApi,
} from "@/services/api";
import { RuntimeDataComponent } from "@/pages/runtime/components/RuntimeDataComponent";
import { RuntimeAppointments } from "@/pages/runtime/components/RuntimeAppointments";
import { LiveUpdates } from "@/components/live/LiveUpdates";
import { usePreviewApplicationAuthority } from "@/hooks/usePreviewApplicationAuthority";
import {
  applicationLifecycle,
  classifyApplicationLifecycleError,
  lifecycleEventMatchesApplication,
  retainLifecycleApplicationScope,
} from "@/features/applicationLifecycle/applicationLifecyclePolicy";

export function PreviewRuntimePage() {
  const { lang = "az", previewToken, panelSlug, pageSlug } = useParams();
  return (
    <>
      <LiveUpdates area="runtime" />
      <RuntimePage
        lang={lang}
        mode="preview"
        pageSlug={pageSlug}
        panelSlug={panelSlug}
        previewToken={previewToken}
      />
    </>
  );
}

export function PublishedRuntimePage({
  applicationId: explicitApplicationId,
  hosted = false,
  hostedBasePath = "",
}) {
  const {
    applicationId: routeApplicationId,
    panelSlug,
    pageSlug,
  } = useParams();
  const applicationId = explicitApplicationId ?? routeApplicationId;
  const language = useSelector((state) => state.ui.language);
  return (
    <>
      <LiveUpdates area="runtime" />
      <RuntimePage
        applicationId={applicationId}
        lang={language}
        mode={hosted ? "hosted" : "published"}
        hostedBasePath={hostedBasePath}
        pageSlug={pageSlug}
        panelSlug={panelSlug}
      />
    </>
  );
}

function RuntimePage({
  mode,
  lang,
  previewToken,
  applicationId,
  panelSlug,
  pageSlug,
  hostedBasePath = "",
}) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const runtime = useSelector((state) => state.runtime);
  const user = useSelector((state) => state.auth.user);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [lifecycleNonce, setLifecycleNonce] = useState(0);
  const lifecycleScopeKey =
    mode === "preview"
      ? `preview:${previewToken ?? ""}`
      : mode === "published"
        ? `published:${applicationId ?? ""}`
        : `hosted:${hostedBasePath}`;
  const lifecycleScopeRef = useRef(
    retainLifecycleApplicationScope(
      null,
      lifecycleScopeKey,
      mode === "published" ? applicationId : null,
    ),
  );
  const expectedRequestKey = createRuntimeRequestKey({
    mode,
    applicationId,
    previewToken,
    panelSlug,
    pageSlug,
    language: lang,
  });
  const runtimeIsCurrent = runtime.requestKey === expectedRequestKey;

  useEffect(() => {
    let request;
    if (mode === "preview")
      request = dispatch(
        loadPreview({ previewToken, panelSlug, pageSlug, language: lang }),
      );
    else if (mode === "hosted")
      request = dispatch(
        loadHostedRuntime({ panelSlug, pageSlug, language: lang }),
      );
    else
      request = dispatch(
        loadPublishedRuntime({
          applicationId,
          panelSlug,
          pageSlug,
          language: lang,
        }),
      );
    return () => request?.abort();
  }, [applicationId, dispatch, lang, lifecycleNonce, mode, pageSlug, panelSlug, previewToken]);

  const runtimeStatus = runtimeIsCurrent ? runtime.status : "loading";
  const data = runtimeIsCurrent ? runtime.bootstrap : null;
  const application = data?.application;
  const previewAuthority = usePreviewApplicationAuthority({
    applicationId: application?.id,
    enabled: mode === "preview",
  });
  const currentRoute = runtimeIsCurrent ? runtime.route : null;
  const activePanel =
    data?.panels?.find((panel) => panel.id === currentRoute?.panel?.id) ??
    data?.panels?.[0];
  const notificationsPage = activePanel?.pages?.find(
    (page) => page.slug === "notifications",
  );
  const basePath =
    mode === "preview"
      ? `/${lang}/preview/${previewToken}`
      : mode === "hosted"
        ? hostedBasePath
        : `/app/${applicationId}`;
  const runtimePages = useMemo(
    () =>
      (data?.panels ?? []).flatMap((panel) =>
        (panel.pages ?? []).map((page) => ({
          ...page,
          panelId: panel.id,
          panelName: panel.name,
          panelSlug: panel.slug,
        })),
      ),
    [data?.panels],
  );

  useEffect(() => {
    lifecycleScopeRef.current = retainLifecycleApplicationScope(
      lifecycleScopeRef.current,
      lifecycleScopeKey,
      application?.id ?? (mode === "published" ? applicationId : null),
    );
  }, [application?.id, applicationId, lifecycleScopeKey, mode]);

  useEffect(() => {
    if (!currentRoute || panelSlug || pageSlug) return;
    navigate(
      `${basePath}/${currentRoute.panel.slug}/${currentRoute.page.slug}`,
      { replace: true },
    );
  }, [basePath, currentRoute, navigate, pageSlug, panelSlug]);

  useEffect(() => {
    const invalidate = (browserEvent) => {
      const scopedApplicationId = lifecycleScopeRef.current.applicationId;
      if (!lifecycleEventMatchesApplication(browserEvent, scopedApplicationId))
        return;
      dispatch(resetRuntime());
      setLifecycleNonce((value) => value + 1);
    };
    window.addEventListener("smartweb:domain-event", invalidate);
    return () => window.removeEventListener("smartweb:domain-event", invalidate);
  }, [dispatch, lifecycleScopeKey]);

  async function publish() {
    setPublishError("");
    const id = previewAuthority.application?.id;
    if (mode !== "preview" || !previewAuthority.canPublish || !id) return;
    const result = await dispatch(publishApplication({ applicationId: id }));
    if (result.type.endsWith("/rejected")) {
      setPublishError(
        result.payload?.message ?? t("runtime.app.publishFailed", { lng: lang }),
      );
      return;
    }
    const suffix = currentRoute
      ? `/${currentRoute.panel.slug}/${currentRoute.page.slug}`
      : "";
    navigate(`/app/${id}${suffix}`, { replace: true });
  }

  async function logout() {
    await dispatch(logoutUser());
    window.location.reload();
  }

  function openNotifications() {
    if (!activePanel || !notificationsPage) return;
    navigate(
      `${basePath}/${activePanel.slug}/${notificationsPage.slug}`,
    );
  }

  if (!["succeeded", "failed"].includes(runtimeStatus))
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
        <PageState type="loading" title={t("runtime.app.preparing", { lng: lang })} />
      </main>
    );
  if (runtimeStatus === "failed") {
    const lifecycleFailure = classifyApplicationLifecycleError(runtime.error);
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
        <PageState
          type={lifecycleFailure.terminal ? "empty" : "error"}
          title={
            lifecycleFailure.terminal
              ? t("applicationLifecycle.public.title", { lng: lang })
              : t("runtime.app.openFailed", { lng: lang })
          }
          description={
            lifecycleFailure.terminal
              ? t(lifecycleFailure.publicMessageKey, { lng: lang })
              : t("runtime.app.openFailed", { lng: lang })
          }
          onAction={
            lifecycleFailure.retryable
              ? () =>
                  mode === "preview"
                    ? dispatch(
                        loadPreview({
                          previewToken,
                          panelSlug,
                          pageSlug,
                          language: lang,
                        }),
                      )
                    : mode === "hosted"
                      ? dispatch(
                          loadHostedRuntime({
                            panelSlug,
                            pageSlug,
                            language: lang,
                          }),
                        )
                      : dispatch(
                          loadPublishedRuntime({
                            applicationId,
                            panelSlug,
                            pageSlug,
                            language: lang,
                          }),
                        )
              : undefined
          }
          actionLabel={
            lifecycleFailure.retryable
              ? t("runtime.app.retry", { lng: lang })
              : undefined
          }
        />
      </main>
    );
  }
  if (!application) return null;

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-950"
      style={themeVariables(application.theme)}
    >
      {mode === "preview" && (
        <PreviewBanner
          error={publishError}
          onBack={() => window.close()}
          onPublish={publish}
          canPublish={previewAuthority.canPublish}
          revision={data.preview?.draftRevision}
        />
      )}
      <div
        className={`min-h-screen lg:grid lg:grid-cols-[272px_1fr] ${mode === "preview" ? "pt-16" : ""}`}
      >
        <RuntimeSidebar
          basePath={basePath}
          current={currentRoute}
          language={lang}
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
          onLogout={mode === "preview" ? null : logout}
          panels={data.panels ?? []}
          title={application.name}
        />
        <div className="min-w-0">
          <header className="sticky top-0 z-20 flex h-18 items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-xl sm:px-7">
            <div className="flex items-center gap-3">
              <button
                className="grid size-10 place-items-center rounded-xl border border-slate-200 lg:hidden"
                onClick={() => setMobileOpen(true)}
              >
                <Menu className="size-5" />
              </button>
              <div>
                <p className="text-xs font-bold uppercase tracking-[.16em] text-[var(--runtime-primary)]">
                  {currentRoute?.panel.name ??
                    t("runtime.app.defaultPanelName", { lng: lang })}
                </p>
                <h1 className="text-lg font-black">
                  {runtimePageName(currentRoute?.page, lang, t) ?? application.name}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                aria-label={t("runtime.app.openNotifications", { lng: lang })}
                className="relative grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                disabled={!notificationsPage}
                onClick={openNotifications}
                title={t("runtime.app.notifications", { lng: lang })}
                type="button"
              >
                <Bell className="size-4" />
              </button>
              <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 sm:flex">
                <span className="grid size-7 place-items-center rounded-lg bg-[var(--runtime-primary)] text-xs font-black text-white">
                  {initials(user)}
                </span>
                <span className="max-w-32 truncate text-sm font-bold">
                  {displayName(user, lang, t)}
                </span>
              </div>
            </div>
          </header>
          <main className="mx-auto max-w-[1500px] p-4 sm:p-7 lg:p-9">
            <RuntimeContent
              access={data.access}
              accessMode={application.accessMode}
              applicationId={application.id}
              basePath={basePath}
              capabilities={data.capabilities ?? []}
              mode={mode}
              panelId={activePanel?.id}
              pages={runtimePages}
              payload={runtime.page}
            />
          </main>
        </div>
      </div>
    </div>
  );
}

function PreviewBanner({ revision, error, onBack, onPublish, canPublish }) {
  const { t } = useTranslation();
  return (
    <div className="fixed inset-x-0 top-0 z-50 flex min-h-16 items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-4 shadow-sm sm:px-7">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-400 text-amber-950">
          <Eye className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-black text-amber-950">
            {t("runtime.app.preview.badge", { revision: revision ?? "—" })}
          </p>
          <p className="hidden text-xs text-amber-700 sm:block">
            {t("runtime.app.preview.notLiveYet")}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        {error && (
          <span className="hidden max-w-80 truncate text-xs font-bold text-rose-700 md:block">
            {error}
          </span>
        )}
        <Button variant="secondary" onClick={onBack}>
          {t("runtime.app.preview.backToStudio")}
        </Button>
        {canPublish && (
          <Button onClick={onPublish}>
            <Rocket className="size-4" /> {t("runtime.app.preview.publish")}
          </Button>
        )}
      </div>
    </div>
  );
}

function RuntimeSidebar({
  title,
  panels,
  current,
  language,
  basePath,
  mobileOpen,
  onClose,
  onLogout,
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const activePanel = useMemo(
    () =>
      panels.find((panel) => panel.id === current?.panel?.id) ?? panels[0],
    [current?.panel?.id, panels],
  );
  const links = activePanel?.pages ?? [];

  function switchPanel(panelId) {
    const panel = panels.find((item) => item.id === panelId);
    const firstPage =
      panel?.pages?.find((page) => page.isHome) ?? panel?.pages?.[0];
    if (!panel || !firstPage) return;
    navigate(`${basePath}/${panel.slug}/${firstPage.slug}`);
    onClose();
  }

  return (
    <>
      <button
        aria-label={t("runtime.app.sidebar.closeMenu", { lng: language })}
        className={`fixed inset-0 z-30 bg-slate-950/45 transition lg:hidden ${mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={onClose}
      />
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-68 flex-col border-r border-slate-800 bg-slate-950 text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex h-18 items-center justify-between border-b border-white/10 px-5">
          <Link className="flex min-w-0 items-center gap-3" to={basePath}>
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--runtime-primary)]">
              <Database className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-black">{title}</p>
              <p className="text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">
                {t("runtime.app.sidebar.poweredBy", { lng: language })}
              </p>
            </div>
          </Link>
          <button className="lg:hidden" onClick={onClose}>
            <X className="size-5" />
          </button>
        </div>
        <nav className="flex-1 overflow-y-auto p-4">
          {panels.length > 1 && (
            <label className="mb-5 block rounded-2xl border border-white/10 bg-white/5 p-3">
              <span className="mb-2 flex items-center gap-2 text-[10px] font-black uppercase tracking-[.16em] text-slate-400">
                <PanelsTopLeft className="size-3.5 text-cyan-300" />
                {t("runtime.app.sidebar.switchPanel", { lng: language })}
              </span>
              <select
                aria-label={t("runtime.app.sidebar.selectPanelAria", {
                  lng: language,
                })}
                className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm font-bold text-white outline-none focus:border-[var(--runtime-primary)]"
                onChange={(event) => switchPanel(event.target.value)}
                value={activePanel?.id ?? ""}
              >
                {panels.map((panel) => (
                  <option key={panel.id} value={panel.id}>
                    {panel.name}
                  </option>
                ))}
              </select>
              <span className="mt-2 block text-[11px] leading-4 text-slate-400">
                {t("runtime.app.sidebar.panelHint", { lng: language })}
              </span>
            </label>
          )}

          {activePanel && (
            <section>
              <p className="mb-2 px-3 text-[10px] font-black uppercase tracking-[.18em] text-slate-500">
                {activePanel.name}
              </p>
              <div className="space-y-1">
                {links.map((page) => {
                  const active = current?.page.id === page.id;
                  return (
                    <Link
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition ${active ? "bg-[var(--runtime-primary)] text-white shadow-lg" : "text-slate-300 hover:bg-white/8 hover:text-white"}`}
                      key={page.id}
                      onClick={onClose}
                      to={`${basePath}/${activePanel.slug}/${page.slug}`}
                    >
                      <PageIcon page={page} />
                      <span className="truncate">
                        {runtimePageName(page, language, t)}
                      </span>
                      {active && <ChevronRight className="ml-auto size-4" />}
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </nav>
        <div className="border-t border-white/10 p-4">
          <button
            className="flex w-full items-center gap-3 rounded-xl bg-white/6 p-3 text-left transition hover:bg-white/10 disabled:cursor-default"
            disabled={!onLogout}
            onClick={onLogout}
            type="button"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-white/10">
              <UserRound className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-black">
                {t("runtime.app.sidebar.account", { lng: language })}
              </p>
              <p className="truncate text-[11px] text-slate-400">
                {t("runtime.app.sidebar.secureSession", { lng: language })}
              </p>
            </div>
            {onLogout && <LogOut className="ml-auto size-4 text-slate-400" />}
          </button>
        </div>
      </aside>
    </>
  );
}

function RuntimeContent({
  payload,
  mode,
  applicationId,
  access,
  accessMode,
  basePath,
  capabilities,
  panelId,
  pages,
}) {
  const { t } = useTranslation();
  const language = useSelector((state) => state.ui.language);
  const page = payload?.page;
  const appointmentCapability = page?.isHome
    ? capabilities.find(
        (capability) =>
          capability.key === "scheduling.appointments" &&
          capability.panelIds?.includes(panelId),
      )
    : null;
  if (!page)
    return (
      <PageState
        type="empty"
        title={t("runtime.app.content.noPage", { lng: language })}
      />
    );
  if (page.type === "SYSTEM")
    return (
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12">
          <SystemPage
            access={access}
            applicationId={applicationId}
            mode={mode}
            page={page}
          />
        </div>
        {appointmentCapability && (
          <RuntimeAppointments
            access={access}
            applicationId={applicationId}
            capability={appointmentCapability}
            panelId={panelId}
          />
        )}
      </div>
    );
  return (
    <div>
      <header className="mb-7">
        <p className="text-xs font-black uppercase tracking-[.18em] text-[var(--runtime-primary)]">
          {payload.panel?.name}
        </p>
        <h2 className="mt-2 text-3xl font-black tracking-tight">{page.name}</h2>
        <p className="mt-2 text-sm text-slate-500">
          {t("runtime.app.content.livePage", { lng: language })}
        </p>
      </header>
      <div className="grid grid-cols-12 gap-4">
        {(page.components ?? []).map((component) => (
          <RuntimeDataComponent
            access={access}
            accessMode={accessMode}
            applicationId={applicationId}
            basePath={basePath}
            component={component}
            key={component.id}
            mode={mode}
            model={payload.models?.find(
              (item) => item.id === component.binding?.modelId,
            )}
            models={payload.models ?? []}
            pages={pages}
            relations={payload.relations ?? []}
          />
        ))}
        {appointmentCapability && (
          <RuntimeAppointments
            access={access}
            applicationId={applicationId}
            capability={appointmentCapability}
            panelId={panelId}
          />
        )}
        {!page.components?.length && !appointmentCapability && (
          <div className="col-span-12">
            <PageState
              type="empty"
              title={t("runtime.app.content.emptyPageTitle", { lng: language })}
              description={t("runtime.app.content.emptyPageDescription", {
                lng: language,
              })}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function SystemPage({ page, mode, applicationId, access }) {
  const { t } = useTranslation();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [data, setData] = useState(null);
  const [status, setStatus] = useState(
    mode === "preview" ? "preview" : "loading",
  );
  const [error, setError] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);
  const cardSlugs = ["profile", "notifications", "audit", "settings", "users", "roles"];
  const [title, text] = cardSlugs.includes(page.slug)
    ? [
        t(`runtime.app.systemPages.${page.slug}.title`, { lng: language }),
        t(`runtime.app.systemPages.${page.slug}.description`, { lng: language }),
      ]
    : [page.name, t("runtime.app.systemPages.fallbackDescription", { lng: language })];

  useEffect(() => {
    if (mode === "preview") return;
    let active = true;
    loadSystemPage(page.slug, language, token, applicationId)
      .then((value) => {
        if (active) {
          setData(value);
          setStatus("ready");
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
          setStatus("error");
        }
      });
    return () => {
      active = false;
    };
  }, [applicationId, language, mode, page.slug, reloadNonce, token]);

  useEffect(() => {
    if (mode !== "published") return undefined;
    const refresh = (event) => {
      const live = event.detail;
      if (
        live?.scope?.applicationId !== applicationId ||
        !systemPageTracksEvent(page.slug, live.type)
      )
        return;
      setReloadNonce((value) => value + 1);
    };
    window.addEventListener("smartweb:domain-event", refresh);
    return () => window.removeEventListener("smartweb:domain-event", refresh);
  }, [applicationId, mode, page.slug]);

  return (
    <div>
      <header className="mb-7">
        <h2 className="text-3xl font-black">{title}</h2>
        <p className="mt-2 text-sm text-slate-500">{text}</p>
      </header>
      {status === "preview" ? (
        <PageState
          type="empty"
          title={t("runtime.app.systemPages.previewHiddenTitle", { lng: language })}
          description={t("runtime.app.systemPages.previewHiddenDescription", {
            lng: language,
          })}
        />
      ) : status === "loading" ? (
        <PageState
          type="loading"
          title={t("runtime.app.systemPages.loading", { lng: language })}
        />
      ) : status === "error" ? (
        <PageState
          type="error"
          title={t("runtime.app.systemPages.loadFailed", { lng: language })}
          description={error}
        />
      ) : (
        <SystemPageContent
          access={access}
          applicationId={applicationId}
          data={data}
          language={language}
          onChanged={() => setReloadNonce((value) => value + 1)}
          page={page}
          token={token}
        />
      )}
    </div>
  );
}

function SystemPageContent({
  page,
  data,
  access,
  applicationId,
  language,
  token,
  onChanged,
}) {
  const { t } = useTranslation();
  if (page.slug === "profile")
    return (
      <ProfileEditor
        applicationId={applicationId}
        data={data}
        language={language}
        onChanged={onChanged}
        token={token}
      />
    );
  if (page.slug === "notifications")
    return (
      <NotificationsManager
        access={access}
        applicationId={applicationId}
        data={data}
        language={language}
        onChanged={onChanged}
        token={token}
      />
    );
  if (page.slug === "audit") {
    const items = data.events ?? [];
    return (
      <ListCards
        items={items}
        empty={t("runtime.app.audit.empty", { lng: language })}
        render={(item) => ({
          title: item.action ?? item.eventType,
          text: item.description ?? item.actor?.email ?? item.resource,
          meta: formatDate(item.createdAt, language),
        })}
      />
    );
  }
  if (page.slug === "users" || page.slug === "members")
    return (
      <MembersManager
        access={access}
        applicationId={applicationId}
        data={data}
        language={language}
        onChanged={onChanged}
        token={token}
      />
    );
  if (page.slug === "roles" || page.slug === "access")
    return (
      <RolesManager
        access={access}
        applicationId={applicationId}
        data={data}
        language={language}
        onChanged={onChanged}
        token={token}
      />
    );
  return (
    <SettingsEditor
      access={access}
      applicationId={applicationId}
      data={data}
      language={language}
      onChanged={onChanged}
      token={token}
    />
  );
}

function ProfileEditor({ applicationId, data, language, token, onChanged }) {
  const { t } = useTranslation();
  const user = data.user ?? {};
  const profile = data.applicationProfile ?? {};
  const [form, setForm] = useState({
    displayName: profile.displayName ?? "",
    jobTitle: profile.jobTitle ?? "",
    avatar: profile.avatar ?? "",
    bio: profile.bio ?? "",
  });
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const set = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  async function submit(event) {
    event.preventDefault();
    setStatus("saving");
    setError("");
    try {
      await applicationSystemApi.updateProfile(language, token, applicationId, {
        ...form,
        version: profile.version ?? 0,
      });
      setStatus("saved");
      onChanged();
    } catch (requestError) {
      setStatus("error");
      setError(requestError.message);
    }
  }
  return (
    <form
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      onSubmit={submit}
    >
      <div className="flex items-center gap-4">
        <span className="grid size-14 place-items-center rounded-2xl bg-[var(--runtime-primary)] text-lg font-black text-white">
          {(profile.displayName ?? user.username ?? "U")
            .slice(0, 2)
            .toUpperCase()}
        </span>
        <div>
          <h3 className="text-lg font-black">
            {profile.displayName ||
              user.username ||
              t("runtime.app.profileEditor.unknownUser", { lng: language })}
          </h3>
          <p className="text-sm text-slate-500">{user.email}</p>
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <RuntimeTextInput
          label={t("runtime.app.profileEditor.displayName", { lng: language })}
          onChange={(value) => set("displayName", value)}
          value={form.displayName}
        />
        <RuntimeTextInput
          label={t("runtime.app.profileEditor.jobTitle", { lng: language })}
          onChange={(value) => set("jobTitle", value)}
          value={form.jobTitle}
        />
        <RuntimeTextInput
          label={t("runtime.app.profileEditor.avatarUrl", { lng: language })}
          onChange={(value) => set("avatar", value)}
          value={form.avatar}
        />
        <RuntimeTextInput
          label={t("runtime.app.profileEditor.bio", { lng: language })}
          onChange={(value) => set("bio", value)}
          value={form.bio}
        />
      </div>
      {error && (
        <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">
          {error}
        </p>
      )}
      <div className="mt-5 flex items-center gap-3">
        <Button disabled={status === "saving"} type="submit">
          {status === "saving"
            ? t("runtime.app.profileEditor.saving", { lng: language })
            : t("runtime.app.profileEditor.save", { lng: language })}
        </Button>
        {status === "saved" && (
          <span className="text-sm font-bold text-emerald-600">
            {t("runtime.app.profileEditor.saved", { lng: language })}
          </span>
        )}
      </div>
    </form>
  );
}

function NotificationsManager({
  applicationId,
  data,
  language,
  token,
  onChanged,
  access,
}) {
  const { t } = useTranslation();
  const items = data.notifications ?? [];
  const [form, setForm] = useState({ title: "", message: "" });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function mutate(key, request) {
    setBusy(key);
    setError("");
    try {
      await request();
      onChanged();
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    } finally {
      setBusy("");
    }
  }
  async function send(event) {
    event.preventDefault();
    const sent = await mutate("send", () =>
      applicationSystemApi.sendNotification(language, token, applicationId, {
        ...form,
        audience: "ALL",
        type: "INFO",
      }),
    );
    if (sent) setForm({ title: "", message: "" });
  }
  return (
    <div className="space-y-6">
      {access?.isOwner && (
        <form
          className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-[1fr_2fr_auto]"
          onSubmit={send}
        >
          <input
            className="rounded-xl border border-slate-200 px-4 py-3 text-sm"
            onChange={(event) =>
              setForm((current) => ({ ...current, title: event.target.value }))
            }
            placeholder={t("runtime.app.notificationsManager.titlePlaceholder", {
              lng: language,
            })}
            required
            value={form.title}
          />
          <input
            className="rounded-xl border border-slate-200 px-4 py-3 text-sm"
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                message: event.target.value,
              }))
            }
            placeholder={t("runtime.app.notificationsManager.messagePlaceholder", {
              lng: language,
            })}
            required
            value={form.message}
          />
          <Button disabled={busy === "send"} type="submit">
            {t("runtime.app.notificationsManager.sendToAll", { lng: language })}
          </Button>
        </form>
      )}
      {error && (
        <p className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button
          disabled={!data.unreadCount || busy === "all"}
          variant="secondary"
          onClick={() =>
            mutate("all", () =>
              applicationSystemApi.markAllNotificationsRead(
                language,
                token,
                applicationId,
              ),
            )
          }
        >
          {t("runtime.app.notificationsManager.markAllRead", {
            lng: language,
            count: data.unreadCount ?? 0,
          })}
        </Button>
      </div>
      {items.length ? (
        <div className="space-y-3">
          {items.map((item) => (
            <section
              className={`rounded-2xl border bg-white p-5 shadow-sm ${item.readAt ? "border-slate-200" : "border-indigo-200"}`}
              key={item.recipientId ?? item.id}
            >
              <div className="flex flex-wrap justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-black">{item.title}</h3>
                    {!item.readAt && (
                      <span className="size-2 rounded-full bg-[var(--runtime-primary)]" />
                    )}
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{item.message}</p>
                  <p className="mt-2 text-xs font-bold text-slate-400">
                    {formatDate(item.createdAt, language)}
                  </p>
                </div>
                {!item.readAt && (
                  <Button
                    disabled={busy === item.recipientId}
                    variant="secondary"
                    onClick={() =>
                      mutate(item.recipientId, () =>
                        applicationSystemApi.markNotificationRead(
                          language,
                          token,
                          applicationId,
                          item.recipientId,
                        ),
                      )
                    }
                  >
                    {t("runtime.app.notificationsManager.markRead", { lng: language })}
                  </Button>
                )}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <PageState
          type="empty"
          title={t("runtime.app.notificationsManager.empty", { lng: language })}
        />
      )}
    </div>
  );
}

function SettingsEditor({ access, applicationId, data, language, token, onChanged }) {
  const { t } = useTranslation();
  const settings = data.settings ?? {};
  const [form, setForm] = useState({
    supportEmail: settings.supportEmail ?? "",
    defaultTimezone: settings.defaultTimezone ?? "Asia/Baku",
    dateFormat: settings.dateFormat ?? "dd.MM.yyyy",
    timeFormat: settings.timeFormat ?? "HH:mm",
    currency: settings.currency ?? "AZN",
    notificationRetentionDays: settings.notificationRetentionDays ?? 90,
    allowMemberProfileEditing: settings.allowMemberProfileEditing ?? true,
  });
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const set = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  async function submit(event) {
    event.preventDefault();
    setStatus("saving");
    setError("");
    try {
      await applicationSystemApi.updateSettings(
        language,
        token,
        applicationId,
        {
          ...form,
          supportEmail: form.supportEmail || undefined,
          notificationRetentionDays: Number(form.notificationRetentionDays),
          version: settings.version,
        },
      );
      setStatus("saved");
      onChanged();
    } catch (requestError) {
      setStatus("error");
      setError(requestError.message);
    }
  }
  if (!access?.isOwner)
    return (
      <PageState
        description={t("runtime.app.settingsEditor.description", { lng: language })}
        title={t("runtime.app.settingsEditor.siteRootBadge", { lng: language })}
        type="empty"
      />
    );
  return (
    <div className="space-y-6">
      <RegistrationSettingsCard
        applicationId={applicationId}
        data={data}
        key={`${applicationLifecycle(data.application).version ?? 0}:${data.registration?.audienceRoleId ?? ""}`}
        language={language}
        onChanged={onChanged}
        token={token}
      />
      <form
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        onSubmit={submit}
      >
        <div className="flex items-center justify-between">
        <div>
          <h3 className="font-black">
            {t("runtime.app.settingsEditor.title", { lng: language })}
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            {t("runtime.app.settingsEditor.description", { lng: language })}
          </p>
        </div>
        <span className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">
          {t("runtime.app.settingsEditor.siteRootBadge", { lng: language })}
        </span>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <RuntimeTextInput
          label={t("runtime.app.settingsEditor.supportEmail", { lng: language })}
          onChange={(value) => set("supportEmail", value)}
          type="email"
          value={form.supportEmail}
        />
        <RuntimeTextInput
          label={t("runtime.app.settingsEditor.timezone", { lng: language })}
          onChange={(value) => set("defaultTimezone", value)}
          value={form.defaultTimezone}
        />
        <RuntimeTextInput
          label={t("runtime.app.settingsEditor.dateFormat", { lng: language })}
          onChange={(value) => set("dateFormat", value)}
          value={form.dateFormat}
        />
        <RuntimeTextInput
          label={t("runtime.app.settingsEditor.timeFormat", { lng: language })}
          onChange={(value) => set("timeFormat", value)}
          value={form.timeFormat}
        />
        <RuntimeTextInput
          label={t("runtime.app.settingsEditor.currency", { lng: language })}
          maxLength={3}
          onChange={(value) => set("currency", value.toUpperCase())}
          value={form.currency}
        />
        <RuntimeTextInput
          label={t("runtime.app.settingsEditor.retentionDays", { lng: language })}
          min="1"
          onChange={(value) => set("notificationRetentionDays", value)}
          type="number"
          value={form.notificationRetentionDays}
        />
      </div>
      <label className="mt-4 flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-sm font-bold">
        <input
          checked={form.allowMemberProfileEditing}
          onChange={(event) =>
            set("allowMemberProfileEditing", event.target.checked)
          }
          type="checkbox"
        />
        {t("runtime.app.settingsEditor.allowMemberEditing", { lng: language })}
      </label>
      {error && (
        <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">
          {error}
        </p>
      )}
      <div className="mt-5 flex items-center gap-3">
        <Button disabled={status === "saving"} type="submit">
          {status === "saving"
            ? t("runtime.app.settingsEditor.saving", { lng: language })
            : t("runtime.app.settingsEditor.save", { lng: language })}
        </Button>
        {status === "saved" && (
          <span className="text-sm font-bold text-emerald-600">
            {t("runtime.app.settingsEditor.saved", { lng: language })}
          </span>
        )}
      </div>
      </form>
    </div>
  );
}

function RegistrationSettingsCard({
  applicationId,
  data,
  language,
  token,
  onChanged,
}) {
  const { t } = useTranslation();
  const application = data.application ?? {};
  const lifecycle = applicationLifecycle(application);
  const registration = data.registration ?? {};
  const multiPanelRbac =
    application.panelMode === "MULTIPLE" &&
    application.accessMode === "RBAC";
  const eligibleRoles = useMemo(
    () => registrationAudienceRoles(data.roles ?? [], data.panels ?? []),
    [data.panels, data.roles],
  );
  const [registrationMode, setRegistrationMode] = useState(
    registration.registrationMode ?? application.registrationMode ?? "CLOSED",
  );
  const [audienceRoleId, setAudienceRoleId] = useState(
    registration.audienceRoleId ??
      application.registrationRoleId ??
      "",
  );
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const requiresAudience =
    registrationMode === "PUBLIC" && multiPanelRbac;
  const selectedRole = eligibleRoles.find(
    (item) => item.id === audienceRoleId,
  );
  const invalidExistingRole =
    requiresAudience &&
    Boolean(audienceRoleId) &&
    !selectedRole;

  async function submit(event) {
    event.preventDefault();
    if (requiresAudience && !selectedRole) {
      setError(t("runtime.app.registration.audienceRequired", { lng: language }));
      return;
    }
    setStatus("saving");
    setError("");
    try {
      await applicationAccessApi.updateRegistration(
        language,
        token,
        applicationId,
        {
          registrationMode,
          audienceRoleId: requiresAudience ? audienceRoleId : null,
          version: lifecycle.version,
        },
      );
      setStatus("saved");
      onChanged();
    } catch (requestError) {
      setStatus("error");
      setError(registrationErrorMessage(requestError, language, t));
      if (requestError?.code === "APPLICATION_VERSION_CONFLICT") onChanged();
    }
  }

  return (
    <form
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      onSubmit={submit}
    >
      <div className="border-b border-slate-200 bg-gradient-to-r from-indigo-50 via-white to-cyan-50 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-black uppercase tracking-[.16em] text-indigo-600">
              {t("runtime.app.registration.eyebrow", { lng: language })}
            </p>
            <h3 className="mt-2 text-xl font-black">
              {t("runtime.app.registration.title", { lng: language })}
            </h3>
            <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
              {t("runtime.app.registration.description", { lng: language })}
            </p>
          </div>
          <span
            className={`rounded-xl px-3 py-2 text-xs font-black ${
              registrationMode === "PUBLIC"
                ? "bg-emerald-100 text-emerald-700"
                : "bg-slate-200 text-slate-600"
            }`}
          >
            {registrationMode === "PUBLIC"
              ? t("runtime.app.registration.public", { lng: language })
              : t("runtime.app.registration.closed", { lng: language })}
          </span>
        </div>
      </div>

      <div className="space-y-5 p-6">
        <fieldset>
          <legend className="text-sm font-black text-slate-800">
            {t("runtime.app.registration.modeLegend", { lng: language })}
          </legend>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <RegistrationModeOption
              checked={registrationMode === "CLOSED"}
              description={t("runtime.app.registration.closedDescription", {
                lng: language,
              })}
              label={t("runtime.app.registration.closedLabel", { lng: language })}
              onChange={() => {
                setRegistrationMode("CLOSED");
                setError("");
              }}
              value="CLOSED"
            />
            <RegistrationModeOption
              checked={registrationMode === "PUBLIC"}
              description={t("runtime.app.registration.publicDescription", {
                lng: language,
              })}
              label={t("runtime.app.registration.publicLabel", { lng: language })}
              onChange={() => {
                setRegistrationMode("PUBLIC");
                setError("");
              }}
              value="PUBLIC"
            />
          </div>
        </fieldset>

        {requiresAudience && (
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5">
            <label
              className="block text-sm font-black text-slate-800"
              htmlFor="registration-audience-role"
            >
              {t("runtime.app.registration.audienceRoleLabel", { lng: language })}
            </label>
            <p className="mt-1 text-sm leading-6 text-slate-600">
              {t("runtime.app.registration.audienceRoleDescription", {
                lng: language,
              })}
            </p>
            <select
              className="mt-3 w-full rounded-xl border border-indigo-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              id="registration-audience-role"
              onChange={(event) => {
                setAudienceRoleId(event.target.value);
                setError("");
              }}
              value={selectedRole?.id ?? ""}
            >
              <option value="">
                {t("runtime.app.registration.selectAudienceRole", { lng: language })}
              </option>
              {eligibleRoles.map((role) => (
                <option key={role.id} value={role.id}>
                  {t("runtime.app.registration.roleOption", {
                    lng: language,
                    role: role.name,
                    panel: role.panel.name,
                  })}
                </option>
              ))}
            </select>
            {eligibleRoles.length === 0 && (
              <p className="mt-3 rounded-xl bg-amber-100 p-3 text-sm font-bold leading-6 text-amber-800">
                {t("runtime.app.registration.noEligibleRoles", { lng: language })}
              </p>
            )}
            {invalidExistingRole && (
              <p className="mt-3 rounded-xl bg-rose-100 p-3 text-sm font-bold leading-6 text-rose-700">
                {t("runtime.app.registration.invalidExistingRole", { lng: language })}
              </p>
            )}
          </div>
        )}

        {!multiPanelRbac && registrationMode === "PUBLIC" && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">
            {t("runtime.app.registration.singlePanelNotice", { lng: language })}
          </p>
        )}

        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-sm font-bold leading-6 text-rose-700">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
          <Button
            disabled={
              status === "saving" ||
              !lifecycle.version ||
              (requiresAudience && !selectedRole)
            }
            type="submit"
          >
            {status === "saving"
              ? t("runtime.app.registration.saving", { lng: language })
              : t("runtime.app.registration.save", { lng: language })}
          </Button>
          {status === "saved" && (
            <span className="text-sm font-bold text-emerald-600">
              {t("runtime.app.registration.saved", { lng: language })}
            </span>
          )}
          <span className="ml-auto text-xs font-bold text-slate-400">
            {t("runtime.app.registration.version", {
              lng: language,
              version: lifecycle.version ?? "—",
            })}
          </span>
        </div>
      </div>
    </form>
  );
}

function RegistrationModeOption({
  checked,
  description,
  label,
  onChange,
  value,
}) {
  return (
    <label
      className={`cursor-pointer rounded-2xl border p-4 transition ${
        checked
          ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100"
          : "border-slate-200 hover:border-slate-300"
      }`}
    >
      <span className="flex items-start gap-3">
        <input
          checked={checked}
          className="mt-1 accent-indigo-600"
          name="registrationMode"
          onChange={onChange}
          type="radio"
          value={value}
        />
        <span>
          <span className="block text-sm font-black text-slate-900">
            {label}
          </span>
          <span className="mt-1 block text-xs leading-5 text-slate-500">
            {description}
          </span>
        </span>
      </span>
    </label>
  );
}

function registrationAudienceRoles(roles, panels) {
  const activePanels = panels.filter((panel) => panel.isActive !== false);
  return roles.flatMap((role) => {
    if (role.isOwner || role.isActive === false) return [];
    const assignedPanels = activePanels.filter((panel) =>
      (panel.audienceRoles ?? []).some(
        (assignment) => assignment.roleId === role.id,
      ),
    );
    return assignedPanels.length === 1
      ? [{ ...role, panel: assignedPanels[0] }]
      : [];
  });
}

function registrationErrorMessage(error, language, t) {
  if (error?.code === "APPLICATION_VERSION_CONFLICT")
    return t("runtime.app.registration.errors.versionConflict", { lng: language });
  if (error?.code === "APPLICATION_REGISTRATION_AUDIENCE_ROLE_REQUIRED")
    return t("runtime.app.registration.errors.audienceRoleRequired", {
      lng: language,
    });
  if (error?.code === "APPLICATION_REGISTRATION_AUDIENCE_ROLE_INVALID")
    return t("runtime.app.registration.errors.audienceRoleInvalid", {
      lng: language,
    });
  if (error?.code === "APPLICATION_REGISTRATION_AUDIENCE_ROLE_NOT_PUBLISHED")
    return t("runtime.app.registration.errors.audienceRoleNotPublished", {
      lng: language,
    });
  return (
    error?.message ?? t("runtime.app.registration.errors.fallback", { lng: language })
  );
}

function RuntimeTextInput({ label, onChange, ...props }) {
  return (
    <label className="text-sm font-bold text-slate-700">
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </label>
  );
}

function MembersManager({ access, applicationId, data, language, token, onChanged }) {
  const { t } = useTranslation();
  const canManage = Boolean(access?.isOwner);
  const memberships = data.memberships ?? [];
  const invitations = data.invitations ?? [];
  const roles = data.roles ?? [];
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [inviteLink, setInviteLink] = useState("");
  const [inviteCopied, setInviteCopied] = useState(false);

  async function mutate(key, request) {
    setBusy(key);
    setError("");
    try {
      await request();
      onChanged();
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    } finally {
      setBusy("");
    }
  }

  async function invite(event) {
    event.preventDefault();
    setBusy("invite");
    setError("");
    setInviteLink("");
    setInviteCopied(false);
    try {
      const response = await applicationAccessApi.invite(
        language,
        token,
        applicationId,
        {
        email,
        expiresInHours: 72,
        },
      );
      const invitationToken = response.data.invitation.token;
      setInviteLink(
        `${window.location.origin}/auth/application-invitation?token=${encodeURIComponent(invitationToken)}`,
      );
      setEmail("");
      onChanged();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy("");
    }
  }

  async function copyInvitationLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setInviteCopied(true);
    } catch {
      setError(t("runtime.app.members.copyFailed", { lng: language }));
    }
  }

  return (
    <div className="space-y-6">
      {canManage && (
      <form
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row"
        onSubmit={invite}
      >
        <input
          className="min-w-0 flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm"
          onChange={(event) => setEmail(event.target.value)}
          placeholder="member@example.com"
          required
          type="email"
          value={email}
        />
        <Button disabled={busy === "invite"} type="submit">
          {busy === "invite"
            ? t("runtime.app.members.sending", { lng: language })
            : t("runtime.app.members.invite", { lng: language })}
        </Button>
      </form>
      )}
      {inviteLink && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <p className="font-black text-emerald-950">
            {t("runtime.app.members.linkReadyTitle", { lng: language })}
          </p>
          <p className="mt-1 text-sm text-emerald-700">
            {t("runtime.app.members.linkReadyDescription", { lng: language })}
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              className="min-w-0 flex-1 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs text-slate-600"
              readOnly
              value={inviteLink}
            />
            <Button onClick={copyInvitationLink} type="button">
              {inviteCopied
                ? t("runtime.app.members.copied", { lng: language })
                : t("runtime.app.members.copyLink", { lng: language })}
            </Button>
          </div>
        </section>
      )}
      {error && (
        <p className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">
          {error}
        </p>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        {memberships.map((membership) => (
          <MemberCard
            applicationId={applicationId}
            busy={busy}
            canManage={canManage}
            key={membership.id}
            language={language}
            membership={membership}
            mutate={mutate}
            roles={roles}
            token={token}
          />
        ))}
        {!memberships.length && (
          <PageState
            type="empty"
            title={t("runtime.app.members.empty", { lng: language })}
          />
        )}
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="font-black">
          {t("runtime.app.members.pendingInvitations", { lng: language })}
        </h3>
        <div className="mt-4 divide-y divide-slate-100">
          {invitations.map((invitation) => (
            <div
              className="flex flex-wrap items-center justify-between gap-3 py-3"
              key={invitation.id}
            >
              <div>
                <p className="text-sm font-bold">{invitation.email}</p>
                <p className="text-xs text-slate-400">
                  {invitation.effectiveStatus ?? invitation.status} ·{" "}
                  {formatDate(invitation.expiresAt, language)}
                </p>
              </div>
              {canManage && (invitation.effectiveStatus ?? invitation.status) ===
                "PENDING" && (
                <Button
                  disabled={busy === invitation.id}
                  variant="secondary"
                  onClick={() =>
                    mutate(invitation.id, () =>
                      applicationAccessApi.revokeInvitation(
                        language,
                        token,
                        applicationId,
                        invitation.id,
                      ),
                    )
                  }
                >
                  {t("runtime.app.members.revoke", { lng: language })}
                </Button>
              )}
            </div>
          ))}
          {!invitations.length && (
            <p className="py-6 text-sm text-slate-400">
              {t("runtime.app.members.noInvitations", { lng: language })}
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function MemberCard({
  applicationId,
  canManage,
  membership,
  roles,
  language,
  token,
  mutate,
  busy,
}) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState(
    () => membership.roles?.map((role) => role.id) ?? [],
  );
  const owner = membership.role === "OWNER";
  const user = membership.user ?? {};
  const name =
    [user.profile?.firstName, user.profile?.lastName]
      .filter(Boolean)
      .join(" ") ||
    user.username ||
    user.email;
  const toggle = (roleId) =>
    setSelected((current) =>
      current.includes(roleId)
        ? current.filter((id) => id !== roleId)
        : [...current, roleId],
    );
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-black">{name}</h3>
          <p className="text-sm text-slate-500">{user.email}</p>
        </div>
        <span
          className={`rounded-lg px-2.5 py-1 text-xs font-black ${membership.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}
        >
          {owner
            ? t("runtime.app.members.siteRootBadge", { lng: language })
            : membership.status}
        </span>
      </div>
      {!owner && canManage && (
        <>
          <div className="mt-5 flex flex-wrap gap-2">
            {roles
              .filter((role) => !role.isOwner)
              .map((role) => (
                <label
                  className={`cursor-pointer rounded-lg border px-3 py-2 text-xs font-bold ${selected.includes(role.id) ? "border-[var(--runtime-primary)] bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-500"}`}
                  key={role.id}
                >
                  <input
                    checked={selected.includes(role.id)}
                    className="sr-only"
                    onChange={() => toggle(role.id)}
                    type="checkbox"
                  />
                  {role.name}
                </label>
              ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              disabled={busy === `${membership.id}:roles`}
              onClick={() =>
                mutate(`${membership.id}:roles`, () =>
                  applicationAccessApi.replaceMemberRoles(
                    language,
                    token,
                    applicationId,
                    membership.id,
                    { roleIds: selected, version: membership.version },
                  ),
                )
              }
            >
              {t("runtime.app.members.saveRoles", { lng: language })}
            </Button>
            <Button
              variant="secondary"
              disabled={busy === membership.id}
              onClick={() =>
                mutate(membership.id, () =>
                  applicationAccessApi.updateMember(
                    language,
                    token,
                    applicationId,
                    membership.id,
                    {
                      status:
                        membership.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                      version: membership.version,
                    },
                  ),
                )
              }
            >
              {membership.status === "ACTIVE"
                ? t("runtime.app.members.suspend", { lng: language })
                : t("runtime.app.members.activate", { lng: language })}
            </Button>
            <Button
              variant="danger"
              disabled={busy === `${membership.id}:remove`}
              onClick={() =>
                mutate(`${membership.id}:remove`, () =>
                  applicationAccessApi.removeMember(
                    language,
                    token,
                    applicationId,
                    membership.id,
                  ),
                )
              }
            >
              {t("runtime.app.members.remove", { lng: language })}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function RolesManager({ access, applicationId, data, language, token, onChanged }) {
  const { t } = useTranslation();
  const canManage = Boolean(access?.isOwner);
  const roles = data.roles ?? [];
  const permissions = data.permissions ?? [];
  const panels = data.panels ?? [];
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  async function mutate(key, request) {
    setBusy(key);
    setError("");
    try {
      await request();
      onChanged();
      return true;
    } catch (requestError) {
      setError(requestError.message);
      return false;
    } finally {
      setBusy("");
    }
  }
  async function create(event) {
    event.preventDefault();
    const saved = await mutate("create", () =>
      applicationAccessApi.createRole(language, token, applicationId, {
        name,
        description,
        priority: 0,
      }),
    );
    if (saved) {
      setName("");
      setDescription("");
    }
  }
  return (
    <div className="space-y-6">
      {canManage && (
      <form
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-[1fr_2fr_auto]"
        onSubmit={create}
      >
        <input
          className="rounded-xl border border-slate-200 px-4 py-3 text-sm"
          onChange={(event) => setName(event.target.value)}
          placeholder={t("runtime.app.roles.namePlaceholder", { lng: language })}
          required
          value={name}
        />
        <input
          className="rounded-xl border border-slate-200 px-4 py-3 text-sm"
          onChange={(event) => setDescription(event.target.value)}
          placeholder={t("runtime.app.roles.descriptionPlaceholder", {
            lng: language,
          })}
          value={description}
        />
        <Button disabled={busy === "create"} type="submit">
          {t("runtime.app.roles.create", { lng: language })}
        </Button>
      </form>
      )}
      {error && (
        <p className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">
          {error}
        </p>
      )}
      {panels.length > 0 && (
        <PanelAudienceManager
          applicationId={applicationId}
          busy={busy}
          canManage={canManage}
          language={language}
          mutate={mutate}
          panels={panels}
          roles={roles}
          token={token}
        />
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        {roles.map((role) => (
          <RoleCard
            applicationId={applicationId}
            busy={busy}
            canManage={canManage}
            key={role.id}
            language={language}
            mutate={mutate}
            permissions={permissions}
            role={role}
            token={token}
          />
        ))}
      </div>
    </div>
  );
}

function PanelAudienceManager({
  applicationId,
  busy,
  canManage,
  panels,
  roles,
  language,
  token,
  mutate,
}) {
  const { t } = useTranslation();
  const selectableRoles = roles.filter(
    (role) => !role.isOwner && role.isActive !== false,
  );
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h3 className="font-black">
          {t("runtime.app.roles.panelAudienceTitle", { lng: language })}
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          {t("runtime.app.roles.panelAudienceDescription", { lng: language })}
        </p>
      </div>
      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        {panels.map((panel) => (
          <PanelAudienceCard
            applicationId={applicationId}
            busy={busy}
            canManage={canManage}
            key={`${panel.id}:${panel.version}`}
            language={language}
            mutate={mutate}
            panel={panel}
            roles={selectableRoles}
            token={token}
          />
        ))}
      </div>
    </section>
  );
}

function PanelAudienceCard({
  applicationId,
  busy,
  canManage,
  panel,
  roles,
  language,
  token,
  mutate,
}) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState(
    () => panel.audienceRoles?.map((assignment) => assignment.roleId) ?? [],
  );
  const toggle = (roleId) =>
    setSelected((current) =>
      current.includes(roleId)
        ? current.filter((id) => id !== roleId)
        : [...current, roleId],
    );
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-black">{panel.name}</p>
          <p className="text-xs text-slate-400">/{panel.slug}</p>
        </div>
        <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-[10px] font-black text-indigo-700">
          {t("runtime.app.roles.roleCountBadge", {
            lng: language,
            count: selected.length,
          })}
        </span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {roles.map((role) => (
          <label
            className={`${canManage ? "cursor-pointer" : "cursor-default opacity-60"} rounded-lg border px-3 py-2 text-xs font-bold ${selected.includes(role.id) ? "border-[var(--runtime-primary)] bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-500"}`}
            key={role.id}
          >
            <input
              checked={selected.includes(role.id)}
              className="sr-only"
              disabled={!canManage}
              onChange={() => toggle(role.id)}
              type="checkbox"
            />
            {role.name}
          </label>
        ))}
      </div>
      {canManage && (
      <Button
        className="mt-4"
        disabled={
          selected.length === 0 || busy === `${panel.id}:audience`
        }
        onClick={() =>
          mutate(`${panel.id}:audience`, () =>
            builderApi.replacePanelAudienceRoles(
              language,
              token,
              applicationId,
              panel.id,
              { roleIds: selected, version: panel.version },
            ),
          )
        }
      >
        {t("runtime.app.roles.saveAudience", { lng: language })}
      </Button>
      )}
    </div>
  );
}

function RoleCard({
  applicationId,
  canManage,
  role,
  permissions,
  language,
  token,
  mutate,
  busy,
}) {
  const { t } = useTranslation();
  const immutable = role.isSystem || role.isOwner || role.isDefault;
  const readOnly = immutable || !canManage;
  const [selected, setSelected] = useState(
    () => role.permissions?.map((permission) => permission.id) ?? [],
  );
  const [recordScopes, setRecordScopes] = useState(() =>
    Object.fromEntries(
      (role.permissions ?? [])
        .filter((permission) => permission.recordScope)
        .map((permission) => [permission.id, permission.recordScope]),
    ),
  );
  const toggle = (permissionId) =>
    setSelected((current) => {
      if (!current.includes(permissionId)) return [...current, permissionId];
      setRecordScopes((scopes) => {
        const next = { ...scopes };
        delete next[permissionId];
        return next;
      });
      return current.filter((id) => id !== permissionId);
    });
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-black">{role.name}</h3>
          <p className="mt-1 text-sm text-slate-500">
            {role.description || t("runtime.app.roles.noDescription", { lng: language })}
          </p>
        </div>
        {immutable && (
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-500">
            {t("runtime.app.roles.systemBadge", { lng: language })}
          </span>
        )}
      </div>
      <div className="mt-5 flex max-h-48 flex-wrap gap-2 overflow-y-auto">
        {permissions.map((permission) => {
          const checked = selected.includes(permission.id);
          const modelPermission = permission.resource?.type === "MODEL";
          return (
            <div
              className={`rounded-lg border p-2 text-xs font-bold ${readOnly ? "opacity-60" : ""} ${checked ? "border-[var(--runtime-primary)] bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-500"}`}
              key={permission.id}
              title={
                permission.uiUsages?.length
                  ? t("runtime.app.roles.usedInComponents", {
                      lng: language,
                      count: permission.uiUsages.length,
                    })
                  : t("runtime.app.roles.apiOnlyPermission", { lng: language })
              }
            >
              <label className={readOnly ? "cursor-not-allowed" : "cursor-pointer"}>
                <input
                  checked={checked}
                  className="mr-2 accent-indigo-600"
                  disabled={readOnly}
                  onChange={() => toggle(permission.id)}
                  type="checkbox"
                />
                <span>{permission.code}</span>
                {permission.uiUsages?.length > 0 && (
                  <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] text-emerald-700">
                    {t("runtime.app.roles.uiBadge", {
                      lng: language,
                      count: permission.uiUsages.length,
                    })}
                  </span>
                )}
              </label>
              {checked && modelPermission && !readOnly && (
                <select
                  className="mt-2 block w-full rounded-md border border-indigo-200 bg-white px-2 py-1.5 text-[11px] text-slate-700"
                  onChange={(event) =>
                    setRecordScopes((current) => ({
                      ...current,
                      [permission.id]: event.target.value || undefined,
                    }))
                  }
                  value={recordScopes[permission.id] ?? ""}
                >
                  <option value="">
                    {t("runtime.app.roles.modelScope", { lng: language })}
                  </option>
                  <option value="ALL">
                    {t("runtime.app.roles.scopeAll", { lng: language })}
                  </option>
                  <option value="OWN">
                    {t("runtime.app.roles.scopeOwn", { lng: language })}
                  </option>
                  <option value="ASSIGNED">
                    {t("runtime.app.roles.scopeAssigned", { lng: language })}
                  </option>
                </select>
              )}
            </div>
          );
        })}
      </div>
      {!readOnly && (
        <div className="mt-5 flex gap-2">
          <Button
            disabled={busy === `${role.id}:permissions`}
            onClick={() =>
              mutate(`${role.id}:permissions`, () =>
                applicationAccessApi.replaceRolePermissions(
                  language,
                  token,
                  applicationId,
                  role.id,
                  {
                    permissionIds: selected,
                    recordScopes: Object.fromEntries(
                      Object.entries(recordScopes).filter(
                        ([permissionId, scope]) =>
                          selected.includes(permissionId) && scope,
                      ),
                    ),
                    version: role.version,
                  },
                ),
              )
            }
          >
            {t("runtime.app.roles.savePermissions", { lng: language })}
          </Button>
          <Button
            variant="danger"
            disabled={busy === `${role.id}:remove`}
            onClick={() =>
              mutate(`${role.id}:remove`, () =>
                applicationAccessApi.removeRole(
                  language,
                  token,
                  applicationId,
                  role.id,
                ),
              )
            }
          >
            {t("runtime.app.roles.delete", { lng: language })}
          </Button>
        </div>
      )}
    </section>
  );
}

async function loadSystemPage(slug, language, token, applicationId) {
  if (slug === "profile")
    return (await applicationSystemApi.profile(language, token, applicationId))
      .data;
  if (slug === "notifications")
    return (
      await applicationSystemApi.notifications(
        language,
        token,
        applicationId,
        "limit=100",
      )
    ).data;
  if (slug === "audit")
    return (
      await applicationSystemApi.audit(
        language,
        token,
        applicationId,
        "limit=100",
      )
    ).data;
  if (slug === "settings") {
    const [settings, applicationResult] = await Promise.all([
      applicationSystemApi.settings(language, token, applicationId),
      applicationsApi.get(language, token, applicationId),
    ]);
    const application = applicationResult.data.application ?? {};
    let roles = [];
    let panels = [];
    if (
      application.panelMode === "MULTIPLE" &&
      application.accessMode === "RBAC"
    ) {
      const [rolesResult, panelsResult] = await Promise.all([
        applicationAccessApi.roles(language, token, applicationId),
        builderApi.panels(language, token, applicationId),
      ]);
      roles = rolesResult.data.roles ?? [];
      panels = panelsResult.data.panels ?? [];
    }
    return {
      ...settings.data,
      application,
      registration: {
        registrationMode: application.registrationMode,
        audienceRoleId: application.registrationRoleId,
      },
      roles,
      panels,
    };
  }
  if (slug === "users" || slug === "members") {
    const [members, invitations, roles] = await Promise.all([
      applicationAccessApi.members(language, token, applicationId),
      applicationAccessApi.invitations(language, token, applicationId),
      applicationAccessApi.roles(language, token, applicationId),
    ]);
    return {
      memberships: members.data.memberships ?? [],
      invitations: invitations.data.invitations ?? [],
      roles: roles.data.roles ?? [],
    };
  }
  if (slug === "roles" || slug === "access") {
    const [roles, permissions, panels] = await Promise.all([
      applicationAccessApi.roles(language, token, applicationId),
      applicationAccessApi.permissions(language, token, applicationId),
      builderApi.panels(language, token, applicationId),
    ]);
    return {
      roles: roles.data.roles ?? [],
      permissions: permissions.data.permissions ?? [],
      panels: panels.data.panels ?? [],
    };
  }
  return {};
}

function ListCards({ items, empty, render }) {
  if (!items.length) return <PageState type="empty" title={empty} />;
  return (
    <div className="space-y-3">
      {items.map((item) => {
        const view = render(item);
        return (
          <section
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            key={item.id}
          >
            <div className="flex justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black">{view.title}</h3>
                  {view.unread && (
                    <span className="size-2 rounded-full bg-[var(--runtime-primary)]" />
                  )}
                </div>
                <p className="mt-1 text-sm text-slate-500">{view.text}</p>
              </div>
              <span className="shrink-0 text-xs font-bold text-slate-400">
                {view.meta}
              </span>
            </div>
          </section>
        );
      })}
    </div>
  );
}
const dateFnsLocale = { az: "az-AZ", en: "en-US", ru: "ru-RU" };
function formatDate(value, language = "az") {
  return value
    ? new Intl.DateTimeFormat(dateFnsLocale[language] ?? "az-AZ", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(value))
    : "—";
}
function systemPageTracksEvent(slug, type = "") {
  if (!type.startsWith("application.")) return false;
  if (slug === "audit") return true;
  if (slug === "notifications")
    return type.startsWith("application.notification.");
  if (slug === "profile") return type.startsWith("application.member.profile.");
  if (slug === "settings")
    return (
      type.startsWith("application.system-settings.") ||
      type.startsWith("application.registration-mode.")
    );
  if (["users", "members"].includes(slug))
    return (
      type.startsWith("application.membership.") ||
      type.startsWith("application.self_registration.")
    );
  if (["roles", "access"].includes(slug))
    return (
      type.startsWith("application.rbac.") ||
      type.startsWith("application.role.") ||
      type.startsWith("application.membership.")
    );
  return false;
}

function runtimePageName(page, language, t) {
  if (!page) return undefined;
  if (!page.isSystem && page.type !== "SYSTEM") return page.name;
  const slug =
    page.slug === "members" ? "users" : page.slug === "access" ? "roles" : page.slug;
  if (!["audit", "notifications", "profile", "roles", "settings", "users"].includes(slug))
    return page.name;
  return t(`runtime.app.pageNames.${slug}`, { lng: language });
}

function PageIcon({ page }) {
  return page.isHome ? (
    <Home className="size-4" />
  ) : page.slug === "settings" ? (
    <Settings className="size-4" />
  ) : (
    <Database className="size-4" />
  );
}
function initials(user) {
  return `${user?.firstName?.[0] ?? "S"}${user?.lastName?.[0] ?? "W"}`.toUpperCase();
}
function displayName(user, language, t) {
  return (
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.username ||
    t("runtime.app.unknownUser", { lng: language })
  );
}
function themeVariables(theme = {}) {
  return {
    "--runtime-primary": theme.colors?.primary ?? "#4f46e5",
    "--runtime-background": theme.colors?.background ?? "#f8fafc",
  };
}

export default PublishedRuntimePage;
