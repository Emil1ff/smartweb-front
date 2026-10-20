import {
  CheckCircle2,
  Circle,
  Database,
  ExternalLink,
  FileText,
  Globe2,
  LayoutDashboard,
  Link2,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useTranslation } from "react-i18next";
import {
  APPLICATION_ACTIONS,
  applicationLifecycle,
  canOpenLiveApplication,
  effectiveApplicationStatus,
  hasApplicationAction,
  suspensionDetails,
} from "@/features/applicationLifecycle/applicationLifecyclePolicy";

export function SystemCard({
  application,
  disabled,
  legacy,
  onOpen,
  onRemove,
  primary,
}) {
  const lifecycle = applicationLifecycle(application);
  const panels = application.panels ?? [];
  const counts = application._count ?? {};
  const authoredPageCount = Math.max(
    0,
    (counts.pages ?? 0) - panels.length * 6,
  );
  const steps = [
    { label: "Ən azı bir panel hazırdır", done: panels.length > 0 },
    { label: "Məlumat cədvəli yaradılıb", done: (counts.models ?? 0) > 0 },
    { label: "Panel üçün səhifə hazırlanıb", done: authoredPageCount > 0 },
    {
      label: "İlk canlı versiya yayımlanıb",
      done: Number(lifecycle.publishedVersion ?? 0) > 0,
    },
  ];
  const completedSteps = steps.filter((step) => step.done).length;
  const nextStep = steps.find((step) => !step.done)?.label;
  const canDelete = hasApplicationAction(
    application,
    APPLICATION_ACTIONS.DELETE,
  );

  return (
    <article className="dashboard-card overflow-hidden">
      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(320px,.72fr)]">
        <div className="p-6">
          <SystemHeader
            application={application}
            legacy={legacy}
            onOpen={onOpen}
            primary={primary}
          />
          <ResourceMetrics counts={counts} />
          <SetupProgress
            completed={completedSteps}
            nextStep={nextStep}
            steps={steps}
          />
          <div className="mt-5 flex flex-wrap gap-2">
            <LifecycleBadge application={application} />
            <Badge>
              {application.panelMode === "MULTIPLE"
                ? "Bir neçə panel"
                : "Tək panel"}
            </Badge>
            <Badge icon={<ShieldCheck className="size-3" />}>
              {application.accessMode === "RBAC"
                ? "Rol və icazələrlə giriş"
                : "Sadə üzvlük"}
            </Badge>
            <Badge icon={<Globe2 className="size-3" />}>
              Panellər eyni sayt ünvanındadır
            </Badge>
          </div>
        </div>

        <PanelList panels={panels} />
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 px-6 py-3">
        <span className="text-xs text-slate-400">
          Son dəyişiklik: #{lifecycle.version ?? "—"}
        </span>
        {canDelete && (
          <Button
            aria-label={`${application.name} sistemini sil`}
            className="min-h-8 px-3 text-red-600"
            disabled={disabled}
            onClick={onRemove}
            variant="ghost"
          >
            <Trash2 className="size-4" />
            Sistemi sil
          </Button>
        )}
      </div>
    </article>
  );
}

function SystemHeader({ application, legacy, onOpen, primary }) {
  const published = canOpenLiveApplication(application);

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white shadow-lg shadow-indigo-200">
          <LayoutDashboard className="size-6" />
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-xl font-black text-slate-950">
              {application.name}
            </h2>
            {primary && <Badge accent>Əsas sistem</Badge>}
            {legacy && <Badge>Köhnə sistem</Badge>}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Sayt ünvanı: /{application.slug}
          </p>
        </div>
      </div>
      <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
        {published && (
          <Button
            className="w-full sm:w-auto"
            onClick={() =>
              window.open(`/sites/${encodeURIComponent(application.slug)}`, "_blank")
            }
            variant="secondary"
          >
            <Globe2 className="size-4" />
            Tanıtım saytını aç
          </Button>
        )}
        <Button className="w-full sm:w-auto" onClick={onOpen}>
          Studio-da davam et
          <ExternalLink className="size-4" />
        </Button>
      </div>
    </div>
  );
}

function LifecycleBadge({ application }) {
  const { t } = useTranslation();
  const status = effectiveApplicationStatus(application);
  const suspension = suspensionDetails(application);
  const tone =
    status === "ACTIVE"
      ? "bg-emerald-100 text-emerald-700"
      : status === "SUSPENDED" || status === "DELETED"
        ? "bg-rose-100 text-rose-700"
        : "bg-amber-100 text-amber-800";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ${tone}`}>
      {t(`applicationLifecycle.states.${status}`, { defaultValue: status })}
      {status === "SUSPENDED" && suspension.source
        ? ` · ${suspension.source}`
        : ""}
    </span>
  );
}

function ResourceMetrics({ counts }) {
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-3">
      <ResourceMetric
        icon={Database}
        label="Cədvəl"
        value={counts.models ?? 0}
      />
      <ResourceMetric
        icon={FileText}
        label="Səhifə"
        value={counts.pages ?? 0}
      />
      <ResourceMetric
        icon={Link2}
        label="Əlaqə"
        value={counts.relations ?? 0}
      />
    </div>
  );
}

function SetupProgress({ completed, nextStep, steps }) {
  const progress = Math.round((completed / steps.length) * 100);

  return (
    <section className="mt-5 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-black text-slate-900">
            Quraşdırma: {completed}/{steps.length} mərhələ
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {nextStep
              ? `Növbəti addım: ${nextStep}`
              : "Əsas quraşdırma tamamlanıb. Sistemi yoxlaya bilərsiniz."}
          </p>
        </div>
        <span className="text-sm font-black text-indigo-700">{progress}%</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white">
        <span
          className="block h-full rounded-full bg-gradient-to-r from-indigo-600 to-cyan-500"
          style={{ width: `${progress}%` }}
        />
      </div>
      <ul className="mt-4 grid gap-2 text-xs text-slate-600 sm:grid-cols-2">
        {steps.map((step) => (
          <li className="flex items-center gap-2" key={step.label}>
            {step.done ? (
              <CheckCircle2 className="size-4 text-emerald-600" />
            ) : (
              <Circle className="size-4 text-slate-300" />
            )}
            <span className={step.done ? "font-semibold text-slate-800" : ""}>
              {step.label}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PanelList({ panels }) {
  return (
    <div className="border-t border-slate-100 bg-slate-50/70 p-6 lg:border-l lg:border-t-0">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-black text-slate-900">Əlaqəli panellər</p>
          <p className="mt-1 text-xs text-slate-500">
            Hamısı eyni məlumat və istifadəçilərlə işləyir.
          </p>
        </div>
        <Badge accent>{panels.length} panel</Badge>
      </div>

      <div className="mt-4 space-y-2">
        {panels.length > 0 ? (
          panels.map((panel) => (
            <div
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3"
              key={panel.id}
            >
              <span className="grid size-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
                <LayoutDashboard className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900">
                  {panel.name}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {panel.isDefault
                    ? "İdarəçilər üçün əsas panel"
                    : "Ayrıca auditoriya üçün panel"}
                </p>
              </div>
              {panel.isDefault && <Badge>Əsas panel</Badge>}
            </div>
          ))
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 p-4 text-sm text-slate-500">
            Panel məlumatı tapılmadı.
          </p>
        )}
      </div>
    </div>
  );
}

function ResourceMetric({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
      <Icon className="size-4 text-indigo-600" />
      <div>
        <p className="text-lg font-black leading-none text-slate-900">{value}</p>
        <p className="mt-1 text-xs text-slate-500">{label}</p>
      </div>
    </div>
  );
}

function Badge({ accent = false, children, icon }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
        accent
          ? "bg-indigo-100 text-indigo-700"
          : "bg-slate-100 text-slate-600"
      }`}
    >
      {icon}
      {children}
    </span>
  );
}
