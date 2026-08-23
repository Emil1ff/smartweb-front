import {
  ChevronDown,
  ChevronUp,
  Database,
  LayoutDashboard,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import {
  bootstrapBuilder,
  createPageComponent,
  deletePageComponent,
  deletePage,
  fetchPageComponents,
  reorderPages,
  updatePage,
  updatePageComponent,
  updatePageComponentLayout,
} from "@/store/slices/builderSlice";
import {
  getComponentGridProps,
  normalizeComponentGrid,
} from "@/utils/componentGrid";
import { ComponentSettingsModal } from "./ComponentSettingsModal";
import { SectionHeading } from "./DesignSection";
import { PageSettingsModal } from "./PageSettingsModal";

export function PagesSection({
  applicationId,
  builder,
  onCreate,
  dispatch,
  onNavigateSection,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedPanelId = searchParams.get("panel");
  const requestedPanel = builder.panels.find(
    (panel) => panel.id === requestedPanelId,
  );
  const defaultPanel =
    builder.panels.find((panel) => panel.isDefault) ?? builder.panels[0];
  const activePanel = requestedPanel ?? defaultPanel;
  const effectivePanelId = activePanel?.id ?? "";
  const authoredPages = builder.pages
    .filter((page) => !page.isSystem && page.panelId === effectivePanelId)
    .sort((left, right) => (left.order ?? 0) - (right.order ?? 0));
  const [pageId, setPageId] = useState(authoredPages[0]?.id ?? "");
  const knownPageIds = useRef(new Set(authoredPages.map((item) => item.id)));
  const page = authoredPages.find((item) => item.id === pageId) ?? authoredPages[0];
  const effectivePageId = page?.id ?? "";
  const components = [...(builder.componentsByPage[effectivePageId] ?? [])].sort(
    (left, right) => (left.order ?? 0) - (right.order ?? 0),
  );
  const [adding, setAdding] = useState(false);
  const [component, setComponent] = useState({
    type: "TABLE",
    modelId: builder.models[0]?.id ?? "",
    name: "",
  });
  const [editing, setEditing] = useState(null);
  const [editingPage, setEditingPage] = useState(null);
  const [pageBusyId, setPageBusyId] = useState("");
  const [pageError, setPageError] = useState("");
  const [busyComponentId, setBusyComponentId] = useState("");
  const [componentError, setComponentError] = useState("");
  const [confirmDeletePage, setConfirmDeletePage] = useState(null);
  const [confirmDeleteComponent, setConfirmDeleteComponent] = useState(null);
  const requestedComponentModel = builder.models.find(
    (item) => item.id === component.modelId,
  );
  const effectiveComponentModelId =
    requestedComponentModel?.id ?? builder.models[0]?.id ?? "";
  const selectedModel = builder.models.find(
    (item) => item.id === effectiveComponentModelId,
  );
  const selectedModelFields = (selectedModel?.fields ?? []).filter(
    (field) => !field.isSystem,
  );
  const selectedTypeNeedsFields = component.type !== "STATISTIC";
  const canCreateComponent =
    Boolean(effectivePageId && selectedModel) &&
    (!selectedTypeNeedsFields || selectedModelFields.length > 0);

  useEffect(() => {
    if (effectivePageId) dispatch(fetchPageComponents({ applicationId, pageId: effectivePageId }));
  }, [applicationId, dispatch, effectivePageId]);

  useEffect(() => {
    const currentPages = builder.pages
      .filter(
        (item) => !item.isSystem && item.panelId === effectivePanelId,
      )
      .sort((left, right) => (left.order ?? 0) - (right.order ?? 0));
    const currentIds = new Set(currentPages.map((item) => item.id));
    const createdPage = currentPages.find(
      (item) => !knownPageIds.current.has(item.id),
    );
    knownPageIds.current = currentIds;
    if (createdPage) setPageId(createdPage.id);
  }, [builder.pages, effectivePanelId]);

  function changePanel(panelId) {
    const panelPages = builder.pages.filter(
      (item) => !item.isSystem && item.panelId === panelId,
    );
    const firstPage = panelPages[0];
    knownPageIds.current = new Set(panelPages.map((item) => item.id));
    setPageId(firstPage?.id ?? "");
    setAdding(false);
    setEditing(null);
    setEditingPage(null);
    setPageError("");
    setComponentError("");
    setSearchParams({ panel: panelId }, { replace: true });
  }

  function selectPage(nextPageId) {
    setPageId(nextPageId);
    setAdding(false);
    setEditing(null);
    setEditingPage(null);
    setPageError("");
    setComponentError("");
  }

  async function movePage(pageToMove, direction) {
    if (pageBusyId) return;
    const panelPages = builder.pages
      .filter((item) => item.panelId === pageToMove.panelId)
      .sort((a, b) => a.order - b.order);
    const authoredIndexes = panelPages.flatMap((item, index) =>
      item.isSystem ? [] : [index],
    );
    const current = authoredIndexes.findIndex(
      (index) => panelPages[index].id === pageToMove.id,
    );
    const target = current + direction;
    if (current < 0 || target < 0 || target >= authoredIndexes.length) return;
    const sourceIndex = authoredIndexes[current];
    const targetIndex = authoredIndexes[target];
    [panelPages[sourceIndex], panelPages[targetIndex]] = [
      panelPages[targetIndex],
      panelPages[sourceIndex],
    ];
    setPageBusyId(pageToMove.id);
    setPageError("");
    try {
      await dispatch(reorderPages({
        applicationId,
        panelId: pageToMove.panelId,
        pages: panelPages.map((item, order) => ({
          id: item.id,
          order,
          version: item.version,
        })),
      })).unwrap();
    } catch (error) {
      setPageError(pageErrorMessage(error));
      if (error?.code === "PAGE_REORDER_VERSION_CONFLICT")
        await dispatch(bootstrapBuilder(applicationId));
    } finally {
      setPageBusyId("");
    }
  }

  async function removePage(pageToRemove) {
    if (pageBusyId) return;
    setPageBusyId(pageToRemove.id);
    setPageError("");
    try {
      await dispatch(
        deletePage({ applicationId, pageId: pageToRemove.id }),
      ).unwrap();
      setConfirmDeletePage(null);
      if (effectivePageId === pageToRemove.id)
        setPageId(
          authoredPages.find((item) => item.id !== pageToRemove.id)?.id ?? "",
        );
    } catch (error) {
      setPageError(pageErrorMessage(error));
    } finally {
      setPageBusyId("");
    }
  }

  async function savePage(input) {
    if (!editingPage || pageBusyId) return;
    setPageBusyId(editingPage.id);
    setPageError("");
    try {
      await dispatch(
        updatePage({
          applicationId,
          pageId: editingPage.id,
          input,
        }),
      ).unwrap();
      setEditingPage(null);
    } catch (error) {
      if (error?.code === "PAGE_VERSION_CONFLICT") {
        await dispatch(bootstrapBuilder(applicationId));
        setEditingPage(null);
      }
      setPageError(pageErrorMessage(error));
    } finally {
      setPageBusyId("");
    }
  }

  async function addComponent(event) {
    event.preventDefault();
    if (!canCreateComponent) return;
    const model = selectedModel;
    const fields = selectedModelFields.map((field) => field.key);
    const binding = { modelId: effectiveComponentModelId };
    const config = {};
    const customName = component.name.trim();

    if (component.type === "TABLE") {
      binding.columns = fields;
      binding.filters = [];
      Object.assign(config, {
        title: customName || model?.pluralName,
        pageSize: 25,
        showSearch: true,
      });
    }
    if (component.type === "FORM") {
      binding.fields = fields;
      binding.mode = "CREATE";
      Object.assign(config, {
        title: customName || `Yeni ${model?.name}`,
        submitLabel: "Yadda saxla",
      });
    }
    if (component.type === "DETAIL") {
      binding.fields = fields;
      binding.recordParam = "id";
      config.title = customName || model?.name;
    }
    if (component.type === "STATISTIC") {
      binding.aggregation = "COUNT";
      config.label = customName || `${model?.pluralName} sayı`;
    }

    setComponentError("");
    setBusyComponentId("new");
    try {
      await dispatch(createPageComponent({
        applicationId,
        pageId: effectivePageId,
        input: {
          type: component.type,
          componentVersion: 1,
          grid: nextComponentGrid(components, component.type),
          config,
          binding,
        },
      })).unwrap();
      setAdding(false);
      setComponent((current) => ({ ...current, name: "" }));
    } catch (error) {
      setComponentError(componentErrorMessage(error));
    } finally {
      setBusyComponentId("");
    }
  }

  async function saveComponent(input) {
    const current = components.find((item) => item.id === editing?.id);
    if (!current) return;

    setBusyComponentId(current.id);
    setComponentError("");
    try {
      await dispatch(updatePageComponent({
        applicationId,
        pageId: effectivePageId,
        componentId: current.id,
        input,
      })).unwrap();
      setEditing(null);
    } catch (error) {
      await refreshComponentsAfterConflict(error);
      setComponentError(componentErrorMessage(error));
    } finally {
      setBusyComponentId("");
    }
  }

  async function moveComponent(componentToMove, direction) {
    if (busyComponentId) return;
    const current = components.findIndex(
      (item) => item.id === componentToMove.id,
    );
    const target = current + direction;
    if (current < 0 || target < 0 || target >= components.length) return;
    const reordered = [...components];
    const source = reordered[current];
    const destination = reordered[target];
    [reordered[current], reordered[target]] = [
      { ...destination, grid: source.grid },
      { ...source, grid: destination.grid },
    ];
    await saveLayout(reordered, componentToMove.id);
  }

  async function resizeComponent(componentToResize, width) {
    if (busyComponentId) return;
    if (componentToResize.grid?.desktop?.width === width) return;
    const resized = resizeDesktopPlacement(
      components,
      componentToResize.id,
      width,
    );
    await saveLayout(resized, componentToResize.id);
  }

  async function saveLayout(nextComponents, componentId) {
    setBusyComponentId(componentId);
    setComponentError("");
    try {
      await dispatch(updatePageComponentLayout({
        applicationId,
        pageId: effectivePageId,
        components: componentLayoutPayload(nextComponents),
      })).unwrap();
    } catch (error) {
      await refreshComponentsAfterConflict(error);
      setComponentError(componentErrorMessage(error));
    } finally {
      setBusyComponentId("");
    }
  }

  async function removeComponent(componentToRemove) {
    setBusyComponentId(componentToRemove.id);
    setComponentError("");
    try {
      await dispatch(deletePageComponent({
        applicationId,
        pageId: effectivePageId,
        componentId: componentToRemove.id,
        version: componentToRemove.version,
      })).unwrap();
      setConfirmDeleteComponent(null);
      if (editing?.id === componentToRemove.id) setEditing(null);
    } catch (error) {
      await refreshComponentsAfterConflict(error);
      setComponentError(componentErrorMessage(error));
    } finally {
      setBusyComponentId("");
    }
  }

  async function refreshComponentsAfterConflict(error) {
    if (
      ![
        "COMPONENT_LAYOUT_SET_CHANGED",
        "COMPONENT_LAYOUT_SET_INVALID",
        "COMPONENT_VERSION_CONFLICT",
      ].includes(error?.code)
    )
      return;
    await dispatch(
      fetchPageComponents({ applicationId, pageId: effectivePageId }),
    );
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
          {authoredPages.map((item, index) => <PageListItem
            active={effectivePageId === item.id}
            disabled={Boolean(pageBusyId)}
            isFirst={index === 0}
            isLast={index === authoredPages.length - 1}
            item={item}
            key={item.id}
            onEdit={setEditingPage}
            onMove={movePage}
            onRemove={setConfirmDeletePage}
            onSelect={selectPage}
          />)}
          {!authoredPages.length && <div className="px-2 py-8 text-center">
            <p className="text-sm font-bold text-slate-500">Bu paneldə səhifə yoxdur.</p>
            <Button className="mt-2 h-auto min-h-0 px-0 text-xs text-indigo-600 hover:bg-transparent hover:underline" onClick={() => onCreate({ type: "page", panelId: effectivePanelId })} variant="ghost">İlk səhifəni yarat</Button>
          </div>}
        </div>
      </section>

      <div className="min-w-0">
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="font-black">{page?.name ?? "Səhifə seçin"}</h3>
            <p className="text-xs text-slate-400">{activePanel?.name} · Masaüstü, planşet və mobil üçün adaptiv düzülüş</p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Button
              className="w-full sm:w-auto"
              disabled={!page || Boolean(pageBusyId)}
              variant="secondary"
              onClick={() => {
                setPageError("");
                setEditingPage(page);
              }}
            >
              <Pencil className="size-4" /> Səhifəni sazla
            </Button>
            <Button
              className="w-full sm:w-auto"
              disabled={!effectivePageId || !builder.models.length}
              title={
                !builder.models.length
                  ? "Əvvəl məlumat modelində cədvəl yaradın"
                  : undefined
              }
              variant="secondary"
              onClick={() => {
                setComponentError("");
                setAdding(true);
              }}
            >
              <Plus className="size-4" /> Komponent əlavə et
            </Button>
          </div>
        </div>

        {pageError && <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700" role="alert">
          {pageError}
        </div>}
        {componentError && <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700" role="alert">
          {componentError}
        </div>}

        <div className="min-h-96 rounded-2xl border-2 border-dashed border-slate-200 bg-white p-4">
          {!builder.models.length && <div className="mb-4 flex flex-col items-start gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
                <Database className="size-5" />
              </span>
              <div>
                <h4 className="font-black text-amber-950">Əvvəl məlumat cədvəli yaradın</h4>
                <p className="mt-1 max-w-xl text-sm leading-6 text-amber-800">
                  Səhifə komponentləri məlumat modelindəki cədvəllərə bağlanır.
                  Cədvəl və sahələr hazır olduqdan sonra burada forma, siyahı və göstərici əlavə edə bilərsiniz.
                </p>
              </div>
            </div>
            <Button
              className="w-full shrink-0 sm:w-auto"
              variant="secondary"
              onClick={() => onNavigateSection("schema")}
            >
              Məlumat modelinə keç
            </Button>
          </div>}

          <div className="grid auto-rows-[minmax(24px,auto)] grid-cols-12 gap-3">
            {components.map((item, index) => <ComponentCard
              component={item}
              index={index}
              isBusy={Boolean(busyComponentId)}
              isFirst={index === 0}
              isLast={index === components.length - 1}
              key={item.id}
              minimumWidth={
                builder.registry.find(
                  (definition) => definition.type === item.type,
                )?.minimumSize?.width ?? 1
              }
              model={builder.models.find(
                (model) => model.id === item.binding?.modelId,
              )}
              onEdit={() => {
                setComponentError("");
                setEditing(item);
              }}
              onMove={(direction) => moveComponent(item, direction)}
              onRemove={() => setConfirmDeleteComponent(item)}
              onResize={(width) => resizeComponent(item, width)}
            />)}
          </div>
          {!components.length && effectivePageId && builder.models.length && <div className="grid min-h-80 place-items-center px-4 text-center">
            <div>
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
                <LayoutDashboard className="size-6" />
              </span>
              <h4 className="mt-4 font-black text-slate-800">Bu səhifə hələ boşdur</h4>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                İlk komponenti əlavə edin. Məsələn, cədvəl qeydləri göstərəcək, forma yeni qeyd yaradacaq, göstərici isə ümumi sayı verəcək.
              </p>
              <Button className="mt-5" onClick={() => setAdding(true)}>
                <Plus className="size-4" /> İlk komponenti əlavə et
              </Button>
            </div>
          </div>}
          {!effectivePageId && <div className="grid min-h-80 place-items-center px-4 text-center">
            <div>
              <h4 className="font-black text-slate-700">Əvvəl səhifə yaradın</h4>
              <p className="mt-2 text-sm text-slate-500">
                Komponentləri yerləşdirmək üçün bu paneldə ən azı bir istifadəçi səhifəsi olmalıdır.
              </p>
              <Button
                className="mt-5"
                disabled={!effectivePanelId}
                onClick={() =>
                  onCreate({ type: "page", panelId: effectivePanelId })
                }
              >
                <Plus className="size-4" /> İlk səhifəni yarat
              </Button>
            </div>
          </div>}
        </div>
      </div>
    </div>

    {adding && <Modal title="Komponent əlavə et" onClose={() => setAdding(false)}>
      <form className="space-y-4 p-6" onSubmit={addComponent}>
        <Select label="Komponent növü" value={component.type} options={builder.registry.map((item) => [item.type, componentTypeLabel(item.type)])} onChange={(value) => setComponent((current) => ({ ...current, type: value }))} />
        <Select label="Məlumat cədvəli" value={effectiveComponentModelId} options={builder.models.map((item) => [item.id, item.name])} onChange={(value) => setComponent((current) => ({ ...current, modelId: value }))} />
        <TextInput
          hint="Boş saxlasanız, cədvəlin adına uyğun başlıq avtomatik yazılacaq."
          label={component.type === "STATISTIC" ? "Göstəricinin adı" : "Başlıq"}
          maxLength={160}
          placeholder={defaultComponentName(component.type, selectedModel)}
          value={component.name}
          onChange={(value) =>
            setComponent((current) => ({ ...current, name: value }))
          }
        />
        {selectedTypeNeedsFields && selectedModel && !selectedModelFields.length && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Bu komponent üçün <b>{selectedModel.name}</b> cədvəlində ən azı bir məlumat sahəsi olmalıdır.
        </div>}
        {componentError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700" role="alert">
          {componentError}
        </div>}
        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <Button className="w-full sm:w-auto" variant="secondary" onClick={() => setAdding(false)}>Ləğv et</Button>
          <Button className="w-full sm:w-auto" disabled={!canCreateComponent || busyComponentId === "new"} type="submit">
            {busyComponentId === "new" ? "Əlavə olunur..." : "Komponenti əlavə et"}
          </Button>
        </div>
      </form>
    </Modal>}

    {editing && <ComponentSettingsModal
      component={
        components.find((item) => item.id === editing.id) ?? editing
      }
      error={componentError}
      models={builder.models}
      pages={builder.pages}
      saving={busyComponentId === editing.id}
      onClose={() => {
        if (!busyComponentId) setEditing(null);
      }}
      onSave={saveComponent}
    />}

    {editingPage && <PageSettingsModal
      error={pageError}
      page={editingPage}
      saving={pageBusyId === editingPage.id}
      onClose={() => {
        if (!pageBusyId) setEditingPage(null);
      }}
      onSave={savePage}
    />}

    {confirmDeletePage && <ConfirmDialog
      busy={pageBusyId === confirmDeletePage.id}
      confirmLabel="Sil"
      description={`“${confirmDeletePage.name}” səhifəsi silinsin?`}
      onClose={() => setConfirmDeletePage(null)}
      onConfirm={() => removePage(confirmDeletePage)}
      title="Səhifəni sil"
    />}

    {confirmDeleteComponent && <ConfirmDialog
      busy={busyComponentId === confirmDeleteComponent.id}
      confirmLabel="Sil"
      description={`“${componentDisplayName(confirmDeleteComponent)}” komponenti silinsin? Bu əməliyyatdan sonra komponent səhifədən çıxarılacaq.`}
      onClose={() => setConfirmDeleteComponent(null)}
      onConfirm={() => removeComponent(confirmDeleteComponent)}
      title="Komponenti sil"
    />}
  </div>;
}

function ComponentCard({
  component,
  index,
  isBusy,
  isFirst,
  isLast,
  minimumWidth,
  model,
  onEdit,
  onMove,
  onRemove,
  onResize,
}) {
  const desktopWidth = component.grid?.desktop?.width ?? 12;
  const gridProps = getComponentGridProps(component.grid);

  return <article
    {...gridProps}
    className={`${gridProps.className} overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 shadow-sm transition hover:border-indigo-200 hover:shadow-md`}
  >
    <div className="flex items-start justify-between gap-3 p-4">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-indigo-50 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-indigo-600">
            {componentTypeLabel(component.type)}
          </span>
          <span className="text-[11px] font-bold text-slate-400">
            #{index + 1}
          </span>
        </div>
        <h4 className="mt-3 truncate font-black text-slate-900">
          {componentDisplayName(component)}
        </h4>
        <p className={`mt-1 text-xs ${model ? "text-slate-500" : "font-bold text-rose-600"}`}>
          {model ? `Məlumat mənbəyi: ${model.name}` : "Bağlı məlumat cədvəli tapılmadı"}
        </p>
      </div>

      <div className="flex shrink-0 items-center rounded-xl border border-slate-200 bg-white p-1">
        <IconButton
          label="Komponenti redaktə et"
          disabled={isBusy}
          onClick={onEdit}
        >
          <Pencil className="size-3.5" />
        </IconButton>
        <IconButton
          label="Yuxarı daşı"
          disabled={isBusy || isFirst}
          onClick={() => onMove(-1)}
        >
          <ChevronUp className="size-3.5" />
        </IconButton>
        <IconButton
          label="Aşağı daşı"
          disabled={isBusy || isLast}
          onClick={() => onMove(1)}
        >
          <ChevronDown className="size-3.5" />
        </IconButton>
        <IconButton
          danger
          label="Komponenti sil"
          disabled={isBusy}
          onClick={onRemove}
        >
          <Trash2 className="size-3.5" />
        </IconButton>
      </div>
    </div>

    <div className="flex flex-col gap-3 border-t border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-[10px] font-black uppercase tracking-[.12em] text-slate-400">
          Masaüstü eni
        </p>
        <p className="mt-1 text-[11px] text-slate-400">
          Mobil görünüş avtomatik tam endir.
        </p>
      </div>
      <label className="flex items-center gap-2 self-start text-xs font-black text-slate-500 sm:self-auto">
        En
        <select
          aria-label="Masaüstü komponent eni"
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-black text-indigo-700 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100 disabled:opacity-50"
          disabled={isBusy}
          value={desktopWidth}
          onChange={(event) => onResize(Number(event.target.value))}
        >
          {Array.from({ length: 12 - minimumWidth + 1 }, (_, index) => {
            const width = minimumWidth + index;
            return (
              <option key={width} value={width}>
                {width}/12 · {Math.round((width / 12) * 100)}%
              </option>
            );
          })}
        </select>
      </label>
    </div>
  </article>;
}

function PageListItem({
  active,
  disabled,
  isFirst,
  isLast,
  item,
  onEdit,
  onMove,
  onRemove,
  onSelect,
}) {
  return <div className={`flex items-center gap-1 rounded-xl p-1 ${active ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50"}`}>
    <button className="min-w-0 flex-1 px-2 py-2 text-left text-sm font-bold" onClick={() => onSelect(item.id)}>
      {item.name}
      <span className="mt-1 block truncate text-xs font-normal text-slate-400">/{item.slug}</span>
    </button>
    <div className="flex shrink-0">
      <button aria-label="Səhifəni sazla" className="grid size-8 place-items-center rounded-lg hover:bg-white disabled:cursor-not-allowed disabled:opacity-30" disabled={disabled} title="Səhifəni sazla" type="button" onClick={() => onEdit(item)}><Pencil className="size-3.5" /></button>
      <button aria-label="Yuxarı daşı" className="grid size-8 place-items-center rounded-lg hover:bg-white disabled:cursor-not-allowed disabled:opacity-30" disabled={disabled || isFirst} title="Yuxarı daşı" type="button" onClick={() => onMove(item, -1)}><ChevronUp className="size-3.5" /></button>
      <button aria-label="Aşağı daşı" className="grid size-8 place-items-center rounded-lg hover:bg-white disabled:cursor-not-allowed disabled:opacity-30" disabled={disabled || isLast} title="Aşağı daşı" type="button" onClick={() => onMove(item, 1)}><ChevronDown className="size-3.5" /></button>
      <button aria-label="Səhifəni sil" className="grid size-8 place-items-center rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30" disabled={disabled || item.isHome || item.isSystem} title={item.isHome ? "Ana səhifə silinə bilməz" : "Səhifəni sil"} type="button" onClick={() => onRemove(item)}><Trash2 className="size-3.5" /></button>
    </div>
  </div>;
}

function IconButton({ children, danger = false, label, ...props }) {
  return <button
    aria-label={label}
    className={`grid size-8 place-items-center rounded-lg transition disabled:cursor-not-allowed disabled:opacity-30 ${
      danger
        ? "text-rose-600 hover:bg-rose-50"
        : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
    }`}
    title={label}
    type="button"
    {...props}
  >
    {children}
  </button>;
}

function Select({ label, options, onChange, ...props }) {
  return <label className="block text-sm font-bold text-slate-700">
    {label}
    <select className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal" onChange={(event) => onChange(event.target.value)} {...props}>
      {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
    </select>
  </label>;
}

function TextInput({ hint, label, onChange, ...props }) {
  return <label className="block text-sm font-bold text-slate-700">
    {label}
    {hint && <span className="mt-1 block text-xs font-normal leading-5 text-slate-400">{hint}</span>}
    <input
      className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
      onChange={(event) => onChange(event.target.value)}
      {...props}
    />
  </label>;
}

function componentTypeLabel(type) {
  return (
    {
      DETAIL: "Detallar",
      FORM: "Qeyd formu",
      STATISTIC: "Göstərici",
      TABLE: "Cədvəl",
    }[type] ?? type
  );
}

function defaultComponentName(type, model) {
  if (!model) return "";
  if (type === "FORM") return `Yeni ${model.name}`;
  if (type === "STATISTIC") return `${model.pluralName} sayı`;
  return type === "TABLE" ? model.pluralName : model.name;
}

function componentDisplayName(component) {
  return (
    component.config?.title ??
    component.config?.label ??
    componentTypeLabel(component.type)
  );
}

function nextComponentGrid(components, type) {
  const height = type === "STATISTIC" ? 2 : 4;
  const desktopWidth = type === "STATISTIC" ? 3 : 12;
  return {
    desktop: findFirstFreePlacement(
      components.map((item) => normalizeComponentGrid(item.grid).desktop),
      desktopWidth,
      height,
    ),
    tablet: findFirstFreePlacement(
      components.map((item) => normalizeComponentGrid(item.grid).tablet),
      type === "STATISTIC" ? 6 : 12,
      height,
    ),
    mobile: findFirstFreePlacement(
      components.map((item) => normalizeComponentGrid(item.grid).mobile),
      12,
      height,
    ),
  };
}

function componentLayoutPayload(components) {
  return components.map((component, order) => ({
    id: component.id,
    grid: normalizeComponentGrid(component.grid),
    order,
    version: component.version,
  }));
}

function resizeDesktopPlacement(components, componentId, requestedWidth) {
  const target = components.find((item) => item.id === componentId);
  if (!target) return components;
  const targetGrid = normalizeComponentGrid(target.grid);
  const width = Math.max(1, Math.min(12, requestedWidth));
  const resizedPlacement = {
    ...targetGrid.desktop,
    x: Math.min(targetGrid.desktop.x, 12 - width),
    width,
  };
  const occupied = [resizedPlacement];

  return components.map((item) => {
    if (item.id === componentId)
      return {
        ...item,
        grid: { ...targetGrid, desktop: resizedPlacement },
      };

    const grid = normalizeComponentGrid(item.grid);
    if (grid.desktop.hidden) return { ...item, grid };
    const placement = occupied.some((slot) =>
      rectanglesOverlap(slot, grid.desktop),
    )
      ? findFirstFreePlacement(
          occupied,
          grid.desktop.width,
          grid.desktop.height,
          grid.desktop.y,
        )
      : grid.desktop;
    occupied.push(placement);
    return { ...item, grid: { ...grid, desktop: placement } };
  });
}

function findFirstFreePlacement(
  occupied,
  requestedWidth,
  requestedHeight,
  startingRow = 0,
) {
  const width = Math.max(1, Math.min(12, Number(requestedWidth) || 12));
  const height = Math.max(1, Math.min(100, Number(requestedHeight) || 1));
  for (let y = Math.max(0, startingRow); y <= 999; y += 1)
    for (let x = 0; x <= 12 - width; x += 1) {
      const candidate = { x, y, width, height, hidden: false };
      if (
        !occupied.some(
          (placement) =>
            !placement.hidden && rectanglesOverlap(placement, candidate),
        )
      )
        return candidate;
    }
  return { x: 0, y: 999, width, height, hidden: false };
}

function rectanglesOverlap(left, right) {
  return (
    left.x < right.x + right.width &&
    left.x + left.width > right.x &&
    left.y < right.y + right.height &&
    left.y + left.height > right.y
  );
}

function componentErrorMessage(error) {
  const messages = {
    COMPONENT_GRID_OVERLAP:
      "Komponentlərin düzülüşü üst-üstə düşdü. Səhifəni yeniləyib yenidən cəhd edin.",
    COMPONENT_LAYOUT_SET_CHANGED:
      "Səhifədəki komponentlər başqa pəncərədə dəyişib. Siyahı yeniləndi, əməliyyatı təkrar edin.",
    COMPONENT_VERSION_CONFLICT:
      "Bu komponent başqa pəncərədə dəyişib. Son vəziyyət yükləndi, yenidən cəhd edin.",
  };
  return (
    messages[error?.code] ??
    error?.message ??
    "Dəyişiklik saxlanmadı. Yenidən cəhd edin."
  );
}

function pageErrorMessage(error) {
  const messages = {
    PAGE_REORDER_VERSION_CONFLICT:
      "Səhifə sırası başqa pəncərədə dəyişib. Son vəziyyət yükləndi, yenidən cəhd edin.",
    PAGE_REORDER_VERSION_SET_INVALID:
      "Səhifə sırası üçün versiya məlumatı natamamdır. Səhifəni yeniləyib yenidən cəhd edin.",
    PAGE_VERSION_CONFLICT:
      "Bu səhifə başqa pəncərədə dəyişib. Son vəziyyət yükləndi, dəyişiklikləri yenidən yoxlayın.",
    PROTECTED_PAGE: "Ana və sistem səhifələri silinə bilməz.",
  };
  const fieldErrors = Array.isArray(error?.errors)
    ? error.errors.filter(Boolean).join(" ")
    : "";
  if (messages[error?.code]) return messages[error.code];
  return (
    fieldErrors ||
    error?.message ||
    "Səhifə əməliyyatı tamamlanmadı. Yenidən cəhd edin."
  );
}
