import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { bootstrapBuilder, createField, createModel, createPage, createPageFromTemplate, createPanel, createRelation } from "@/store/slices/builderSlice";
import { findRelationForPair } from "../schemaRelations";

const EMPTY_MODEL_IDS = [];

export function CreateResourceDialog({ dialog, applicationId, builder, dispatch, onClose, workspaceId }) {
  const { type, modelId, panelId: preferredPanelId, blockedModelIds = EMPTY_MODEL_IDS } = typeof dialog === "string" ? { type: dialog } : dialog;
  const sourceModel = builder.models.find((model) => model.id === modelId);
  const [form, setForm] = useState(() => initialForm(type, builder, sourceModel, preferredPanelId, blockedModelIds));
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const selectedTemplate = builder.templates.find((item) => item.key === form.templateKey);
  const missingRequiredModel = type === "page" && selectedTemplate?.requiresModel && !form.modelId;
  const missingPanel = type === "page" && !form.panelId;
  const availableTargets = useMemo(() => {
    const blocked = new Set(blockedModelIds);
    return builder.models.filter(
      (model) =>
        model.id !== sourceModel?.id &&
        !blocked.has(model.id) &&
        !findRelationForPair(builder.relations, sourceModel?.id, model.id),
    );
  }, [blockedModelIds, builder.models, builder.relations, sourceModel?.id]);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  function changeName(value) {
    if (type === "field") return setForm((current) => ({ ...current, label: value, key: keyFrom(value) }));
    if (type === "model") return setForm((current) => ({ ...current, name: value, key: keyFrom(value), pluralName: `${value} siyahısı` }));
    return setForm((current) => ({ ...current, name: value, key: keyFrom(value), slug: slugFrom(value) }));
  }

  async function submit(event) {
    event.preventDefault();
    if (missingRequiredModel) {
      setError("Bu səhifə şablonu üçün əvvəlcə məlumat modelində cədvəl yaradın.");
      return;
    }
    if (missingPanel) {
      setError("Səhifənin yaradılacağı panel seçilməlidir.");
      return;
    }
    if (
      type === "relation" &&
      (!sourceModel || !availableTargets.some((model) => model.id === form.targetModelId))
    ) {
      setError("Əlaqə üçün dəyişdirilə bilən hədəf cədvəl seçilməlidir.");
      return;
    }
    setSaving(true);
    setError("");
    let action;
    if (type === "model") action = createModel({ applicationId, input: form });
    if (type === "panel") action = createPanel({ applicationId, input: form });
    if (type === "page") {
      const template = selectedTemplate;
      if (form.templateKey !== "blank") action = createPageFromTemplate({ applicationId, input: { templateKey: form.templateKey, panelId: form.panelId, modelId: template?.requiresModel ? form.modelId : undefined, name: form.name, slug: form.slug, isHome: false } });
      else action = createPage({ applicationId, input: { panelId: form.panelId, name: form.name, key: form.key, slug: form.slug, type: form.type, isHome: form.isHome } });
    }
    if (type === "field") action = createField({ applicationId, modelId: sourceModel.id, input: form });
    if (type === "relation") {
      const target = builder.models.find((model) => model.id === form.targetModelId);
      action = createRelation({ applicationId, input: {
        sourceModelId: sourceModel.id,
        targetModelId: target.id,
        name: `${sourceModel.name} — ${target.name}`,
        sourceKey: `${target.key}_list`,
        targetKey: `${sourceModel.key}_id`,
        type: form.type,
        onDelete: form.onDelete,
        required: form.required,
        confirmCascade: form.onDelete === "CASCADE" ? form.confirmCascade : false,
      } });
    }
    const result = await dispatch(action);
    if (result.type.endsWith("/rejected")) {
      setSaving(false);
      setError(result.payload?.message ?? "Əməliyyat tamamlanmadı.");
    } else {
      if (type === "panel") await dispatch(bootstrapBuilder(applicationId));
      setSaving(false);
      onClose();
    }
  }

  const titles = { model: "Yeni cədvəl", panel: "Yeni panel", page: "Yeni səhifə", field: `${sourceModel?.name ?? "Cədvəl"}: sütun əlavə et`, relation: `${sourceModel?.name ?? "Cədvəl"}: əlaqələndir` };
  return <Modal title={titles[type]} onClose={onClose}><form className="space-y-4 p-6" onSubmit={submit}>
    {type === "relation" ? <RelationFields availableTargets={availableTargets} form={form} set={set} source={sourceModel} /> : <><Input label="Ad" value={form.name ?? form.label ?? ""} onChange={changeName} />{type === "model" && <Select label="Sahiblik" value={form.ownershipMode} options={[["SHARED", "Ortaq"], ["OWNER", "Yaradana məxsus"], ["ASSIGNED", "Təyin edilən"]]} onChange={(value) => set("ownershipMode", value)} />}{type === "panel" && <PanelFields form={form} set={set} />}{type === "page" && <PageTemplateFields builder={builder} form={form} set={set} />}{type === "field" && <><Select label="Məlumat tipi" value={form.type} options={["TEXT", "LONG_TEXT", "INTEGER", "DECIMAL", "BOOLEAN", "DATE", "DATETIME", "EMAIL", "PHONE", "URL", "SELECT", "IMAGE", "FILE"].map((value) => [value, value])} onChange={(value) => set("type", value)} /><div className="grid gap-3 sm:grid-cols-2"><Check label="Məcburi" checked={form.required} onChange={(value) => set("required", value)} /><Check label="Unikal" checked={form.unique} onChange={(value) => set("unique", value)} /><Check label="Axtarışda" checked={form.searchable} onChange={(value) => set("searchable", value)} /><Check label="Sıralana bilən" checked={form.sortable} onChange={(value) => set("sortable", value)} /></div></>}</>}
    {error && (
      <p className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">
        {error}
        {type === "panel" && workspaceId && /plan|limit/i.test(error) && (
          <Link className="ml-2 underline" to="/studio/plans">
            Planlara bax
          </Link>
        )}
      </p>
    )}
    <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Ləğv et</Button><Button disabled={saving || missingRequiredModel || missingPanel || (type === "relation" && !availableTargets.length)} type="submit">{saving ? "Yaradılır..." : "Yarat"}</Button></div>
  </form></Modal>;
}

function PanelFields({ form, set }) {
  return <>
    <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm leading-6 text-indigo-800">
      Yeni panel ayrıca tətbiq yaratmır. Mövcud məlumat modeli, auth, istifadəçilər, domen və yayım versiyası ilə əlaqəli qalır. Panel üçün giriş rolu avtomatik yaradılır.
    </div>
    <Select label="Menyu quruluşu" value={form.layoutType} options={[["SIDEBAR", "Yan menyu"], ["TOPBAR", "Üst menyu"], ["HYBRID", "Qarışıq menyu"]]} onChange={(value) => set("layoutType", value)} />
  </>;
}

function RelationFields({ source, availableTargets, form, set }) {
  const target = availableTargets.find((model) => model.id === form.targetModelId);
  return <><div className="rounded-xl bg-indigo-50 p-4 text-sm leading-6 text-indigo-800"><b>{source?.name}</b> cədvəlini hansı cədvəllə əlaqələndirmək istədiyinizi seçin. Açarlar sistem tərəfindən avtomatik yaradılacaq.</div><Select label="Əlaqələndiriləcək cədvəl" value={form.targetModelId} options={availableTargets.map((model) => [model.id, model.name])} onChange={(value) => set("targetModelId", value)} />{target && <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600"><p className="font-black text-slate-900">Yaranacaq əlaqə</p><p className="mt-2"><code>{source.key}_id</code> xarici açarı ilə <b>{target.name}</b> qeydləri <b>{source.name}</b> qeydinə bağlanacaq.</p></div>}<Select label="Əlaqə tipi" value={form.type} options={[["ONE_TO_ONE", "Bir-bir (1:1)"], ["ONE_TO_MANY", "Bir-çox (1:N)"], ["MANY_TO_MANY", "Çox-çox (N:N)"]]} onChange={(value) => set("type", value)} /><Select label="Əlaqəli qeyd silinəndə" value={form.onDelete} options={[["RESTRICT", "Silməni blokla"], ["SET_NULL", "Əlaqəni boşalt"], ["CASCADE", "Əlaqəli qeydləri də sil"]]} onChange={(value) => set("onDelete", value)} /><Check label="Əlaqə məcburi olsun" checked={form.required} onChange={(value) => set("required", value)} />{form.onDelete === "CASCADE" && <Check label="CASCADE silinməsini təsdiqləyirəm" checked={form.confirmCascade} onChange={(value) => set("confirmCascade", value)} />}</>;
}

function initialForm(type, builder, model, preferredPanelId, blockedModelIds = EMPTY_MODEL_IDS) {
  if (type === "model") return { key: "", name: "", pluralName: "", ownershipMode: "SHARED", fields: [] };
  if (type === "panel") return { key: "", name: "", slug: "", layoutType: "SIDEBAR" };
  if (type === "page") {
    const panelId = builder.panels.some((panel) => panel.id === preferredPanelId)
      ? preferredPanelId
      : builder.panels.find((panel) => panel.isDefault)?.id ?? builder.panels[0]?.id ?? "";
    return { panelId, name: "", key: "", slug: "", type: "CUSTOM", isHome: false, templateKey: "blank", modelId: builder.models[0]?.id ?? "" };
  }
  if (type === "field") return { key: "", label: "", type: "TEXT", required: false, unique: false, searchable: false, sortable: false };
  const blocked = new Set(blockedModelIds);
  const targets = builder.models.filter((item) => item.id !== model?.id && !blocked.has(item.id) && !findRelationForPair(builder.relations, model?.id, item.id));
  return { targetModelId: targets[0]?.id ?? "", type: "ONE_TO_MANY", onDelete: "RESTRICT", required: false, confirmCascade: false };
}

function keyFrom(value) { return normalize(value).replace(/-/g, "_"); }
function slugFrom(value) { return normalize(value); }
function normalize(value) { return value.toLocaleLowerCase("az-AZ").replace(/[əƏ]/g, "e").replace(/[ıİ]/g, "i").replace(/[öÖ]/g, "o").replace(/[üÜ]/g, "u").replace(/[şŞ]/g, "s").replace(/[çÇ]/g, "c").replace(/[ğĞ]/g, "g").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
function PageTemplateFields({ builder, form, set }) {
  const template = builder.templates.find((item) => item.key === form.templateKey);
  const panel = builder.panels.find((item) => item.id === form.panelId);
  return <>
    {builder.panels.length > 1
      ? <Select label="Səhifənin paneli" value={form.panelId} options={builder.panels.map((item) => [item.id, item.name])} onChange={(value) => set("panelId", value)} />
      : <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-800"><span className="text-xs font-black uppercase tracking-wider text-indigo-500">Panel</span><p className="mt-1 font-black">{panel?.name ?? "Panel tapılmadı"}</p></div>}
    <Select label="Səhifə şablonu" value={form.templateKey} options={builder.templates.map((item) => [item.key, templateLabel(item.key, item.name)])} onChange={(value) => set("templateKey", value)} />
    {template?.description && <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">{template.description}</p>}
    {template?.requiresModel && (builder.models.length
      ? <Select label="Bağlanacaq cədvəl" value={form.modelId} options={builder.models.map((model) => [model.id, model.name])} onChange={(value) => set("modelId", value)} />
      : <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-800">Bu şablondan istifadə etmək üçün əvvəlcə Məlumat modeli bölməsində cədvəl yaradın.</p>)}
    {form.templateKey === "blank" && <Select label="Səhifə tipi" value={form.type} options={[["CUSTOM", "Boş səhifə"], ["DASHBOARD", "Dashboard"], ["DATA_TABLE", "Cədvəl"], ["FORM", "Form"]]} onChange={(value) => set("type", value)} />}
  </>;
}
function templateLabel(key, fallback) { return ({ blank: "Boş səhifə", "data-table": "Məlumat cədvəli", "crud-management": "CRUD idarəetməsi", "analytics-overview": "Analitika icmalı" })[key] ?? fallback; }
function Input({ label, onChange, ...props }) { return <label className="block text-sm font-bold text-slate-700">{label}<input required className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" onChange={(event) => onChange(event.target.value)} {...props} /></label>; }
function Select({ label, options, onChange, ...props }) { return <label className="block text-sm font-bold text-slate-700">{label}<select className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal" onChange={(event) => onChange(event.target.value)} {...props}>{options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>; }
function Check({ label, checked, onChange }) { return <label className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-bold text-slate-700"><input className="size-4 accent-indigo-600" checked={checked} onChange={(event) => onChange(event.target.checked)} type="checkbox" />{label}</label>; }
