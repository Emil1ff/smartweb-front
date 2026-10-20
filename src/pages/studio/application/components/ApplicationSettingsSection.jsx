import {
  ArrowRight,
  ExternalLink,
  Globe2,
  LockKeyhole,
  Palette,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import {
  applicationAccessApi,
  applicationSystemApi,
} from "@/services/api";
import {
  changeApplicationLifecycle,
  refreshCurrentApplication,
  updateApplication,
} from "@/store/slices/applicationsSlice";
import { isRootUser } from "@/utils/accessControl";
import { publicApplicationUrl } from "@/utils/publicSiteUrl";
import { SectionHeading } from "./DesignSection";
import {
  APPLICATION_ACTIONS,
  applicationLifecycle,
  applicationLifecycleMutationMessageKey,
  canOpenLiveApplication,
  effectiveApplicationStatus,
  hasApplicationAction,
  isPlatformSuspension,
  suspensionDetails,
} from "@/features/applicationLifecycle/applicationLifecyclePolicy";

export function SettingsSection({ application, onNavigateSection }) {
  const versionKey = `${application.id}:${applicationLifecycle(application).version}`;
  const canUpdate = hasApplicationAction(
    application,
    APPLICATION_ACTIONS.UPDATE,
  );
  const canManageDomains = hasApplicationAction(
    application,
    APPLICATION_ACTIONS.MANAGE_DOMAINS,
  );
  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="Layihə tənzimləmələri"
        title="Sistem və layihə ayarları"
        text="Ad, görünürlük, giriş və qeydiyyat qaydalarını burada idarə edin. Landing brend mövzusu və domen ünvanı ayrıca bölmələrdədir."
      />
      <ApplicationLifecycleCard application={application} key={`lifecycle:${versionKey}`} />
      {canUpdate ? (
        <>
          <ProjectIdentityCard application={application} key={`identity:${versionKey}`} />
          <AccessModeCard application={application} key={`access:${versionKey}`} />
          <RegistrationCard
            application={application}
            key={`registration:${versionKey}`}
          />
        </>
      ) : (
        <section className="rounded-3xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
          <h2 className="font-black">Redaktə səlahiyyəti yoxdur</h2>
          <p className="mt-2 text-sm leading-6 text-amber-800">
            Server bu tətbiq üçün UPDATE əməliyyatını verməyib. Ayarlar təhlükəsizlik üçün yalnız oxuma rejimindədir.
          </p>
        </section>
      )}
      <HostedUrlCard
        application={application}
        canManageDomains={canManageDomains}
        onNavigateSection={onNavigateSection}
      />
      {canUpdate && (
        <>
          <BrandingLinksCard onNavigateSection={onNavigateSection} />
          <SystemRegionalCard
            application={application}
            key={`regional:${application.id}`}
          />
        </>
      )}
    </div>
  );
}

function ApplicationLifecycleCard({ application }) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const [state, setState] = useState({ status: "idle", message: "" });
  const status = effectiveApplicationStatus(application);
  const canChange = hasApplicationAction(
    application,
    APPLICATION_ACTIONS.CHANGE_LIFECYCLE,
  );
  const platformSuspended = isPlatformSuspension(application);
  const suspension = suspensionDetails(application);
  const lifecycle = applicationLifecycle(application);
  const transitions = {
    DRAFT_ONLY: ["ARCHIVED"],
    ACTIVE: ["MAINTENANCE", "ARCHIVED"],
    MAINTENANCE: ["ACTIVE", "ARCHIVED"],
    ARCHIVED:
      Number(lifecycle.publishedVersion ?? 0) > 0
        ? ["ACTIVE"]
        : ["DRAFT_ONLY"],
  }[status] ?? [];

  async function transition(targetStatus) {
    setState({ status: "loading", message: "" });
    const result = await dispatch(
      changeApplicationLifecycle({
        applicationId: application.id,
        status: targetStatus,
        version: lifecycle.version,
      }),
    );
    if (changeApplicationLifecycle.rejected.match(result)) {
      if (result.payload?.code === "APPLICATION_VERSION_CONFLICT")
        await dispatch(refreshCurrentApplication(application.id)).catch(
          () => undefined,
        );
      setState({
        status: "error",
        message:
          t(applicationLifecycleMutationMessageKey(result.payload)),
      });
      return;
    }
    setState({
      status: "success",
      message: t("applicationLifecycle.messages.transitioned", {
        status: t(`applicationLifecycle.states.${targetStatus}`),
      }),
    });
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <CardHeader
        badge={t("applicationLifecycle.badge")}
        title={t("applicationLifecycle.title")}
        text={t("applicationLifecycle.description")}
      />
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ReadOnlyField
          label={t("applicationLifecycle.fields.status")}
          value={t(`applicationLifecycle.states.${status}`, { defaultValue: status })}
        />
        <ReadOnlyField
          label={t("applicationLifecycle.fields.version")}
          value={`#${lifecycle.version ?? "—"}`}
        />
        <ReadOnlyField
          label={t("applicationLifecycle.fields.source")}
          value={suspension.source || "—"}
        />
        <ReadOnlyField
          label={t("applicationLifecycle.fields.reason")}
          value={suspension.reasonCode || "—"}
        />
      </div>
      {platformSuspended && (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">
          {t("applicationLifecycle.platformSuspended")}
        </p>
      )}
      {!platformSuspended && canChange && transitions.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {transitions.map((targetStatus) => (
            <Button
              disabled={state.status === "loading"}
              key={targetStatus}
              onClick={() => transition(targetStatus)}
              type="button"
              variant={targetStatus === "ARCHIVED" ? "secondary" : "primary"}
            >
              {t(`applicationLifecycle.actions.to${targetStatus}`)}
            </Button>
          ))}
        </div>
      )}
      {!canChange && !platformSuspended && (
        <p className="mt-4 text-sm text-slate-500">
          {t("applicationLifecycle.noLifecycleAuthority")}
        </p>
      )}
      {state.message && (
        <p
          className={`mt-4 rounded-xl p-3 text-sm font-semibold ${
            state.status === "error"
              ? "bg-rose-50 text-rose-700"
              : "bg-emerald-50 text-emerald-700"
          }`}
          role={state.status === "error" ? "alert" : "status"}
        >
          {state.message}
        </p>
      )}
    </section>
  );
}

function ProjectIdentityCard({ application }) {
  const dispatch = useDispatch();
  const [form, setForm] = useState(() => identityForm(application));
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const set = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));

  async function save(event) {
    event.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setMessage("Layihə adı boş ola bilməz.");
      setStatus("error");
      return;
    }
    setStatus("saving");
    setMessage("");
    const result = await dispatch(
      updateApplication({
        applicationId: application.id,
        input: {
          name,
          visibility: form.visibility,
          defaultLanguage: form.defaultLanguage,
          version: applicationLifecycle(application).version,
        },
      }),
    );
    if (result.type.endsWith("/rejected")) {
      setStatus("error");
      setMessage(result.payload?.message ?? "Layihə ayarları saxlanılmadı.");
      return;
    }
    setStatus("saved");
    setMessage("Layihə ayarları saxlanıldı.");
  }

  return (
    <form
      className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
      onSubmit={save}
    >
      <CardHeader
        title="Layihə kimliyi"
        text="Ad, görünürlük və standart dil ümumi application update endpoint-i ilə saxlanır."
      />
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <TextField
          label="Layihə adı"
          onChange={(value) => set("name", value)}
          required
          value={form.name}
        />
        <SelectField
          label="Standart dil"
          onChange={(value) => set("defaultLanguage", value)}
          options={[
            ["az", "Azərbaycan dili"],
            ["en", "English"],
            ["ru", "Русский"],
          ]}
          value={form.defaultLanguage}
        />
        <SelectField
          label="Görünürlük"
          onChange={(value) => set("visibility", value)}
          options={[
            ["PRIVATE", "Özəl — üzvlük tələb olunur"],
            ["PUBLIC", "İctimai — açıq landing, portal girişi ayrıca"],
          ]}
          value={form.visibility}
        />
        <ReadOnlyField
          label="Panel rejimi (workspace-dən)"
          value={
            application.panelMode === "MULTIPLE"
              ? "Çoxpanelli — RBAC məcburidir"
              : "Təkpanelli"
          }
        />
      </div>
      <SaveRow
        message={message}
        status={status}
        version={applicationLifecycle(application).version}
      />
    </form>
  );
}

function AccessModeCard({ application }) {
  const dispatch = useDispatch();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const lockedToRbac = application.panelMode === "MULTIPLE";
  const [targetMode, setTargetMode] = useState(application.accessMode);
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  async function runPreview() {
    if (lockedToRbac || targetMode === application.accessMode) return;
    setStatus("previewing");
    setMessage("");
    try {
      const response = await applicationAccessApi.previewMode(
        language,
        token,
        application.id,
        { targetMode },
      );
      setPreview(response.data);
      setStatus("ready");
    } catch (error) {
      setPreview(null);
      setStatus("error");
      setMessage(error.message);
    }
  }

  async function applyChange() {
    if (!preview?.impactToken) return;
    setStatus("saving");
    setMessage("");
    try {
      await applicationAccessApi.changeMode(language, token, application.id, {
        targetMode,
        expectedVersion: applicationLifecycle(application).version,
        impactToken: preview.impactToken,
        confirmation: preview.requiredConfirmation,
      });
      await dispatch(refreshCurrentApplication(application.id)).unwrap();
      setPreview(null);
      setStatus("saved");
      setMessage("Giriş rejimi yeniləndi.");
    } catch (error) {
      setStatus("error");
      setMessage(error.message ?? "Giriş rejimi dəyişdirilmədi.");
    }
  }

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <CardHeader
        badge={application.accessMode}
        title="Giriş rejimi (accessMode)"
        text="SIMPLE ↔ RBAC keçidi ayrıca təhlükəsiz migration endpoint-i ilə edilir; ümumi update bu sahəni qəbul etmir."
      />
      {lockedToRbac ? (
        <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
          Çoxpanelli workspace üçün RBAC məcburidir və buradan SIMPLE-a keçmək
          mümkün deyil.
        </p>
      ) : (
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          <ModeOption
            checked={targetMode === "SIMPLE"}
            description="Sadə üzvlük: Owner və User statusları. Custom rol/permission UI yoxdur."
            label="Sadə üzvlük (SIMPLE)"
            name="studio-access-mode"
            onChange={() => {
              setTargetMode("SIMPLE");
              setPreview(null);
              setMessage("");
            }}
          />
          <ModeOption
            checked={targetMode === "RBAC"}
            description="Rol və icazələr: custom role, permission və panel auditoriyası."
            label="Rol və icazələr (RBAC)"
            name="studio-access-mode"
            onChange={() => {
              setTargetMode("RBAC");
              setPreview(null);
              setMessage("");
            }}
          />
        </div>
      )}
      {!lockedToRbac && targetMode !== application.accessMode && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            disabled={status === "previewing" || status === "saving"}
            onClick={runPreview}
            type="button"
            variant="secondary"
          >
            {status === "previewing" ? "Təsir hesablanır..." : "Keçidi önizlə"}
          </Button>
          {preview && (
            <Button
              disabled={
                status === "saving" ||
                (preview.impact?.blockers?.length ?? 0) > 0
              }
              onClick={applyChange}
              type="button"
            >
              {status === "saving"
                ? "Tətbiq edilir..."
                : `Təsdiqlə: ${preview.requiredConfirmation}`}
            </Button>
          )}
        </div>
      )}
      {preview?.impact && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          <p className="font-bold text-slate-800">Migration təsiri</p>
          {(preview.impact.blockers?.length ?? 0) > 0 ? (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-rose-700">
              {preview.impact.blockers.map((blocker) => (
                <li key={blocker.code ?? blocker.message}>
                  {blocker.message ?? blocker.code}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2">
              Bloker yoxdur. Keçid son autentifikasiya və təsdiq mətni tələb
              edir.
            </p>
          )}
        </div>
      )}
      {message && <StatusMessage message={message} status={status} />}
    </section>
  );
}

function RegistrationCard({ application }) {
  const dispatch = useDispatch();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const builder = useSelector((state) => state.builder);
  const multiPanelRbac =
    application.panelMode === "MULTIPLE" &&
    application.accessMode === "RBAC";
  const [registrationMode, setRegistrationMode] = useState(
    application.registrationMode ?? "CLOSED",
  );
  const [audienceRoleId, setAudienceRoleId] = useState(
    application.registrationRoleId ?? "",
  );
  const [roles, setRoles] = useState([]);
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!multiPanelRbac) return undefined;
    let active = true;
    applicationAccessApi
      .roles(language, token, application.id)
      .then((response) => {
        if (!active) return;
        setRoles(response.data.roles ?? []);
      })
      .catch(() => {
        if (!active) return;
        setRoles([]);
      });
    return () => {
      active = false;
    };
  }, [application.id, language, multiPanelRbac, token]);

  const eligibleRoles = useMemo(
    () => registrationAudienceRoles(roles, builder.panels ?? []),
    [builder.panels, roles],
  );
  const requiresAudience = registrationMode === "PUBLIC" && multiPanelRbac;
  const selectedRole = eligibleRoles.find((role) => role.id === audienceRoleId);

  async function save(event) {
    event.preventDefault();
    if (requiresAudience && !selectedRole) {
      setStatus("error");
      setMessage(
        "İctimai qeydiyyat üçün yalnız bir aktiv panelə bağlı auditoriya rolunu seçin.",
      );
      return;
    }
    setStatus("saving");
    setMessage("");
    try {
      await applicationAccessApi.updateRegistration(
        language,
        token,
        application.id,
        {
          registrationMode,
          audienceRoleId: requiresAudience ? audienceRoleId : null,
          version: applicationLifecycle(application).version,
        },
      );
      await dispatch(refreshCurrentApplication(application.id)).unwrap();
      setStatus("saved");
      setMessage("Qeydiyyat qaydası saxlanıldı.");
    } catch (error) {
      setStatus("error");
      setMessage(registrationErrorMessage(error));
    }
  }

  return (
    <form
      className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
      onSubmit={save}
    >
      <CardHeader
        badge={registrationMode}
        title="İctimai qeydiyyat"
        text="Qeydiyyat rejimi və auditoriya rolu ayrıca registration endpoint-i ilə idarə olunur."
      />
      <fieldset className="mt-5">
        <legend className="text-sm font-black text-slate-800">
          Qeydiyyat rejimi
        </legend>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {[
            ["CLOSED", "Bağlı", "Yalnız admin üzv yaradır."],
            ["INVITE_ONLY", "Yalnız dəvət", "Etibarlı invite ilə üzvlük."],
            ["PUBLIC", "İctimai", "Açıq qeydiyyat forması."],
          ].map(([value, label, description]) => (
            <ModeOption
              checked={registrationMode === value}
              description={description}
              key={value}
              label={label}
              name="studio-registration-mode"
              onChange={() => {
                setRegistrationMode(value);
                setMessage("");
              }}
            />
          ))}
        </div>
      </fieldset>
      {requiresAudience && (
        <div className="mt-4 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-5">
          <label
            className="block text-sm font-black text-slate-800"
            htmlFor="studio-registration-role"
          >
            Yeni istifadəçinin auditoriya rolu
          </label>
          <select
            className="mt-3 w-full rounded-xl border border-indigo-200 bg-white px-4 py-3 text-sm font-bold outline-none focus:border-indigo-500"
            id="studio-registration-role"
            onChange={(event) => setAudienceRoleId(event.target.value)}
            value={selectedRole?.id ?? ""}
          >
            <option value="">Auditoriya rolunu seçin</option>
            {eligibleRoles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name} — {role.panel.name} paneli
              </option>
            ))}
          </select>
          {eligibleRoles.length === 0 && (
            <p className="mt-3 text-sm font-bold text-amber-800">
              Uyğun rol yoxdur. Panellər bölməsində qeyri-owner rolu yalnız bir
              aktiv panelə bağlayın və layihəni yayımlayın.
            </p>
          )}
        </div>
      )}
      {!multiPanelRbac && registrationMode === "PUBLIC" && (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">
          Tək-panel sistemdə yeni istifadəçi standart üzvlüklə birbaşa həmin
          panelə daxil olur.
        </p>
      )}
      <SaveRow
        disabled={requiresAudience && !selectedRole}
        label="Qeydiyyatı saxla"
        message={message}
        status={status}
        version={applicationLifecycle(application).version}
      />
    </form>
  );
}

function HostedUrlCard({ application, canManageDomains, onNavigateSection }) {
  const user = useSelector((state) => state.auth.user);
  const domains = useSelector((state) => state.applications.domains ?? []);
  const platformDomain =
    domains.find((domain) => domain.type === "PLATFORM") ??
    domains.find((domain) => domain.type !== "CUSTOM");
  const primary =
    domains.find((domain) => domain.isPrimary && domain.status === "ACTIVE") ??
    platformDomain;
  const hostedUrl = publicApplicationUrl(application.slug, primary?.hostname);
  const root = isRootUser(user);

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <CardHeader
        badge="SITE ROOT"
        title="Sayt ünvanı və Site Root"
        text="Platforma subdomain/slug yaradılışdan sonra dəyişmir. Xüsusi domenlər Domains bölməsində idarə olunur."
      />
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <ReadOnlyField
          label="Slug (dəyişdirilmir)"
          value={application.slug || "—"}
        />
        <ReadOnlyField
          label="Hosted URL"
          value={hostedUrl ?? "Domen məlumatı yüklənməyib"}
        />
      </div>
      <div className="mt-4 space-y-3 text-sm leading-6 text-slate-600">
        <p className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <LockKeyhole className="mr-2 inline size-4 text-slate-500" />
          Runtime-da <b>Site Root</b> application Owner kimliyidir: üzvlük,
          qeydiyyat və sistem tənzimləmələri yalnız Site Root (və platform Root)
          üçün açıqdır.
        </p>
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          Platforma səviyyəli təhlükəli dəyişikliklər (subdomain/slug, platform
          routing) Studio owner UI-dan bağlanıb.{" "}
          {root
            ? "Siz platform Root-sunuz; infrastruktur dəyişiklikləri Domains və platform admin səthlərindən aparılır."
            : "Slug dəyişikliyi üçün platform dəstəyi / Root tələb olunur."}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {canManageDomains && (
          <Button
            onClick={() => onNavigateSection?.("domains")}
            type="button"
            variant="secondary"
          >
            <Globe2 className="size-4" />
            Domen və ünvan
            <ArrowRight className="size-4" />
          </Button>
        )}
        {hostedUrl && canOpenLiveApplication(application) && (
          <a
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700"
            href={hostedUrl}
            rel="noreferrer"
            target="_blank"
          >
            Canlı saytı aç
            <ExternalLink className="size-4" />
          </a>
        )}
      </div>
    </section>
  );
}

function BrandingLinksCard({ onNavigateSection }) {
  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <CardHeader
        title="Brend və qeydiyyat səthləri"
        text="Landing brend mövzusu və qeydiyyat UI-nı təkrar etmədən əlaqəli Studio bölmələrinə keçin."
      />
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        <ShortcutCard
          description="Landing sayt başlığı, SEO və brend rəng mövzusu (LandingSiteSettings)."
          icon={Palette}
          onClick={() => onNavigateSection?.("landing")}
          title="Landing brend mövzusu"
        />
        <ShortcutCard
          description="İctimai qeydiyyat rejimi yuxarıdakı kartdadır; runtime üzvlük və dəvətlər Site Root settings-dədir."
          icon={UserPlus}
          onClick={() => onNavigateSection?.("panels")}
          title="Panellər və auditoriya"
        />
      </div>
    </section>
  );
}

function SystemRegionalCard({ application }) {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [settings, setSettings] = useState(null);
  const [status, setStatus] = useState("loading");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    applicationSystemApi
      .settings(language, token, application.id)
      .then((response) => {
        if (!active) return;
        setSettings(response.data.settings);
        setStatus("ready");
      })
      .catch((error) => {
        if (!active) return;
        setMessage(error.message);
        setStatus("error");
      });
    return () => {
      active = false;
    };
  }, [application.id, language, token]);

  const set = (key, value) =>
    setSettings((current) => ({ ...current, [key]: value }));

  async function save(event) {
    event.preventDefault();
    setStatus("saving");
    setMessage("");
    try {
      const response = await applicationSystemApi.updateSettings(
        language,
        token,
        application.id,
        {
          supportEmail: settings.supportEmail || undefined,
          defaultTimezone: settings.defaultTimezone || undefined,
          dateFormat: settings.dateFormat || undefined,
          timeFormat: settings.timeFormat || undefined,
          currency: settings.currency || undefined,
          allowMemberProfileEditing: settings.allowMemberProfileEditing,
          notificationRetentionDays: Number(settings.notificationRetentionDays),
          version: settings.version,
        },
      );
      setSettings(response.data.settings);
      setStatus("saved");
      setMessage("Regional tənzimləmələr saxlanıldı.");
    } catch (error) {
      setStatus("error");
      setMessage(error.message);
    }
  }

  if (status === "loading")
    return <PageState type="loading" title="Regional tənzimləmələr yüklənir" />;
  if (status === "error" && !settings)
    return (
      <PageState
        type="error"
        title="Regional tənzimləmələr alınmadı"
        description={message}
      />
    );

  return (
    <form
      className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
      onSubmit={save}
    >
      <CardHeader
        badge="SITE ROOT"
        title="Regional və idarəetmə"
        text="Dəstək e-poçtu, saat qurşağı və saxlanma qaydaları. Yalnız Site Root / owner."
      />
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <TextField
          label="Dəstək e-poçtu"
          onChange={(value) => set("supportEmail", value)}
          type="email"
          value={settings.supportEmail ?? ""}
        />
        <TextField
          label="Standart saat qurşağı"
          onChange={(value) => set("defaultTimezone", value)}
          value={settings.defaultTimezone ?? "Asia/Baku"}
        />
        <TextField
          label="Tarix formatı"
          onChange={(value) => set("dateFormat", value)}
          value={settings.dateFormat ?? "dd.MM.yyyy"}
        />
        <TextField
          label="Saat formatı"
          onChange={(value) => set("timeFormat", value)}
          value={settings.timeFormat ?? "HH:mm"}
        />
        <TextField
          label="Valyuta"
          maxLength={3}
          onChange={(value) => set("currency", value.toUpperCase())}
          value={settings.currency ?? "AZN"}
        />
        <TextField
          label="Bildiriş saxlanma günü"
          max="3650"
          min="1"
          onChange={(value) => set("notificationRetentionDays", Number(value))}
          type="number"
          value={settings.notificationRetentionDays ?? 90}
        />
      </div>
      <label className="mt-4 flex items-center gap-3 text-sm font-semibold text-slate-700">
        <input
          checked={settings.allowMemberProfileEditing ?? true}
          className="size-4 accent-indigo-600"
          onChange={(event) =>
            set("allowMemberProfileEditing", event.target.checked)
          }
          type="checkbox"
        />
        Üzvlər profilini redaktə edə bilsin
      </label>
      <SaveRow message={message} status={status} version={settings.version} />
    </form>
  );
}

function identityForm(application) {
  return {
    name: application.name ?? "",
    visibility: application.visibility ?? "PRIVATE",
    defaultLanguage: ["az", "en", "ru"].includes(application.defaultLanguage)
      ? application.defaultLanguage
      : "az",
  };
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

function registrationErrorMessage(error) {
  if (error?.code === "APPLICATION_VERSION_CONFLICT")
    return "Tətbiq başqa əməliyyatla dəyişdirilib. Yenidən cəhd edin.";
  if (error?.code === "APPLICATION_REGISTRATION_AUDIENCE_ROLE_REQUIRED")
    return "İctimai qeydiyyat üçün auditoriya rolu seçilməlidir.";
  if (error?.code === "APPLICATION_REGISTRATION_AUDIENCE_ROLE_INVALID")
    return "Seçilmiş rol yalnız bir aktiv panelə bağlı olmalıdır.";
  if (error?.code === "APPLICATION_REGISTRATION_AUDIENCE_ROLE_NOT_PUBLISHED")
    return "Seçilmiş rolun panel bağlantısı hələ yayımlanmayıb.";
  return error?.message ?? "Qeydiyyat qaydası saxlanmadı.";
}

function CardHeader({ title, text, badge }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h3 className="text-lg font-black text-slate-950">{title}</h3>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-500">{text}</p>
      </div>
      {badge && (
        <span className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-black text-indigo-700">
          <ShieldCheck className="size-3.5" />
          {badge}
        </span>
      )}
    </div>
  );
}

function SaveRow({
  status,
  message,
  version,
  disabled = false,
  label = "Dəyişiklikləri saxla",
}) {
  return (
    <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5">
      <Button disabled={disabled || status === "saving"} type="submit">
        {status === "saving" ? "Saxlanılır..." : label}
      </Button>
      {message && <StatusMessage message={message} status={status} />}
      {version != null && (
        <span className="ml-auto text-xs font-bold text-slate-400">
          Versiya {version}
        </span>
      )}
    </div>
  );
}

function StatusMessage({ message, status }) {
  const tone =
    status === "error"
      ? "bg-rose-50 text-rose-700"
      : status === "saved"
        ? "bg-emerald-50 text-emerald-700"
        : "bg-indigo-50 text-indigo-700";
  return <p className={`rounded-xl px-3 py-2 text-sm font-bold ${tone}`}>{message}</p>;
}

function ModeOption({ checked, description, label, name, onChange }) {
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
          name={name}
          onChange={onChange}
          type="radio"
        />
        <span>
          <span className="block text-sm font-black text-slate-900">{label}</span>
          <span className="mt-1 block text-xs leading-5 text-slate-500">
            {description}
          </span>
        </span>
      </span>
    </label>
  );
}

function ShortcutCard({ icon: Icon, title, description, onClick }) {
  return (
    <button
      className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40"
      onClick={onClick}
      type="button"
    >
      <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
        <Icon className="size-5" />
      </span>
      <span className="mt-3 block font-black text-slate-900">{title}</span>
      <span className="mt-1 block text-xs leading-5 text-slate-500">
        {description}
      </span>
    </button>
  );
}

function TextField({ label, onChange, ...props }) {
  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </label>
  );
}

function SelectField({ label, options, onChange, value }) {
  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label}
      <select
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none focus:border-indigo-500"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {options.map(([optionValue, name]) => (
          <option key={optionValue} value={optionValue}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

function ReadOnlyField({ label, value }) {
  return (
    <div>
      <p className="text-sm font-semibold text-slate-700">{label}</p>
      <p className="mt-2 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-sm font-bold text-slate-700">
        {value}
      </p>
    </div>
  );
}
