import { Boxes, LayoutDashboard, Link2 } from "lucide-react";

export function WorkspaceTopologySummary({ workspace }) {
  if (!workspace) return null;

  return (
    <section className="mb-5 grid gap-3 sm:grid-cols-3">
      <SummaryCard icon={Boxes} label="İş sahəsi" value={workspace.name} />
      <SummaryCard
        icon={LayoutDashboard}
        label="Panel quruluşu"
        value={
          workspace.panelMode === "MULTIPLE"
            ? "Bir neçə panel"
            : "Tək panel"
        }
      />
      <SummaryCard
        icon={Link2}
        label="Panellər necə işləyir?"
        value="Məlumat və giriş ortaqdır"
      />
    </section>
  );
}

function SummaryCard({ icon: Icon, label, value }) {
  return (
    <div className="dashboard-card flex items-center gap-3 p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-400">{label}</p>
        <p className="truncate text-sm font-black text-slate-900">{value}</p>
      </div>
    </div>
  );
}
