import { ChevronDown, ChevronUp, LayoutDashboard, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import {
  createPageComponent,
  deletePage,
  fetchPageComponents,
  reorderPages,
} from "@/store/slices/builderSlice";
import { SectionHeading } from "./DesignSection";

export function PagesSection({ applicationId, builder, onCreate, dispatch }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedPanelId = searchParams.get("panel");
  const requestedPanel = builder.panels.find(
    (panel) => panel.id === requestedPanelId,
  );
  const defaultPanel =
    builder.panels.find((panel) => panel.isDefault) ?? builder.panels[0];
  const activePanel = requestedPanel ?? defaultPanel;
  const effectivePanelId = activePanel?.id ?? "";
  const authoredPages = builder.pages.filter((page) => !page.isSystem && page.panelId === effectivePanelId);
  const [pageId, setPageId] = useState(authoredPages[0]?.id ?? "");
  const page = authoredPages.find((item) => item.id === pageId) ?? authoredPages[0];
  const effectivePageId = page?.id ?? "";
  const components = builder.componentsByPage[effectivePageId] ?? [];
  const [adding, setAdding] = useState(false);
  const [component, setComponent] = useState({ type: "TABLE", modelId: builder.models[0]?.id ?? "" });

  useEffect(() => {
    if (effectivePageId) dispatch(fetchPageComponents({ applicationId, pageId: effectivePageId }));
  }, [applicationId, dispatch, effectivePageId]);

  function changePanel(panelId) {
    const firstPage = builder.pages.find((item) => !item.isSystem && item.panelId === panelId);
    setPageId(firstPage?.id ?? "");
    setAdding(false);
    setSearchParams({ panel: panelId }, { replace: true });
  }

  async function movePage(pageToMove, direction) {
    const panelPages = builder.pages
      .filter((item) => item.panelId === pageToMove.panelId)
      .sort((a, b) => a.order - b.order);
    const current = panelPages.findIndex((item) => item.id === pageToMove.id);
    const target = current + direction;
    if (target < 0 || target >= panelPages.length) return;
    [panelPages[current], panelPages[target]] = [panelPages[target], panelPages[current]];
    await dispatch(reorderPages({
      applicationId,
      panelId: pageToMove.panelId,
      pages: panelPages.map((item, order) => ({ id: item.id, order })),
    }));
  }

  async function removePage(pageToRemove) {
    if (!window.confirm(`“${pageToRemove.name}” səhifəsi silinsin?`)) return;
    const result = await dispatch(deletePage({ applicationId, pageId: pageToRemove.id }));
    if (!result.type.endsWith("/rejected") && effectivePageId === pageToRemove.id) {
      setPageId(authoredPages.find((item) => item.id !== pageToRemove.id)?.id ?? "");
    }
  }

  async function addComponent(event) {
    event.preventDefault();
    const model = builder.models.find((item) => item.id === component.modelId);
    const fields = (model?.fields ?? []).filter((field) => !field.isSystem).map((field) => field.key);
    const binding = { modelId: component.modelId };
    const config = {};

    if (component.type === "TABLE") {
      binding.columns = fields;
      binding.filters = [];
      Object.assign(config, { title: model?.pluralName, pageSize: 25, showSearch: true });
    }
    if (component.type === "FORM") {
      binding.fields = fields;
      binding.mode = "CREATE";
      Object.assign(config, { title: `Yeni ${model?.name}`, submitLabel: "Yadda saxla" });
    }
    if (component.type === "DETAIL") {
      binding.fields = fields;
      binding.recordParam = "id";
      config.title = model?.name;
    }
    if (component.type === "STATISTIC") {
      binding.aggregation = "COUNT";
      config.label = `${model?.pluralName} sayı`;
    }

    const result = await dispatch(createPageComponent({
      applicationId,
      pageId: effectivePageId,
      input: {
        type: component.type,
        componentVersion: 1,
        grid: {
          desktop: {
            x: 0,
            y: components.length * 4,
            width: component.type === "STATISTIC" ? 3 : 12,
            height: component.type === "STATISTIC" ? 2 : 4,
          },
        },
        config,
        binding,
      },
    }));
    if (!result.type.endsWith("/rejected")) setAdding(false);
  }

  return <div>
    <SectionHeading
      eyebrow="Page builder"
      title="Səhifələr"
      text="Hər səhifə konkret panelə məxsusdur. Məlumat modeli ortaq qalır, runtime menyusu isə istifadəçinin daxil olduğu panelə görə qurulur."
      actions={<Button disabled={!effectivePanelId} onClick={() => onCreate({ type: "page", panelId: effectivePanelId })}><Plus className="size-4" /> Səhifə</Button>}
    />

    <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.14em] text-indigo-600">Aktiv panel konteksti</p>
          <p className="mt-1 text-sm text-slate-500">Siyahı, səhifə sırası və yeni səhifə bu panel daxilində idarə olunur.</p>
        </div>
        {builder.panels.length > 1 ? <label className="min-w-64 text-xs font-black text-slate-500">
          Panel
          <select className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-800 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" value={effectivePanelId} onChange={(event) => changePanel(event.target.value)}>
            {builder.panels.map((panel) => <option key={panel.id} value={panel.id}>{panel.name}</option>)}
          </select>
        </label> : activePanel && <span className="inline-flex items-center gap-2 rounded-xl bg-indigo-50 px-4 py-3 text-sm font-black text-indigo-700">
          <LayoutDashboard className="size-4" /> {activePanel.name}
        </span>}
      </div>
    </section>

    <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="px-2">
          <h3 className="font-black">{activePanel?.name ?? "Panel yoxdur"}</h3>
          <p className="mt-1 text-xs text-slate-400">{authoredPages.length} istifadəçi səhifəsi</p>
        </div>
        <div className="mt-3 space-y-2">
          {authoredPages.map((item) => <PageListItem
            active={effectivePageId === item.id}
            item={item}
            key={item.id}
            onMove={movePage}
            onRemove={removePage}
            onSelect={setPageId}
          />)}
          {!authoredPages.length && <div className="px-2 py-8 text-center">
            <p className="text-sm font-bold text-slate-500">Bu paneldə səhifə yoxdur.</p>
            <button className="mt-2 text-xs font-black text-indigo-600" onClick={() => onCreate({ type: "page", panelId: effectivePanelId })}>İlk səhifəni yarat</button>
          </div>}
        </div>
      </section>

      <div>
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h3 className="font-black">{page?.name ?? "Səhifə seçin"}</h3>
            <p className="text-xs text-slate-400">{activePanel?.name} · 12 sütunlu responsive canvas</p>
          </div>
          <Button disabled={!effectivePageId || !builder.models.length} variant="secondary" onClick={() => setAdding(true)}><Plus className="size-4" /> Komponent</Button>
        </div>
        <div className="min-h-96 rounded-2xl border-2 border-dashed border-slate-200 bg-white p-4">
          <div className="grid grid-cols-12 gap-3">
            {components.map((item) => <article className="col-span-12 rounded-xl border border-slate-200 bg-slate-50 p-4 md:col-span-6" key={item.id}>
              <div className="flex justify-between"><b>{item.config?.title ?? item.config?.label ?? item.type}</b><span className="text-xs font-black text-indigo-600">{item.type}</span></div>
              <p className="mt-2 text-xs text-slate-400">{builder.models.find((model) => model.id === item.binding?.modelId)?.name ?? "Model yoxdur"}</p>
            </article>)}
          </div>
          {!components.length && <p className="py-32 text-center text-sm text-slate-400">{effectivePageId ? "Canvas boşdur. Komponent əlavə edin." : "Paneldən bir səhifə seçin və ya yenisini yaradın."}</p>}
        </div>
      </div>
    </div>

    {adding && <Modal title="Komponent əlavə et" onClose={() => setAdding(false)}>
      <form className="space-y-4 p-6" onSubmit={addComponent}>
        <Select label="Komponent" value={component.type} options={builder.registry.map((item) => [item.type, item.label])} onChange={(value) => setComponent((current) => ({ ...current, type: value }))} />
        <Select label="Məlumat cədvəli" value={component.modelId} options={builder.models.map((item) => [item.id, item.name])} onChange={(value) => setComponent((current) => ({ ...current, modelId: value }))} />
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setAdding(false)}>Ləğv et</Button><Button type="submit">Əlavə et</Button></div>
      </form>
    </Modal>}
  </div>;
}

function PageListItem({ active, item, onMove, onRemove, onSelect }) {
  return <div className={`flex items-center gap-1 rounded-xl p-1 ${active ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50"}`}>
    <button className="min-w-0 flex-1 px-2 py-2 text-left text-sm font-bold" onClick={() => onSelect(item.id)}>
      {item.name}
      <span className="mt-1 block truncate text-xs font-normal text-slate-400">/{item.slug}</span>
    </button>
    <div className="flex shrink-0">
      <button aria-label="Yuxarı daşı" className="grid size-8 place-items-center rounded-lg hover:bg-white" onClick={() => onMove(item, -1)}><ChevronUp className="size-3.5" /></button>
      <button aria-label="Aşağı daşı" className="grid size-8 place-items-center rounded-lg hover:bg-white" onClick={() => onMove(item, 1)}><ChevronDown className="size-3.5" /></button>
      <button aria-label="Səhifəni sil" className="grid size-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30" disabled={item.isHome || item.isSystem} onClick={() => onRemove(item)}><Trash2 className="size-3.5" /></button>
    </div>
  </div>;
}

function Select({ label, options, onChange, ...props }) {
  return <label className="block text-sm font-bold text-slate-700">
    {label}
    <select className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal" onChange={(event) => onChange(event.target.value)} {...props}>
      {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
    </select>
  </label>;
}
