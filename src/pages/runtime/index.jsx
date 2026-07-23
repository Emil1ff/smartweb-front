import {
  Bell,
  ChevronRight,
  Database,
  Eye,
  Home,
  LogOut,
  Menu,
  Rocket,
  Settings,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import { publishApplication } from "@/store/slices/builderSlice";
import { logoutUser } from "@/store/slices/authSlice";
import {
  loadHostedRuntime,
  loadPreview,
  loadPublishedRuntime,
} from "@/store/slices/runtimeSlice";
import {
  applicationAccessApi,
  applicationSystemApi,
  builderApi,
} from "@/services/api";
import { RuntimeDataComponent } from "@/pages/runtime/components/RuntimeDataComponent";
import { LiveUpdates } from "@/components/live/LiveUpdates";

export function PreviewRuntimePage() {
  const { lang = "az", previewToken, panelSlug, pageSlug } = useParams();
  return (
    <RuntimePage
      lang={lang}
      mode="preview"
      pageSlug={pageSlug}
      panelSlug={panelSlug}
      previewToken={previewToken}
    />
  );
}

export function PublishedRuntimePage({
  applicationId: explicitApplicationId,
  hosted = false,
}) {
  const {
    applicationId: routeApplicationId,
    panelSlug,
    pageSlug,
  } = useParams();
  const applicationId = explicitApplicationId ?? routeApplicationId;
  const language = useSelector((state) => state.ui.language);
  return (
    <RuntimePage
      applicationId={applicationId}
      lang={language}
      mode={hosted ? "hosted" : "published"}
      pageSlug={pageSlug}
      panelSlug={panelSlug}
    />
  );
}

function RuntimePage({
  mode,
  lang,
  previewToken,
  applicationId,
  panelSlug,
  pageSlug,
}) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const runtime = useSelector((state) => state.runtime);
  const user = useSelector((state) => state.auth.user);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [publishError, setPublishError] = useState("");

  useEffect(() => {
    if (mode === "preview")
      dispatch(loadPreview({ previewToken, panelSlug, pageSlug }));
    else if (mode === "hosted")
      dispatch(loadHostedRuntime({ panelSlug, pageSlug }));
    else dispatch(loadPublishedRuntime({ applicationId, panelSlug, pageSlug }));
  }, [applicationId, dispatch, mode, pageSlug, panelSlug, previewToken]);

  const data = runtime.bootstrap;
  const application = data?.application;
  const currentRoute = runtime.route;
  const basePath =
    mode === "preview"
      ? `/${lang}/preview/${previewToken}`
      : mode === "hosted"
        ? ""
        : `/app/${applicationId}`;

  useEffect(() => {
    if (!currentRoute || panelSlug || pageSlug) return;
    navigate(
      `${basePath}/${currentRoute.panel.slug}/${currentRoute.page.slug}`,
      { replace: true },
    );
  }, [basePath, currentRoute, navigate, pageSlug, panelSlug]);

  async function publish() {
    setPublishError("");
    const id = application?.id;
    if (!id) return;
    const result = await dispatch(publishApplication({ applicationId: id }));
    if (result.type.endsWith("/rejected")) {
      setPublishError(result.payload?.message ?? "Yayımlama tamamlanmadı.");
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

  if (runtime.status === "loading" && !data)
    return <PageState type="loading" title="Sayt hazırlanır" />;
  if (runtime.status === "failed")
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
        <PageState
          type="error"
          title="Sayt açıla bilmədi"
          description={runtime.error?.message}
          onAction={() =>
            mode === "preview"
              ? dispatch(loadPreview({ previewToken, panelSlug, pageSlug }))
              : mode === "hosted"
                ? dispatch(loadHostedRuntime({ panelSlug, pageSlug }))
              : dispatch(
                  loadPublishedRuntime({ applicationId, panelSlug, pageSlug }),
                )
          }
          actionLabel="Yenidən yoxla"
        />
      </main>
    );
  if (!application) return null;

  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-950"
      style={themeVariables(application.theme)}
    >
      {mode !== "preview" && <LiveUpdates area="runtime" />}
      {mode === "preview" && (
        <PreviewBanner
          error={publishError}
          onBack={() => window.close()}
          onPublish={publish}
          revision={data.preview?.draftRevision}
        />
      )}
      <div
        className={`min-h-screen lg:grid lg:grid-cols-[272px_1fr] ${mode === "preview" ? "pt-16" : ""}`}
      >
        <RuntimeSidebar
          basePath={basePath}
          current={currentRoute}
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
                  {currentRoute?.panel.name ?? "Dashboard"}
                </p>
                <h1 className="text-lg font-black">
                  {currentRoute?.page.name ?? application.name}
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button className="relative grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600">
                <Bell className="size-4" />
                <span className="absolute right-2 top-2 size-2 rounded-full bg-rose-500" />
              </button>
              <div className="hidden items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 sm:flex">
                <span className="grid size-7 place-items-center rounded-lg bg-[var(--runtime-primary)] text-xs font-black text-white">
                  {initials(user)}
                </span>
                <span className="max-w-32 truncate text-sm font-bold">
                  {displayName(user)}
                </span>
              </div>
            </div>
          </header>
          <main className="mx-auto max-w-[1500px] p-4 sm:p-7 lg:p-9">
            <RuntimeContent
              access={data.access}
              accessMode={application.accessMode}
              applicationId={application.id}
              mode={mode}
              payload={runtime.page}
            />
          </main>
        </div>
      </div>
    </div>
  );
}

function PreviewBanner({ revision, error, onBack, onPublish }) {
  return (
    <div className="fixed inset-x-0 top-0 z-50 flex min-h-16 items-center justify-between gap-3 border-b border-amber-300 bg-amber-50 px-4 shadow-sm sm:px-7">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-400 text-amber-950">
          <Eye className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-black text-amber-950">
            Draft önizləməsi · revision {revision ?? "—"}
          </p>
          <p className="hidden text-xs text-amber-700 sm:block">
            Dəyişikliklər hələ canlı saytda görünmür.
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
          Studioya qayıt
        </Button>
        <Button onClick={onPublish}>
          <Rocket className="size-4" /> Yayımla
        </Button>
      </div>
    </div>
  );
}

function RuntimeSidebar({
  title,
  panels,
  current,
  basePath,
  mobileOpen,
  onClose,
  onLogout,
}) {
  const links = useMemo(
    () =>
      panels.flatMap((panel) =>
        (panel.pages ?? []).map((page) => ({ panel, page })),
      ),
    [panels],
  );
  return (
    <>
      <button
        aria-label="Menyunu bağla"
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
                Powered by SmartWeb
              </p>
            </div>
          </Link>
          <button className="lg:hidden" onClick={onClose}>
            <X className="size-5" />
          </button>
        </div>
        <nav className="flex-1 space-y-6 overflow-y-auto p-4">
          {panels.map((panel) => (
            <section key={panel.id}>
              <p className="mb-2 px-3 text-[10px] font-black uppercase tracking-[.18em] text-slate-500">
                {panel.name}
              </p>
              <div className="space-y-1">
                {links
                  .filter((item) => item.panel.id === panel.id)
                  .map(({ page }) => {
                    const active = current?.page.id === page.id;
                    return (
                      <Link
                        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition ${active ? "bg-[var(--runtime-primary)] text-white shadow-lg" : "text-slate-300 hover:bg-white/8 hover:text-white"}`}
                        key={page.id}
                        onClick={onClose}
                        to={`${basePath}/${panel.slug}/${page.slug}`}
                      >
                        <PageIcon page={page} />
                        <span className="truncate">{page.name}</span>
                        {active && <ChevronRight className="ml-auto size-4" />}
                      </Link>
                    );
                  })}
              </div>
            </section>
          ))}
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
              <p className="text-xs font-black">Hesabınız</p>
              <p className="truncate text-[11px] text-slate-400">
                Təhlükəsiz sessiya
              </p>
            </div>
            {onLogout && <LogOut className="ml-auto size-4 text-slate-400" />}
          </button>
        </div>
      </aside>
    </>
  );
}

function RuntimeContent({ payload, mode, applicationId, access, accessMode }) {
  const page = payload?.page;
  if (!page)
    return <PageState type="empty" title="Bu paneldə görünən səhifə yoxdur" />;
  if (page.type === "SYSTEM")
    return (
      <SystemPage
        access={access}
        applicationId={applicationId}
        mode={mode}
        page={page}
      />
    );
  return (
    <div>
      <header className="mb-7">
        <p className="text-xs font-black uppercase tracking-[.18em] text-[var(--runtime-primary)]">
          {payload.panel?.name}
        </p>
        <h2 className="mt-2 text-3xl font-black tracking-tight">{page.name}</h2>
        <p className="mt-2 text-sm text-slate-500">Canlı tətbiq səhifəsi</p>
      </header>
      <div className="grid grid-cols-12 gap-4">
        {(page.components ?? []).map((component) => (
          <RuntimeDataComponent
            access={access}
            accessMode={accessMode}
            applicationId={applicationId}
            component={component}
            key={component.id}
            mode={mode}
            model={payload.models?.find(
              (item) => item.id === component.binding?.modelId,
            )}
            models={payload.models ?? []}
            relations={payload.relations ?? []}
          />
        ))}
        {!page.components?.length && (
          <div className="col-span-12">
            <PageState
              type="empty"
              title="Səhifə hələ boşdur"
              description="Studio daxilində bu səhifəyə komponent əlavə edin."
            />
          </div>
        )}
      </div>
    </div>
  );
}

function SystemPage({ page, mode, applicationId, access }) {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [data, setData] = useState(null);
  const [status, setStatus] = useState(
    mode === "preview" ? "preview" : "loading",
  );
  const [error, setError] = useState("");
  const [reloadNonce, setReloadNonce] = useState(0);
  const cards = {
    profile: [
      "Profil",
      "Şəxsi məlumatlarınızı və hesab seçimlərini idarə edin.",
    ],
    notifications: [
      "Bildirişlər",
      "Sistem və komanda bildirişlərini burada izləyin.",
    ],
    audit: ["Audit jurnalı", "Tətbiq daxilində baş verən vacib əməliyyatlar."],
    settings: [
      "Tənzimləmələr",
      "Saytın giriş, görünüş və təhlükəsizlik parametrləri.",
    ],
    users: [
      "İstifadəçilər",
      "Üzvləri, dəvətləri və onların tətbiq rollarını idarə edin.",
    ],
    roles: [
      "Rol və icazələr",
      "Bu tətbiqə məxsus rolları və icazə paketlərini idarə edin.",
    ],
  };
  const [title, text] = cards[page.slug] ?? [page.name, "Sistem səhifəsi"];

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
          title="Sistem məlumatları preview-də gizlidir"
          description="Bu səhifənin strukturu görünür, real istifadəçi məlumatı yalnız canlı runtime-da yüklənir."
        />
      ) : status === "loading" ? (
        <PageState type="loading" title="Sistem məlumatları yüklənir" />
      ) : status === "error" ? (
        <PageState type="error" title="Səhifə yüklənmədi" description={error} />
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
        empty="Audit hadisəsi yoxdur"
        render={(item) => ({
          title: item.action ?? item.eventType,
          text: item.description ?? item.actor?.email ?? item.resource,
          meta: formatDate(item.createdAt),
        })}
      />
    );
  }
  if (page.slug === "users" || page.slug === "members")
    return (
      <MembersManager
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
        applicationId={applicationId}
        data={data}
        language={language}
        onChanged={onChanged}
        token={token}
      />
    );
  return (
    <SettingsEditor
      applicationId={applicationId}
      data={data}
      language={language}
      onChanged={onChanged}
      token={token}
    />
  );
}

function ProfileEditor({ applicationId, data, language, token, onChanged }) {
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
            {profile.displayName || user.username || "İstifadəçi"}
          </h3>
          <p className="text-sm text-slate-500">{user.email}</p>
        </div>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <RuntimeTextInput
          label="Görünən ad"
          onChange={(value) => set("displayName", value)}
          value={form.displayName}
        />
        <RuntimeTextInput
          label="Vəzifə"
          onChange={(value) => set("jobTitle", value)}
          value={form.jobTitle}
        />
        <RuntimeTextInput
          label="Avatar URL"
          onChange={(value) => set("avatar", value)}
          value={form.avatar}
        />
        <RuntimeTextInput
          label="Haqqımda"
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
          {status === "saving" ? "Saxlanılır..." : "Profili saxla"}
        </Button>
        {status === "saved" && (
          <span className="text-sm font-bold text-emerald-600">Saxlanıldı</span>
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
            placeholder="Bildiriş başlığı"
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
            placeholder="Mesaj"
            required
            value={form.message}
          />
          <Button disabled={busy === "send"} type="submit">
            Hamıya göndər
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
          Hamısını oxunmuş et ({data.unreadCount ?? 0})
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
                    {formatDate(item.createdAt)}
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
                    Oxundu
                  </Button>
                )}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <PageState type="empty" title="Bildiriş yoxdur" />
      )}
    </div>
  );
}

function SettingsEditor({ applicationId, data, language, token, onChanged }) {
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
  return (
    <form
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      onSubmit={submit}
    >
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-black">Tətbiq tənzimləmələri</h3>
          <p className="mt-1 text-sm text-slate-500">
            Bu bölmə yalnız Site Root üçün açıqdır.
          </p>
        </div>
        <span className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">
          SITE ROOT
        </span>
      </div>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <RuntimeTextInput
          label="Dəstək e-poçtu"
          onChange={(value) => set("supportEmail", value)}
          type="email"
          value={form.supportEmail}
        />
        <RuntimeTextInput
          label="Saat qurşağı"
          onChange={(value) => set("defaultTimezone", value)}
          value={form.defaultTimezone}
        />
        <RuntimeTextInput
          label="Tarix formatı"
          onChange={(value) => set("dateFormat", value)}
          value={form.dateFormat}
        />
        <RuntimeTextInput
          label="Saat formatı"
          onChange={(value) => set("timeFormat", value)}
          value={form.timeFormat}
        />
        <RuntimeTextInput
          label="Valyuta"
          maxLength={3}
          onChange={(value) => set("currency", value.toUpperCase())}
          value={form.currency}
        />
        <RuntimeTextInput
          label="Bildiriş saxlama günü"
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
        Üzvlər profilini redaktə edə bilsin
      </label>
      {error && (
        <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">
          {error}
        </p>
      )}
      <div className="mt-5 flex items-center gap-3">
        <Button disabled={status === "saving"} type="submit">
          {status === "saving" ? "Saxlanılır..." : "Tənzimləmələri saxla"}
        </Button>
        {status === "saved" && (
          <span className="text-sm font-bold text-emerald-600">Saxlanıldı</span>
        )}
      </div>
    </form>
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

function MembersManager({ applicationId, data, language, token, onChanged }) {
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
      setError("Link avtomatik kopyalanmadı. Linki seçib əl ilə kopyalayın.");
    }
  }

  return (
    <div className="space-y-6">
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
          {busy === "invite" ? "Göndərilir..." : "İstifadəçi dəvət et"}
        </Button>
      </form>
      {inviteLink && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
          <p className="font-black text-emerald-950">Dəvət linki hazırdır</p>
          <p className="mt-1 text-sm text-emerald-700">
            Link yalnız bir dəfə istifadə olunur və 72 saat qüvvədədir.
          </p>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <input
              className="min-w-0 flex-1 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs text-slate-600"
              readOnly
              value={inviteLink}
            />
            <Button onClick={copyInvitationLink} type="button">
              {inviteCopied ? "Kopyalandı" : "Linki kopyala"}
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
            key={membership.id}
            language={language}
            membership={membership}
            mutate={mutate}
            roles={roles}
            token={token}
          />
        ))}
        {!memberships.length && <PageState type="empty" title="Üzv yoxdur" />}
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h3 className="font-black">Gözləyən dəvətlər</h3>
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
                  {formatDate(invitation.expiresAt)}
                </p>
              </div>
              {(invitation.effectiveStatus ?? invitation.status) ===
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
                  Ləğv et
                </Button>
              )}
            </div>
          ))}
          {!invitations.length && (
            <p className="py-6 text-sm text-slate-400">Dəvət yoxdur.</p>
          )}
        </div>
      </section>
    </div>
  );
}

function MemberCard({
  applicationId,
  membership,
  roles,
  language,
  token,
  mutate,
  busy,
}) {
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
          {owner ? "SITE ROOT" : membership.status}
        </span>
      </div>
      {!owner && (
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
              Rolları saxla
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
              {membership.status === "ACTIVE" ? "Dayandır" : "Aktiv et"}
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
              Sil
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function RolesManager({ applicationId, data, language, token, onChanged }) {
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
      <form
        className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-[1fr_2fr_auto]"
        onSubmit={create}
      >
        <input
          className="rounded-xl border border-slate-200 px-4 py-3 text-sm"
          onChange={(event) => setName(event.target.value)}
          placeholder="Rolun adı"
          required
          value={name}
        />
        <input
          className="rounded-xl border border-slate-200 px-4 py-3 text-sm"
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Açıqlama"
          value={description}
        />
        <Button disabled={busy === "create"} type="submit">
          Rol yarat
        </Button>
      </form>
      {error && (
        <p className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">
          {error}
        </p>
      )}
      {panels.length > 0 && (
        <PanelAudienceManager
          applicationId={applicationId}
          busy={busy}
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
  panels,
  roles,
  language,
  token,
  mutate,
}) {
  const selectableRoles = roles.filter(
    (role) => !role.isOwner && role.isActive !== false,
  );
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h3 className="font-black">Panel auditoriyası</h3>
        <p className="mt-1 text-sm text-slate-500">
          Hər panel yalnız burada seçilən rollara sahib istifadəçilərə görünür.
          Bir istifadəçiyə bir neçə rol veriləndə o, uyğun panellər arasında keçə
          bilər.
        </p>
      </div>
      <div className="mt-5 grid gap-4 xl:grid-cols-2">
        {panels.map((panel) => (
          <PanelAudienceCard
            applicationId={applicationId}
            busy={busy}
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
  panel,
  roles,
  language,
  token,
  mutate,
}) {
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
          {selected.length} ROL
        </span>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {roles.map((role) => (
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
        Auditoriyanı saxla
      </Button>
    </div>
  );
}

function RoleCard({
  applicationId,
  role,
  permissions,
  language,
  token,
  mutate,
  busy,
}) {
  const immutable = role.isSystem || role.isOwner || role.isDefault;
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
            {role.description || "Açıqlama yoxdur"}
          </p>
        </div>
        {immutable && (
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-500">
            SYSTEM
          </span>
        )}
      </div>
      <div className="mt-5 flex max-h-48 flex-wrap gap-2 overflow-y-auto">
        {permissions.map((permission) => {
          const checked = selected.includes(permission.id);
          const modelPermission = permission.resource?.type === "MODEL";
          return (
            <div
              className={`rounded-lg border p-2 text-xs font-bold ${immutable ? "opacity-60" : ""} ${checked ? "border-[var(--runtime-primary)] bg-indigo-50 text-indigo-700" : "border-slate-200 text-slate-500"}`}
              key={permission.id}
              title={
                permission.uiUsages?.length
                  ? `${permission.uiUsages.length} səhifə komponentində istifadə olunur`
                  : "API icazəsidir; hazırda ayrıca UI komponentinə bağlanmayıb"
              }
            >
              <label className={immutable ? "cursor-not-allowed" : "cursor-pointer"}>
                <input
                  checked={checked}
                  className="mr-2 accent-indigo-600"
                  disabled={immutable}
                  onChange={() => toggle(permission.id)}
                  type="checkbox"
                />
                <span>{permission.code}</span>
                {permission.uiUsages?.length > 0 && (
                  <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] text-emerald-700">
                    UI {permission.uiUsages.length}
                  </span>
                )}
              </label>
              {checked && modelPermission && !immutable && (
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
                  <option value="">Model qaydası</option>
                  <option value="ALL">Bütün qeydlər</option>
                  <option value="OWN">Öz yaratdıqları</option>
                  <option value="ASSIGNED">Ona təyin edilənlər</option>
                </select>
              )}
            </div>
          );
        })}
      </div>
      {!immutable && (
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
            İcazələri saxla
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
            Rolu sil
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
  if (slug === "settings")
    return (await applicationSystemApi.settings(language, token, applicationId))
      .data;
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
function formatDate(value) {
  return value
    ? new Intl.DateTimeFormat("az-AZ", {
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
      type.startsWith("application.role.") ||
      type.startsWith("application.membership.")
    );
  return false;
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
function displayName(user) {
  return (
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.username ||
    "İstifadəçi"
  );
}
function themeVariables(theme = {}) {
  return {
    "--runtime-primary": theme.colors?.primary ?? "#4f46e5",
    "--runtime-background": theme.colors?.background ?? "#f8fafc",
  };
}

export default PublishedRuntimePage;
