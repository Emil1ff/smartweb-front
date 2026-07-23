import {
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

export function SystemCard({
  application,
  disabled,
  legacy,
  onOpen,
  onRemove,
  primary,
}) {
  const panels = application.panels ?? [];
  const counts = application._count ?? {};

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
          <div className="mt-5 flex flex-wrap gap-2">
            <Badge>
              {application.panelMode === "MULTIPLE"
                ? "Çoxpanelli"
                : "Təkpanelli"}
            </Badge>
            <Badge icon={<ShieldCheck className="size-3" />}>
              {application.accessMode}
            </Badge>
            <Badge icon={<Globe2 className="size-3" />}>Ortaq domen</Badge>
            <Badge>{application.status}</Badge>
          </div>
        </div>

        <PanelList panels={panels} />
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 px-6 py-3">
        <span className="text-xs text-slate-400">
          Sistem versiyası: v{application.version ?? 1}
        </span>
        <Button
          aria-label="Sistemi sil"
          className="min-h-8 px-2 text-red-600"
          disabled={disabled}
          onClick={onRemove}
          variant="ghost"
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </article>
  );
}

function SystemHeader({ application, legacy, onOpen, primary }) {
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
            {primary && <Badge accent>Vahid sistem</Badge>}
            {legacy && <Badge>Köhnə ayrıca sistem</Badge>}
          </div>
          <p className="mt-1 text-sm text-slate-500">/{application.slug}</p>
        </div>
      </div>
      <Button onClick={onOpen}>
        Studionu aç
        <ExternalLink className="size-4" />
      </Button>
    </div>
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

function PanelList({ panels }) {
  return (
    <div className="border-t border-slate-100 bg-slate-50/70 p-6 lg:border-l lg:border-t-0">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-black text-slate-900">Əlaqəli panellər</p>
          <p className="mt-1 text-xs text-slate-500">
            Hamısı bu sistemin resurslarını paylaşır.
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
                  /{panel.slug} · {panel.layoutType}
                </p>
              </div>
              {panel.isDefault && <Badge>Admin</Badge>}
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
