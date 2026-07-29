import {
  ArrowRight,
  Database,
  FileText,
  Globe2,
  KeyRound,
  LayoutDashboard,
  LockKeyhole,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SectionHeading } from "./DesignSection";

export function PanelsSection({ application, builder, onCreate, onOpenPages }) {
  const isMultiple = application.panelMode === "MULTIPLE";

  return <div>
    <SectionHeading
      eyebrow="İstifadəçi təcrübələri"
      title="Panellər və giriş"
      text="Hər panel müəyyən auditoriya üçün hazırlanır. Panellərin məlumatları ortaqdır, amma istifadəçi yalnız roluna uyğun paneli görür."
      actions={isMultiple && <Button onClick={() => onCreate("panel")}><Plus className="size-4" /> Panel əlavə et</Button>}
    />

    <section className="mb-5 overflow-hidden rounded-3xl border border-indigo-200 bg-gradient-to-r from-indigo-950 via-slate-950 to-cyan-950 p-6 text-white shadow-sm">
      <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-black uppercase tracking-[0.16em] text-cyan-200">
            <LockKeyhole className="size-3.5" /> Bir sistem, ayrı istifadəçi təcrübələri
          </span>
          <h3 className="mt-4 text-xl font-black">{application.name}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            Məsələn, Admin paneli idarəçilər, Müştəri paneli isə son istifadəçilər üçündür. Hər iki panel eyni məlumat bazası və giriş sistemi ilə işləyir.
          </p>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <SharedResource icon={Database} label="Eyni məlumatlar" />
          <SharedResource icon={KeyRound} label="Eyni giriş" />
          <SharedResource icon={Users} label="Eyni istifadəçilər" />
          <SharedResource icon={Globe2} label="Eyni sayt ünvanı" />
        </div>
      </div>
    </section>

    {!isMultiple && <div className="mb-5 rounded-2xl border border-cyan-200 bg-cyan-50 p-4 text-sm leading-6 text-cyan-900">
      <b>Tək-panelli iş sahəsi:</b> bir Admin dashboard paneli saxlanılır və əlavə dashboard paneli yaradılmır. Landing dashboard paneli deyil, sistemin ayrıca ictimai səthidir.
    </div>}

    <div className="grid gap-5 xl:grid-cols-2">
      {builder.panels.map((panel, index) => {
        const pages = builder.pages.filter((page) => page.panelId === panel.id);
        const authoredPages = pages.filter((page) => !page.isSystem);
        const roles = (panel.audienceRoles ?? []).map((item) => item.role).filter(Boolean);

        return <article className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm" key={panel.id}>
          <div className="border-b border-slate-100 p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white shadow-lg shadow-indigo-200">
                  <LayoutDashboard className="size-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-lg font-black text-slate-950">{panel.name}</h3>
                    {panel.isDefault && <span className="rounded-full bg-indigo-50 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-indigo-700">Əsas panel</span>}
                    {panel.isActive === false && <span className="rounded-full bg-rose-50 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-rose-700">Deaktiv</span>}
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-400">/{panel.slug} · {panel.key}</p>
                </div>
              </div>
              <span className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-600">Panel {index + 1}</span>
            </div>
          </div>

          <div className="grid gap-3 p-5 sm:grid-cols-2">
            <PanelFact icon={FileText} label="Səhifələr" value={`${authoredPages.length} sizin səhifəniz · ${pages.length - authoredPages.length} hazır sistem səhifəsi`} />
            <PanelFact icon={ShieldCheck} label="Kim daxil ola bilər?" value={isMultiple ? "Seçilmiş rollara sahib istifadəçilər" : "Sistem üzvləri"} />
          </div>

          <div className="border-t border-slate-100 p-5">
            <p className="text-xs font-black uppercase tracking-[0.14em] text-slate-400">Bu paneli kim görə bilər?</p>
            {isMultiple ? <div className="mt-3 flex flex-wrap gap-2">
              {roles.map((role) => <span className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700" key={role.id}>
                <ShieldCheck className="size-3.5" /> {role.name}
              </span>)}
              {!roles.length && <span className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800">Hələ giriş rolu seçilməyib</span>}
            </div> : <p className="mt-2 text-sm leading-6 text-slate-500">Bu panel üçün ayrıca auditoriya seçimi tələb olunmur.</p>}
            {isMultiple && roles.length > 0 && <p className="mt-3 text-xs leading-5 text-slate-400">Bu rollardan ən azı biri verilmiş istifadəçi girişdən sonra bu paneli görəcək.</p>}
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-5 py-4">
            <span className="text-xs font-semibold text-slate-400">Eyni sistemdə işləyir</span>
            <Button variant="secondary" onClick={() => onOpenPages(panel.id)}>Bu panelin səhifələrini qur <ArrowRight className="size-4" /></Button>
          </div>
        </article>;
      })}
    </div>
  </div>;
}

function SharedResource({ icon: Icon, label }) {
  return <span className="flex min-w-24 flex-col gap-2 rounded-2xl border border-white/10 bg-white/5 p-3 text-slate-200">
    <Icon className="size-4 text-cyan-300" />
    <b>{label}</b>
  </span>;
}

function PanelFact({ icon: Icon, label, value }) {
  return <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
    <div className="flex items-center gap-2 text-xs font-bold text-slate-400"><Icon className="size-4 text-indigo-500" /> {label}</div>
    <p className="mt-2 text-sm font-black text-slate-800">{value}</p>
  </div>;
}
