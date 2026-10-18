import {
  CheckCircle2,
  CalendarClock,
  Clock3,
  PauseCircle,
  PlugZap,
  Puzzle,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import { PageState } from "@/components/ui/PageState";
import {
  bootstrapCapabilities,
  changeCapabilityStatus,
  installCapability,
} from "@/store/slices/capabilitiesSlice";
import { fetchApplicationAccess } from "@/store/slices/applicationResourcesSlice";
import { SectionHeading } from "./DesignSection";
import { AppointmentCapabilityManager } from "./AppointmentCapabilityManager";

const categoryLabels = {
  COMMUNICATION: "Ünsiyyət",
  SCHEDULING: "Planlaşdırma",
  AUTOMATION: "Avtomatlaşdırma",
  COMMERCE: "Ödəniş",
  ANALYTICS: "Analitika",
  SEARCH: "Axtarış",
  LOCATION: "Xəritə",
  DOCUMENTS: "Sənədlər",
  INTEGRATION: "İnteqrasiya",
  IDENTITY: "Giriş",
  DATA: "Məlumat",
  CONTENT: "Məzmun",
  SECURITY: "Təhlükəsizlik",
};

export function CapabilitiesSection({
  application,
  applicationId,
  builder,
  workspaceMembershipRole,
}) {
  const dispatch = useDispatch();
  const capabilities = useSelector((state) => state.capabilities);
  const resources = useSelector((state) => state.applicationResources);
  const [selected, setSelected] = useState(null);
  const [managedAppointmentId, setManagedAppointmentId] = useState(null);
  const [confirmUninstall, setConfirmUninstall] = useState(null);

  useEffect(() => {
    dispatch(bootstrapCapabilities(applicationId));
    const request = dispatch(
      fetchApplicationAccess({
        applicationId,
        includeRbac: application.accessMode === "RBAC",
      }),
    );
    return () => request.abort();
  }, [application.accessMode, applicationId, dispatch]);

  const resourcesAreScoped = resources.applicationId === applicationId;
  const access = resourcesAreScoped ? resources.access : null;
  const roles = resourcesAreScoped ? resources.roles : [];
  const members = resourcesAreScoped ? resources.members : [];
  const accessReady = resourcesAreScoped && resources.status === "succeeded";
  const isApplicationOwner = accessReady && access?.isOwner === true;
  const canManageLifecycle = ["ROOT", "OWNER", "ADMIN"].includes(
    workspaceMembershipRole,
  );
  const accessRoleIds = new Set((access?.roles ?? []).map(({ id }) => id));

  const installedByKey = useMemo(
    () =>
      new Map(
        capabilities.installations.map((installation) => [
          installation.capabilityKey,
          installation,
        ]),
      ),
    [capabilities.installations],
  );
  const core = capabilities.catalog.filter(
    (item) => item.availability === "CORE",
  );
  const optional = capabilities.catalog.filter(
    (item) => item.availability !== "CORE",
  );
  const managedAppointment = capabilities.installations.find(
    (item) => item.id === managedAppointmentId,
  );
  const canManageAppointment = (installation) =>
    Boolean(
      accessReady &&
        (isApplicationOwner ||
          (installation?.status === "ACTIVE" &&
            (installation?.roleBindings ?? []).some(
              ({ roleId, scope }) =>
                accessRoleIds.has(roleId) &&
                ["INITIATOR", "MODERATOR"].includes(scope),
            ))),
    );

  if (
    capabilities.status === "loading" &&
    capabilities.applicationId !== applicationId
  )
    return <PageState type="loading" title="Funksiyalar hazırlanır" />;
  if (capabilities.status === "failed")
    return (
      <PageState
        type="error"
        title="Funksiya Mərkəzi açıla bilmədi"
        description={capabilities.error?.message}
        actionLabel="Yenidən yoxla"
        onAction={() => dispatch(bootstrapCapabilities(applicationId))}
      />
    );

  const activeCount = capabilities.installations.filter(
    (item) => item.status === "ACTIVE",
  ).length;

  return (
    <div>
      <SectionHeading
        eyebrow="Funksiya Mərkəzi"
        title="Sisteminizə hazır imkanlar qoşun"
        text="Hər funksiya bu tətbiqin panel, rol və məlumat sərhədləri daxilində işləyir. Başqa iş sahəsinin məlumatına keçid verilmir."
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Metric
          label="Nüvə funksiyası"
          value={core.length}
          icon={ShieldCheck}
          tone="emerald"
        />
        <Metric
          label="Aktiv əlavə"
          value={activeCount}
          icon={PlugZap}
          tone="indigo"
        />
        <Metric
          label="Yol xəritəsində"
          value={
            optional.filter((item) => item.availability === "PLANNED").length
          }
          icon={Clock3}
          tone="amber"
        />
      </div>

      {capabilities.error && (
        <p
          className="mb-5 rounded-2xl bg-rose-50 p-4 text-sm font-bold text-rose-700"
          role="alert"
        >
          {capabilities.error.message}
        </p>
      )}
      {!canManageLifecycle && (
        <p className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-900">
          Capability quraşdırma və status dəyişiklikləri yalnız workspace owner
          və admin üçün açıqdır.
        </p>
      )}
      {resourcesAreScoped && resources.status === "failed" && (
        <p
          className="mb-5 rounded-2xl bg-rose-50 p-4 text-sm font-bold text-rose-700"
          role="alert"
        >
          Tətbiq səlahiyyətləri yoxlanmadı. İdarəetmə alətləri təhlükəsizlik
          üçün gizlədildi.
        </p>
      )}

      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-xl font-black">Əlavə funksiyalar</h3>
            <p className="mt-1 text-sm text-slate-500">
              “Hazırdır” nişanı olmayan funksiya quraşdırılmır və saxta aktiv
              göstərilmir.
            </p>
          </div>
          <span className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-600">
            {optional.length} funksiya
          </span>
        </div>
        <div className="mt-5 grid gap-4 xl:grid-cols-2">
          {optional.map((item) => {
            const installation = installedByKey.get(item.key);
            const rbacBlocked =
              item.requiresRbac === true && application.accessMode !== "RBAC";
            const roleAccessBlocked =
              !installation &&
              application.accessMode === "RBAC" &&
              item.roleBinding === "REQUIRED" &&
              !isApplicationOwner;
            const installDisabledReason = !canManageLifecycle
              ? "Workspace owner və ya admin rolu tələb olunur."
              : rbacBlocked
                ? "Bu funksiya üçün əvvəlcə tətbiqi RBAC giriş rejiminə keçirin."
                : roleAccessBlocked
                  ? "Rol bağlantılarını seçmək üçün application owner girişi tələb olunur."
                  : "";
            return (
              <CapabilityCard
              busy={capabilities.mutationStatus === "loading"}
              canManage={
                item.key === "scheduling.appointments" &&
                canManageAppointment(installation)
              }
              canMutate={canManageLifecycle}
              capability={item}
              installDisabledReason={installDisabledReason}
              installation={installation}
              key={item.key}
              onInstall={() => {
                if (!installDisabledReason) setSelected(item);
              }}
              onManage={() =>
                item.key === "scheduling.appointments" &&
                canManageAppointment(installation) &&
                setManagedAppointmentId(installation?.id)
              }
              onStatus={(installation, action) => {
                if (!canManageLifecycle) return;
                if (action === "uninstall") {
                  setConfirmUninstall(installation);
                  return;
                }
                dispatch(
                  changeCapabilityStatus({
                    applicationId,
                    capability: installation,
                    action,
                  }),
                );
              }}
              />
            );
          })}
        </div>
      </section>

      <section className="mt-6 rounded-3xl border border-slate-200 bg-slate-950 p-5 text-white shadow-sm sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-emerald-500/15 text-emerald-300">
            <ShieldCheck className="size-5" />
          </span>
          <div>
            <h3 className="font-black">Platform nüvəsi</h3>
            <p className="text-sm text-slate-400">
              Bu imkanlar hər tətbiqdə avtomatik işləyir.
            </p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {core.map((item) => (
            <article
              className="rounded-2xl border border-white/10 bg-white/5 p-4"
              key={item.key}
            >
              <div className="flex items-start justify-between gap-3">
                <strong className="text-sm">{item.name}</strong>
                <CheckCircle2 className="size-4 shrink-0 text-emerald-400" />
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-400">
                {item.description}
              </p>
            </article>
          ))}
        </div>
      </section>

      {selected && (
        <InstallCapabilityModal
          capability={selected}
          panels={builder.panels.filter((panel) => panel.isActive)}
          models={builder.models ?? []}
          roles={roles.filter(
            (role) => role.isActive && !role.isOwner && !role.deletedAt,
          )}
          requiresRbac={selected.roleBinding !== "NONE"}
          busy={capabilities.mutationStatus === "loading"}
          onClose={() => setSelected(null)}
          onSubmit={async (input) => {
            const result = await dispatch(
              installCapability({ applicationId, input }),
            );
            if (!result.type.endsWith("/rejected")) setSelected(null);
          }}
        />
      )}
      {managedAppointment && (
        <AppointmentCapabilityManager
          access={access}
          application={application}
          applicationId={applicationId}
          installation={managedAppointment}
          members={isApplicationOwner ? members : []}
          onClose={() => setManagedAppointmentId(null)}
          onInstallationUpdated={() =>
            dispatch(bootstrapCapabilities(applicationId)).unwrap()
          }
        />
      )}
      {confirmUninstall && (
        <ConfirmDialog
          busy={capabilities.mutationStatus === "loading"}
          confirmLabel="Sil"
          description="Funksiya və onun bütün panel/rol bağlantıları silinsin?"
          onClose={() => setConfirmUninstall(null)}
          onConfirm={() => {
            dispatch(
              changeCapabilityStatus({
                applicationId,
                capability: confirmUninstall,
                action: "uninstall",
              }),
            );
            setConfirmUninstall(null);
          }}
          title="Funksiyanı sil"
        />
      )}
    </div>
  );
}

function Metric({ label, value, icon: Icon, tone }) {
  const tones = {
    emerald: "bg-emerald-50 text-emerald-700",
    indigo: "bg-indigo-50 text-indigo-700",
    amber: "bg-amber-50 text-amber-700",
  };
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <span
        className={`grid size-10 place-items-center rounded-xl ${tones[tone]}`}
      >
        <Icon className="size-5" />
      </span>
      <strong className="mt-4 block text-3xl font-black">{value}</strong>
      <span className="text-sm text-slate-500">{label}</span>
    </article>
  );
}

function CapabilityCard({
  capability,
  installation,
  busy,
  canManage,
  canMutate,
  installDisabledReason,
  onInstall,
  onManage,
  onStatus,
}) {
  const planned = capability.availability === "PLANNED";
  return (
    <article className="flex min-h-56 flex-col rounded-2xl border border-slate-200 p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-indigo-50 text-indigo-700">
          <Puzzle className="size-5" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-black text-slate-950">{capability.name}</h4>
            <span
              className={`rounded-lg px-2 py-1 text-[10px] font-black ${capability.installable ? "bg-emerald-50 text-emerald-700" : planned ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}
            >
              {capability.installable
                ? "HAZIRDIR"
                : planned
                  ? "PLANLANIR"
                  : capability.availability}
            </span>
          </div>
          <p className="mt-1 text-xs font-bold uppercase tracking-wide text-slate-400">
            {categoryLabels[capability.category] ?? capability.category}
          </p>
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-slate-500">
        {capability.description}
      </p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
        {installation ? (
          <>
            <span className="rounded-xl bg-indigo-50 px-3 py-2 text-xs font-black text-indigo-700">
              {installation.status}
            </span>
            <div className="flex flex-wrap gap-2">
              {capability.key === "scheduling.appointments" && canManage && (
                <Button disabled={busy} onClick={onManage} variant="secondary">
                  <CalendarClock className="size-4" /> İdarə et
                </Button>
              )}
              {installation.status !== "ACTIVE" && (
                <Button
                  disabled={busy || !canMutate}
                  onClick={() => onStatus(installation, "activate")}
                >
                  <PlugZap className="size-4" /> Aktiv et
                </Button>
              )}
              {installation.status === "ACTIVE" && (
                <Button
                  disabled={busy || !canMutate}
                  variant="secondary"
                  onClick={() => onStatus(installation, "suspend")}
                >
                  <PauseCircle className="size-4" /> Dayandır
                </Button>
              )}
              <Button
                disabled={busy || !canMutate}
                variant="danger"
                onClick={() => onStatus(installation, "uninstall")}
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </>
        ) : (
          <Button
            disabled={
              !capability.installable || busy || Boolean(installDisabledReason)
            }
            onClick={onInstall}
            title={installDisabledReason || undefined}
          >
            {installDisabledReason
              ? capability.requiresRbac &&
                installDisabledReason.includes("RBAC")
                ? "RBAC-a keçin"
                : "İcazə tələb olunur"
              : capability.installable
                ? "Quraşdır"
                : "Hələ əlçatan deyil"}
          </Button>
        )}
      </div>
      {!installation && installDisabledReason && (
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-900">
          {installDisabledReason}
        </p>
      )}
    </article>
  );
}

function InstallCapabilityModal({
  capability,
  panels,
  models,
  roles,
  requiresRbac,
  busy,
  onClose,
  onSubmit,
}) {
  const { t } = useTranslation();
  const [panelIds, setPanelIds] = useState([]);
  const [roleIds, setRoleIds] = useState([]);
  const [defaultFormat, setDefaultFormat] = useState("CSV");
  const [maxRows, setMaxRows] = useState(100);
  const [modelKeys, setModelKeys] = useState([]);
  const [resultLimit, setResultLimit] = useState(10);
  const [providerRoleIds, setProviderRoleIds] = useState([]);
  const [customerRoleIds, setCustomerRoleIds] = useState([]);
  const [moderatorRoleIds, setModeratorRoleIds] = useState([]);
  const [timezone, setTimezone] = useState(
    Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  );
  const [slotMinutes, setSlotMinutes] = useState(30);
  const [cancellationWindowMinutes, setCancellationWindowMinutes] =
    useState(120);
  const [requireCareRelationship, setRequireCareRelationship] = useState(false);
  const reportsExport = capability.key === "analytics.reports-export";
  const applicationSearch = capability.key === "search.application-search";
  const appointments = capability.key === "scheduling.appointments";
  const panelRequired = capability.panelBinding === "REQUIRED";
  const roleRequired = requiresRbac && capability.roleBinding === "REQUIRED";
  const valid =
    (!panelRequired || panelIds.length > 0) &&
    (!roleRequired || roleIds.length > 0) &&
    (!reportsExport ||
      (Number.isInteger(Number(maxRows)) &&
        Number(maxRows) >= 1 &&
        Number(maxRows) <= 100)) &&
    (!applicationSearch ||
      (modelKeys.length > 0 &&
        Number.isInteger(Number(resultLimit)) &&
        Number(resultLimit) >= 1 &&
        Number(resultLimit) <= 25)) &&
    (!appointments ||
      (providerRoleIds.length > 0 &&
        customerRoleIds.length > 0 &&
        !providerRoleIds.some((roleId) => customerRoleIds.includes(roleId)) &&
        timezone.trim() &&
        Number.isInteger(Number(slotMinutes)) &&
        Number(slotMinutes) >= 15 &&
        Number(slotMinutes) <= 240 &&
        Number.isInteger(Number(cancellationWindowMinutes)) &&
        Number(cancellationWindowMinutes) >= 0 &&
        Number(cancellationWindowMinutes) <= 10080));
  const toggle = (values, setter, id) =>
    setter(
      values.includes(id)
        ? values.filter((item) => item !== id)
        : [...values, id],
    );
  return (
    <Modal
      title={`${capability.name} quraşdır`}
      description="Funksiyanın görünəcəyi panelləri və istifadəçi auditoriyasını seçin."
      onClose={onClose}
      size="wide"
    >
      <form
        className="space-y-6 p-5 sm:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit({
            capabilityKey: capability.key,
            ...(reportsExport
              ? {
                  config: {
                    defaultFormat,
                    maxRows: Number(maxRows),
                  },
                }
              : {}),
            ...(applicationSearch
              ? {
                  config: {
                    modelKeys,
                    resultLimit: Number(resultLimit),
                  },
                }
              : {}),
            ...(appointments
              ? {
                  config: {
                    timezone: timezone.trim(),
                    slotMinutes: Number(slotMinutes),
                    cancellationWindowMinutes: Number(
                      cancellationWindowMinutes,
                    ),
                    requireCareRelationship,
                  },
                }
              : {}),
            panelIds,
            roleBindings: appointments
              ? [
                  ...new Set([
                    ...providerRoleIds,
                    ...customerRoleIds,
                    ...moderatorRoleIds,
                  ]),
                ]
                  .map((roleId) => ({ roleId, scope: "ACCESS" }))
                  .concat(
                    providerRoleIds.map((roleId) => ({
                      roleId,
                      scope: "INITIATOR",
                    })),
                    customerRoleIds.map((roleId) => ({
                      roleId,
                      scope: "PARTICIPANT",
                    })),
                    moderatorRoleIds.map((roleId) => ({
                      roleId,
                      scope: "MODERATOR",
                    })),
                  )
              : roleIds.map((roleId) => ({
                  roleId,
                  scope: "ACCESS",
                })),
          });
        }}
      >
        {capability.panelBinding !== "NONE" && (
          <ChoiceGroup
            title="Panellər"
            help={
              panelRequired
                ? "Ən azı bir panel seçilməlidir."
                : "İstəyə bağlıdır."
            }
            items={panels}
            selected={panelIds}
            onToggle={(id) => toggle(panelIds, setPanelIds, id)}
          />
        )}
        {requiresRbac && !appointments && (
          <ChoiceGroup
            title="Auditoriya rolları"
            help={
              roleRequired ? "Ən azı bir rol seçilməlidir." : "İstəyə bağlıdır."
            }
            items={roles}
            selected={roleIds}
            onToggle={(id) => toggle(roleIds, setRoleIds, id)}
          />
        )}
        {appointments && (
          <fieldset className="space-y-4">
            <div>
              <legend className="font-black text-slate-900">
                Randevu auditoriyaları
              </legend>
              <p className="mt-1 text-xs text-slate-500">
                Provayder və rezervasiya edən rollar ayrı olmalıdır. Moderator bütün randevuları idarə edə bilər.
              </p>
            </div>
            <ChoiceGroup
              title="Xidmət göstərən rollar"
              help="Məsələn: Həkim, müəllim və ya məsləhətçi."
              items={roles.filter((role) => !customerRoleIds.includes(role.id))}
              selected={providerRoleIds}
              onToggle={(id) => toggle(providerRoleIds, setProviderRoleIds, id)}
            />
            <ChoiceGroup
              title="Rezervasiya edən rollar"
              help="Məsələn: Pasiyent, tələbə və ya müştəri."
              items={roles.filter((role) => !providerRoleIds.includes(role.id))}
              selected={customerRoleIds}
              onToggle={(id) => toggle(customerRoleIds, setCustomerRoleIds, id)}
            />
            <ChoiceGroup
              title="Moderator rolları"
              help="İstəyə bağlıdır; cədvəlləri və bütün randevuları idarə edir."
              items={roles}
              selected={moderatorRoleIds}
              onToggle={(id) => toggle(moderatorRoleIds, setModeratorRoleIds, id)}
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-sm font-bold text-slate-700">
                Saat qurşağı
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3"
                  onChange={(event) => setTimezone(event.target.value)}
                  placeholder="Asia/Baku"
                  value={timezone}
                />
              </label>
              <label className="text-sm font-bold text-slate-700">
                Slot müddəti (dəqiqə)
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3"
                  max="240"
                  min="15"
                  onChange={(event) => setSlotMinutes(event.target.value)}
                  type="number"
                  value={slotMinutes}
                />
              </label>
              <label className="text-sm font-bold text-slate-700">
                Ləğv pəncərəsi (dəqiqə)
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3"
                  max="10080"
                  min="0"
                  onChange={(event) =>
                    setCancellationWindowMinutes(event.target.value)
                  }
                  type="number"
                  value={cancellationWindowMinutes}
                />
              </label>
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4">
              <input
                checked={requireCareRelationship}
                className="mt-1"
                onChange={(event) =>
                  setRequireCareRelationship(event.target.checked)
                }
                type="checkbox"
              />
              <span>
                <strong className="block text-sm text-slate-950">
                  {t("smartCare.protection.installLabel")}
                </strong>
                <small className="mt-1 block leading-5 text-slate-600">
                  {t("smartCare.protection.installHelp")}
                </small>
              </span>
            </label>
          </fieldset>
        )}
        {reportsExport && (
          <fieldset>
            <legend className="font-black text-slate-900">
              İxrac sazlamaları
            </legend>
            <p className="mt-1 text-xs text-slate-500">
              İstifadəçi yalnız baxış icazəsi olan qeydləri ixrac edə biləcək.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-bold text-slate-700">
                Standart format
                <select
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-3"
                  onChange={(event) => setDefaultFormat(event.target.value)}
                  value={defaultFormat}
                >
                  <option value="CSV">CSV</option>
                  <option value="JSON">JSON</option>
                </select>
              </label>
              <label className="text-sm font-bold text-slate-700">
                Maksimum sətir
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3"
                  max="100"
                  min="1"
                  onChange={(event) => setMaxRows(event.target.value)}
                  type="number"
                  value={maxRows}
                />
              </label>
            </div>
          </fieldset>
        )}
        {applicationSearch && (
          <fieldset>
            <legend className="font-black text-slate-900">
              Axtarış əhatəsi
            </legend>
            <p className="mt-1 text-xs text-slate-500">
              Yalnız axtarış üçün işarələnmiş sahələri olan cədvəlləri seçin.
              Nəticələr istifadəçinin baxış icazələrinə görə süzüləcək.
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {models.map((model) => {
                const searchable = model.fields?.some(
                  (field) => field.searchable && !field.isDeprecated,
                );
                return (
                  <label
                    className={`flex items-center gap-3 rounded-xl border p-3 text-sm font-bold ${searchable ? "cursor-pointer border-slate-200" : "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400"}`}
                    key={model.id}
                  >
                    <input
                      checked={modelKeys.includes(model.key)}
                      disabled={!searchable}
                      onChange={() => toggle(modelKeys, setModelKeys, model.key)}
                      type="checkbox"
                    />
                    <span>
                      {model.name}
                      {!searchable && (
                        <small className="mt-1 block font-medium">
                          Axtarılan sahə yoxdur
                        </small>
                      )}
                    </span>
                  </label>
                );
              })}
              {!models.length && (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 sm:col-span-2">
                  Əvvəlcə məlumat modelində ən az bir cədvəl yaradın.
                </p>
              )}
            </div>
            <label className="mt-4 block text-sm font-bold text-slate-700">
              Hər cədvəl üzrə maksimum nəticə
              <input
                className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 sm:max-w-xs"
                max="25"
                min="1"
                onChange={(event) => setResultLimit(event.target.value)}
                type="number"
                value={resultLimit}
              />
            </label>
          </fieldset>
        )}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-5">
          <Button variant="secondary" onClick={onClose}>
            Ləğv et
          </Button>
          <Button disabled={!valid || busy} type="submit">
            {busy ? "Quraşdırılır..." : "Quraşdır"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ChoiceGroup({ title, help, items, selected, onToggle }) {
  return (
    <fieldset>
      <legend className="font-black text-slate-900">{title}</legend>
      <p className="mt-1 text-xs text-slate-500">{help}</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <label
            className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-bold"
            key={item.id}
          >
            <input
              checked={selected.includes(item.id)}
              onChange={() => onToggle(item.id)}
              type="checkbox"
            />
            {item.name}
          </label>
        ))}
        {!items.length && (
          <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            Uyğun seçim yoxdur. Əvvəlcə panel və ya rol yaradın.
          </p>
        )}
      </div>
    </fieldset>
  );
}
