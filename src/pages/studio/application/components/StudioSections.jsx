import { Database, Eye, FileText, LayoutDashboard, Plus, Rocket } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { fetchApplication } from "@/store/slices/applicationsSlice";
import { bootstrapBuilder, publishApplication } from "@/store/slices/builderSlice";
import { SectionHeading } from "./DesignSection";

export { PagesSection } from "./PagesSection";
export { PanelsSection } from "./PanelsSection";

export function OverviewSection({ application, builder, onCreate }) {
  const metrics = [
    ["Panel", builder.panels.length, LayoutDashboard],
    ["Səhifə", builder.pages.length, FileText],
    ["Cədvəl", builder.models.length, Database],
    ["Əlaqə", builder.relations.length, Rocket],
  ];

  return <div>
    <SectionHeading
      eyebrow="Project overview"
      title="Layihənin icmalı"
      text="Dashboard sisteminizin draft vəziyyəti, strukturu və yayıma hazırlığı."
    />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map(([label, value, Icon]) => <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" key={label}>
        <div className="flex items-center justify-between">
          <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><Icon className="size-4" /></span>
          <span className="text-xs font-bold text-slate-400">LIVE MODEL</span>
        </div>
        <p className="mt-5 text-3xl font-black">{value}</p>
        <p className="mt-1 text-sm text-slate-500">{label}</p>
      </section>)}
    </div>
    <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <h3 className="font-black">Növbəti addım</h3>
      <p className="mt-1 text-sm text-slate-500">Əvvəl məlumat modelini və səhifələri qurun, sonra önizləyib yayımlayın.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        {application.panelMode === "MULTIPLE" && <Button onClick={() => onCreate("panel")}><Plus className="size-4" /> Panel yarat</Button>}
        <Button variant="secondary" onClick={() => onCreate("model")}>Cədvəl yarat</Button>
        <Button variant="secondary" onClick={() => onCreate("page")}>Səhifə yarat</Button>
      </div>
    </section>
  </div>;
}

export function PublishSection({ applicationId, builder, dispatch, onPreview }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function publish() {
    setMessage("");
    const result = await dispatch(publishApplication({ applicationId }));
    if (result.type.endsWith("/rejected")) {
      setError(true);
      setMessage(result.payload?.code === "DRAFT_REVISION_CONFLICT"
        ? "Draft yenilənib. Son revision yükləndi; yenidən yoxlayıb yayımlayın."
        : result.payload?.message ?? "Yayımlama tamamlanmadı.");
      return;
    }
    setError(false);
    setMessage(`Versiya ${result.payload.version.version} canlıya yayımlandı.`);
    await Promise.all([
      dispatch(fetchApplication(applicationId)),
      dispatch(bootstrapBuilder(applicationId)),
    ]);
  }

  return <div>
    <SectionHeading
      eyebrow="Release center"
      title="Önizləmə və yayım"
      text="Draftı əvvəl real sayt görünüşündə yoxlayın, sonra dəyişməz versiya kimi canlıya çıxarın."
    />
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <span className="grid size-12 place-items-center rounded-2xl bg-cyan-50 text-cyan-600"><Eye className="size-5" /></span>
        <h3 className="mt-5 text-xl font-black">Draftı önizlə</h3>
        <p className="mt-2 text-sm leading-6 text-slate-500">Revision {builder.draft?.revision ?? 1} üçün təhlükəsiz, qısaömürlü preview yaradılır. Production məlumatları dəyişmir.</p>
        <Button className="mt-6" variant="secondary" onClick={onPreview}><Eye className="size-4" /> Yeni tabda aç</Button>
      </section>
      <section className="rounded-3xl border border-slate-200 bg-slate-950 p-6 text-white shadow-sm">
        <span className="grid size-12 place-items-center rounded-2xl bg-indigo-500"><Rocket className="size-5" /></span>
        <h3 className="mt-5 text-xl font-black">Canlıya yayımla</h3>
        <p className="mt-2 text-sm leading-6 text-slate-400">Cari draft validasiya olunur və ayrıca published snapshot yaranır. Mövcud canlı versiya atomik dəyişir.</p>
        <Button className="mt-6" disabled={builder.mutationStatus === "loading"} onClick={publish}>{builder.mutationStatus === "loading" ? "Yayımlanır..." : "Canlıya yayımla"}</Button>
      </section>
    </div>
    {message && <p className={`mt-5 rounded-xl p-4 text-sm font-bold ${error ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>{message}</p>}
    <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-black">Yayım tarixçəsi</p>
          <p className="mt-1 text-xs text-slate-500">{builder.versions.length} dəyişməz versiya saxlanılır.</p>
        </div>
        {builder.versions[0] && <span className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">LIVE v{builder.versions[0].version}</span>}
      </div>
    </section>
  </div>;
}
