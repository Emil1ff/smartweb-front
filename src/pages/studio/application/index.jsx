import { Database, FileText, LayoutGrid, Plus, Rocket, Settings, ShieldCheck, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { PageState } from "@/components/ui/PageState";
import { fetchApplication } from "@/store/slices/applicationsSlice";
import { bootstrapBuilder, createField, createModel, createPage, createPageComponent, createPanel, createRelation, fetchPageComponents, publishApplication } from "@/store/slices/builderSlice";
import { AccessSection, ApplicationSystemSection, DataSection, FilesSection, SettingsSection } from "./components/ResourceSections";
import { SchemaDesigner } from "./components/SchemaDesigner";
import { findRelationForPair, firstAvailableRelationPair, hasAvailableRelationPair } from "./schemaRelations";

const navigation = [["overview", "İcmal", LayoutGrid], ["schema", "Məlumat modeli", Database], ["pages", "Səhifələr", FileText], ["data", "Məlumatlar", Database], ["access", "İstifadəçilər", Users], ["permissions", "Rol və icazələr", ShieldCheck], ["files", "Fayllar", FileText], ["notifications", "Bildirişlər", FileText], ["audit", "Audit jurnalı", FileText], ["publish", "Yayımla", Rocket], ["settings", "Tənzimləmələr", Settings]];

export function ApplicationStudioPage() {
  const { applicationId, section = "overview" } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const language = useSelector((state) => state.ui.language);
  const applications = useSelector((state) => state.applications);
  const builder = useSelector((state) => state.builder);
  const [dialog, setDialog] = useState(null);
  useEffect(() => { dispatch(fetchApplication(applicationId)); dispatch(bootstrapBuilder(applicationId)); }, [applicationId, dispatch, language]);
  useEffect(() => {
    let timer;
    const refresh = (event) => {
      const payload = event.detail;
      if (payload?.applicationId !== applicationId && payload?.aggregateId !== applicationId) return;
      clearTimeout(timer);
      timer = setTimeout(() => dispatch(bootstrapBuilder(applicationId)), 250);
    };
    window.addEventListener("smartweb:domain-event", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("smartweb:domain-event", refresh);
    };
  }, [applicationId, dispatch]);
  if ((applications.status === "loading" || builder.status === "loading") && !applications.current) return <PageState type="loading" title="Studio hazırlanır" />;
  if (applications.status === "failed" || builder.status === "failed") return <PageState type="error" title="Studio açıla bilmədi" description={applications.error?.message ?? builder.error?.message} onAction={() => { dispatch(fetchApplication(applicationId)); dispatch(bootstrapBuilder(applicationId)); }} actionLabel="Yenidən yoxla" />;
  const application = applications.current;
  return <div className="-m-4 min-h-[calc(100vh-6rem)] bg-slate-100 lg:-m-7"><header className="border-b border-slate-200 bg-white px-6 py-5"><p className="text-xs font-black uppercase tracking-[.2em] text-indigo-600">SmartWeb Studio</p><div className="mt-1 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-black text-slate-950">{application?.name}</h1><p className="text-sm text-slate-500">/{application?.slug} · revision {builder.draft?.revision ?? application?.draftRevision ?? 1}</p></div><Button onClick={() => navigate(`/studio/applications/${applicationId}/publish`)}><Rocket className="size-4" /> Yayımla</Button></div></header><div className="grid lg:grid-cols-[240px_1fr]"><aside className="border-r border-slate-200 bg-white p-4"><nav className="space-y-1">{navigation.filter(([key]) => key !== "permissions" || application?.accessMode === "RBAC").map(([key, label, Icon]) => <button className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${section === key ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"}`} key={key} onClick={() => navigate(`/studio/applications/${applicationId}/${key}`)}><Icon className="size-4" />{label}</button>)}</nav></aside><main className="min-w-0 p-6 lg:p-8"><Content section={section} application={application} builder={builder} setDialog={setDialog} dispatch={dispatch} applicationId={applicationId} /></main></div>{dialog && <CreateDialog type={dialog} applicationId={applicationId} builder={builder} dispatch={dispatch} onClose={() => setDialog(null)} />}</div>;
}

function Content({ section, application, builder, setDialog, dispatch, applicationId }) {
  if (section === "overview") return <><Heading title="Sistemin icmalı" text="Dashboard-un backenddəki real vəziyyəti." /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[["Panel", builder.panels.length], ["Səhifə", builder.pages.length], ["Cədvəl", builder.models.length], ["Əlaqə", builder.relations.length]].map(([label, value]) => <Card key={label}><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-black">{value}</p></Card>)}</div><Card className="mt-5"><h2 className="font-bold">Sürətli başlanğıc</h2><div className="mt-4 flex flex-wrap gap-2">{application?.panelMode === "MULTIPLE" && <Button onClick={() => setDialog("panel")}><Plus className="size-4" /> Panel</Button>}<Button variant="secondary" onClick={() => setDialog("page")}>Səhifə yarat</Button><Button variant="secondary" onClick={() => setDialog("model")}>Cədvəl yarat</Button></div></Card></>;
  if (section === "schema") return <SchemaDesigner builder={builder} onCreateModel={() => setDialog("model")} onCreateField={() => setDialog("field")} onCreateRelation={() => setDialog("relation")} />;
  if (section === "pages") return <PagesSection applicationId={applicationId} builder={builder} setDialog={setDialog} dispatch={dispatch} />;
  if (section === "publish") return <PublishSection application={application} applicationId={applicationId} builder={builder} dispatch={dispatch} />;
  if (section === "data") return <DataSection applicationId={applicationId} models={builder.models} active={application?.status === "ACTIVE"} />;
  if (section === "access") return <AccessSection applicationId={applicationId} />;
  if (section === "permissions") return <AccessSection applicationId={applicationId} rbac />;
  if (section === "files") return <FilesSection applicationId={applicationId} />;
  if (section === "settings") return <SettingsSection application={application} />;
  if (section === "notifications" || section === "audit") return <ApplicationSystemSection applicationId={applicationId} type={section} />;
  return <><Heading title={navigation.find(([key]) => key === section)?.[1] ?? "Studio"} text="Bu modul backend API ilə əlaqələndirilir." /><PageState type="empty" title="İdarəetmə paneli hazırlanır" /></>;
}

function PublishSection({ application, applicationId, builder, dispatch }) {
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");

  async function publish() {
    setMessage("");
    const result = await dispatch(publishApplication({ applicationId }));
    if (result.type.endsWith("/rejected")) {
      const conflict = result.payload?.code === "DRAFT_REVISION_CONFLICT";
      setMessageType("error");
      setMessage(conflict
        ? "Draft başqa sorğu tərəfindən dəyişdirildi. Ən son revision yükləndi; dəyişiklikləri nəzərdən keçirib yenidən yayımlayın."
        : result.payload?.message ?? "Yayımlama tamamlanmadı.");
      return;
    }
    setMessageType("success");
    setMessage(`Versiya ${result.payload.version.version} uğurla canlıya yayımlandı.`);
    await Promise.all([
      dispatch(fetchApplication(applicationId)),
      dispatch(bootstrapBuilder(applicationId)),
    ]);
  }

  return <><Heading title="Yayımlama" text="Yayımlamadan dərhal əvvəl serverdəki ən son draft revision yoxlanılır." /><Card><p className="text-sm text-slate-500">Cari draft</p><p className="mt-1 text-3xl font-black">Revision {builder.draft?.revision ?? application?.draftRevision ?? 1}</p><p className="mt-2 text-sm text-slate-500">{builder.versions.length} versiya yayımlanıb</p>{message && <p className={`mt-4 rounded-xl p-3 text-sm font-semibold ${messageType === "error" ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"}`}>{message}</p>}<Button className="mt-5" disabled={builder.mutationStatus === "loading"} onClick={publish}><Rocket className="size-4" /> {builder.mutationStatus === "loading" ? "Yayımlanır..." : "Canlıya yayımla"}</Button></Card></>;
}

function PagesSection({ applicationId, builder, setDialog, dispatch }) {
  const [pageId, setPageId] = useState(builder.pages[0]?.id ?? "");
  const [adding, setAdding] = useState(false);
  const [component, setComponent] = useState({ type: "TABLE", modelId: builder.models[0]?.id ?? "" });
  useEffect(() => { if (pageId) dispatch(fetchPageComponents({ applicationId, pageId })); }, [applicationId, dispatch, pageId]);
  const page = builder.pages.find((item) => item.id === pageId);
  const components = builder.componentsByPage[pageId] ?? [];
  async function addComponent(event) { event.preventDefault(); const model = builder.models.find((item) => item.id === component.modelId); const fields = (model?.fields ?? []).filter((field) => !field.isSystem).map((field) => field.key); const binding = { modelId: component.modelId }; const config = {}; if (component.type === "TABLE") { binding.columns = fields; binding.filters = []; config.title = model?.pluralName; config.pageSize = 25; config.showSearch = true; } if (component.type === "FORM") { binding.fields = fields; binding.mode = "CREATE"; config.title = `Yeni ${model?.name}`; config.submitLabel = "Yadda saxla"; } if (component.type === "DETAIL") { binding.fields = fields; binding.recordParam = "id"; config.title = model?.name; } if (component.type === "STATISTIC") { binding.aggregation = "COUNT"; config.label = `${model?.pluralName} sayı`; } const result = await dispatch(createPageComponent({ applicationId, pageId, input: { type: component.type, componentVersion: 1, grid: { desktop: { x: 0, y: components.length * 4, width: component.type === "STATISTIC" ? 3 : 12, height: component.type === "STATISTIC" ? 2 : 4 } }, config, binding } })); if (!result.type.endsWith("/rejected")) setAdding(false); }
  return <><Heading title="Səhifə dizayneri" text="Səhifələri seçin və real məlumat komponentləri yerləşdirin." actions={<Button onClick={() => setDialog("page")}><Plus className="size-4" /> Səhifə</Button>} /><div className="grid gap-5 xl:grid-cols-[280px_1fr]"><Card><h2 className="font-bold">Səhifələr</h2><div className="mt-3 space-y-1">{builder.pages.map((item) => <button className={`w-full rounded-xl px-3 py-2 text-left text-sm font-semibold ${pageId === item.id ? "bg-indigo-50 text-indigo-700" : "hover:bg-slate-50"}`} key={item.id} onClick={() => setPageId(item.id)}>{item.name}<span className="block text-xs font-normal text-slate-400">{item.type}</span></button>)}</div></Card><div><div className="mb-3 flex items-center justify-between"><div><h2 className="font-bold text-slate-900">{page?.name ?? "Səhifə seçin"}</h2><p className="text-xs text-slate-400">12 sütunlu responsive canvas</p></div><Button disabled={!pageId || !builder.models.length} onClick={() => setAdding(true)} variant="secondary"><Plus className="size-4" /> Komponent</Button></div><div className="min-h-80 rounded-2xl border-2 border-dashed border-slate-200 bg-white p-4"><div className="grid grid-cols-12 gap-3">{components.map((item) => <div className="col-span-12 rounded-xl border border-slate-200 bg-slate-50 p-4 md:col-span-6" key={item.id}><div className="flex justify-between"><b>{item.config?.title ?? item.config?.label ?? item.type}</b><span className="text-xs font-bold text-indigo-600">{item.type}</span></div><p className="mt-2 text-xs text-slate-400">Model: {builder.models.find((m) => m.id === item.binding?.modelId)?.name ?? "—"}</p></div>)}</div>{!components.length && <p className="py-28 text-center text-sm text-slate-400">Canvas boşdur. Komponent əlavə edin.</p>}</div></div></div>{adding && <Modal title="Səhifəyə komponent əlavə et" onClose={() => setAdding(false)}><form className="space-y-4 p-6" onSubmit={addComponent}><Select label="Komponent" value={component.type} options={builder.registry.map((item) => [item.type, item.label])} onChange={(value) => setComponent((current) => ({ ...current, type: value }))} /><Select label="Məlumat cədvəli" value={component.modelId} options={builder.models.map((item) => [item.id, item.name])} onChange={(value) => setComponent((current) => ({ ...current, modelId: value }))} /><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setAdding(false)}>Ləğv et</Button><Button type="submit">Əlavə et</Button></div></form></Modal>}</>;
}

function CreateDialog({ type, applicationId, builder, dispatch, onClose }) {
  const [form, setForm] = useState(() => initialForm(type, builder));
  const [formError, setFormError] = useState("");
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  async function save(event) {
    event.preventDefault();
    let action;
    if (type === "model") {
      const { key, name, pluralName, ownershipMode, fields } = form;
      action = createModel({ applicationId, input: { key, name, pluralName, ownershipMode, fields } });
    }
    if (type === "panel") {
      const { key, name, slug: panelSlug, layoutType } = form;
      action = createPanel({ applicationId, input: { key, name, slug: panelSlug, layoutType } });
    }
    if (type === "page") action = createPage({ applicationId, input: form });
    if (type === "field") {
      const { modelId, ...input } = form;
      action = createField({ applicationId, modelId, input });
    }
    if (type === "relation") {
      const existing = findRelationForPair(builder.relations, form.sourceModelId, form.targetModelId);
      if (form.sourceModelId === form.targetModelId) return setFormError("Mənbə və hədəf cədvəl fərqli olmalıdır.");
      if (existing) return setFormError(`Bu iki cədvəl artıq “${existing.name}” əlaqəsi ilə bağlıdır.`);
      const { sourceModelId, targetModelId, name, sourceKey, targetKey, type: relationType, onDelete, required, confirmCascade } = form;
      action = createRelation({ applicationId, input: { sourceModelId, targetModelId, name, sourceKey, targetKey, type: relationType, onDelete, required, confirmCascade } });
    }
    const result = await dispatch(action);
    if (!result.type.endsWith("/rejected")) onClose();
    else setFormError(result.payload?.message ?? "Əməliyyat tamamlanmadı.");
  }
  function changeName(value) {
    const normalized = slug(value);
    if (type === "field") return setForm((current) => ({ ...current, label: value, key: normalized }));
    if (type === "model") return setForm((current) => ({ ...current, name: value, key: normalized, pluralName: `${value} siyahısı` }));
    if (type === "relation") return setForm((current) => ({ ...current, name: value }));
    return setForm((current) => ({ ...current, name: value, key: normalized, slug: normalized }));
  }
  const changeRelationModel = (key, value) => {
    setFormError("");
    setForm((current) => {
      const next = { ...current, [key]: value };
      const otherKey = key === "sourceModelId" ? "targetModelId" : "sourceModelId";
      if (next[otherKey] === value || findRelationForPair(builder.relations, next.sourceModelId, next.targetModelId)) {
        const candidate = builder.models.find((model) => model.id !== value && !findRelationForPair(builder.relations, value, model.id));
        next[otherKey] = candidate?.id ?? "";
      }
      const source = builder.models.find((model) => model.id === next.sourceModelId);
      const target = builder.models.find((model) => model.id === next.targetModelId);
      if (source && target) {
        next.name = next.name || `${source.name} — ${target.name}`;
        next.sourceKey = `${target.key}_list`;
        next.targetKey = `${source.key}_id`;
      }
      return next;
    });
  };
  return <Modal title={{ model: "Yeni cədvəl", panel: "Yeni panel", page: "Yeni səhifə", field: "Yeni sütun", relation: "Yeni əlaqə" }[type]} onClose={onClose}><form className="space-y-4 p-6" onSubmit={save}>{type === "page" && <Select label="Panel" value={form.panelId} options={builder.panels.map((item) => [item.id, item.name])} onChange={(v) => set("panelId", v)} />}{type === "field" && <Select label="Cədvəl" value={form.modelId} options={builder.models.map((item) => [item.id, item.name])} onChange={(v) => set("modelId", v)} />}{type === "relation" && <><div className="rounded-xl bg-indigo-50 p-3 text-xs leading-5 text-indigo-700">Ox mənbədən hədəfə yönələcək. Bu cədvəl cütü arasında sonradan ikinci əlaqə yaradıla bilməz.</div><Select label="Mənbə cədvəl" value={form.sourceModelId} options={builder.models.map((item) => [item.id, item.name])} onChange={(v) => changeRelationModel("sourceModelId", v)} /><Select label="Hədəf cədvəl" value={form.targetModelId} options={builder.models.filter((item) => item.id !== form.sourceModelId && !findRelationForPair(builder.relations, form.sourceModelId, item.id)).map((item) => [item.id, item.name])} onChange={(v) => changeRelationModel("targetModelId", v)} /></>}<Input label="Ad" value={form.name ?? form.label ?? ""} onChange={changeName} />{type === "model" && <Select label="Sahiblik" value={form.ownershipMode} options={[["SHARED", "Ortaq"], ["OWNER", "Yaradana məxsus"], ["ASSIGNED", "Təyin edilən"]]} onChange={(v) => set("ownershipMode", v)} />}{type === "page" && <Select label="Tip" value={form.type} options={[["CUSTOM", "Boş"], ["DASHBOARD", "Dashboard"], ["DATA_TABLE", "Cədvəl"], ["FORM", "Form"]]} onChange={(v) => set("type", v)} />}{type === "field" && <Select label="Tip" value={form.type} options={["TEXT", "LONG_TEXT", "INTEGER", "DECIMAL", "BOOLEAN", "DATE", "DATETIME", "EMAIL", "PHONE", "URL", "SELECT", "IMAGE", "FILE"].map((v) => [v, v])} onChange={(v) => set("type", v)} />}{type === "relation" && <><div className="grid gap-4 sm:grid-cols-2"><Input label="Mənbə açarı" value={form.sourceKey} onChange={(v) => set("sourceKey", slug(v))} /><Input label="Hədəf açarı" value={form.targetKey} onChange={(v) => set("targetKey", slug(v))} /></div><Select label="Əlaqə tipi" value={form.type} options={[["ONE_TO_ONE", "Bir-bir (1:1)"], ["ONE_TO_MANY", "Bir-çox (1:N)"], ["MANY_TO_MANY", "Çox-çox (N:N)"]]} onChange={(v) => set("type", v)} /><Select label="Əlaqəli qeyd silinəndə" value={form.onDelete} options={[["RESTRICT", "Silməni blokla"], ["SET_NULL", "Əlaqəni boşalt"], ["CASCADE", "Əlaqəli qeydləri də sil"]]} onChange={(v) => set("onDelete", v)} /><label className="flex items-center gap-3 text-sm font-semibold text-slate-700"><input className="size-4 accent-indigo-600" checked={form.required} onChange={(e) => set("required", e.target.checked)} type="checkbox" />Əlaqə məcburi olsun</label>{form.onDelete === "CASCADE" && <label className="flex items-start gap-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-800"><input className="mt-0.5 size-4 accent-amber-600" checked={form.confirmCascade} onChange={(e) => set("confirmCascade", e.target.checked)} required type="checkbox" />CASCADE zamanı əlaqəli qeydlərin də silinəcəyini təsdiqləyirəm.</label>}</>}{formError && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700">{formError}</p>}<div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Ləğv et</Button><Button disabled={type === "relation" && (!form.targetModelId || !hasAvailableRelationPair(builder.models, builder.relations))} type="submit">Yarat</Button></div></form></Modal>;
}

function initialForm(type, builder) { if (type === "model") return { key: "", name: "", pluralName: "", ownershipMode: "SHARED", fields: [] }; if (type === "panel") return { key: "", name: "", layoutType: "SIDEBAR" }; if (type === "page") return { panelId: builder.panels[0]?.id ?? "", name: "", key: "", slug: "", type: "CUSTOM", isHome: false }; if (type === "field") return { modelId: builder.models[0]?.id ?? "", key: "", label: "", type: "TEXT", required: false, unique: false, searchable: true, sortable: true }; const [sourceModelId, targetModelId] = firstAvailableRelationPair(builder.models, builder.relations); const source = builder.models.find((model) => model.id === sourceModelId); const target = builder.models.find((model) => model.id === targetModelId); return { sourceModelId, targetModelId, name: source && target ? `${source.name} — ${target.name}` : "", sourceKey: target ? `${target.key}_list` : "", targetKey: source ? `${source.key}_id` : "", type: "ONE_TO_MANY", onDelete: "RESTRICT", required: false, confirmCascade: false }; }
function slug(value) { return value.toLocaleLowerCase("az-AZ").replace(/[əƏ]/g, "e").replace(/[ıİ]/g, "i").replace(/[öÖ]/g, "o").replace(/[üÜ]/g, "u").replace(/[şŞ]/g, "s").replace(/[çÇ]/g, "c").replace(/[ğĞ]/g, "g").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, ""); }
function Card({ children, className = "" }) { return <section className={`dashboard-card p-5 ${className}`}>{children}</section>; }
function Heading({ title, text, actions }) { return <header className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-black text-slate-950">{title}</h1><p className="mt-1 text-sm text-slate-500">{text}</p></div><div className="flex gap-2">{actions}</div></header>; }
function Input({ label, onChange, ...props }) { return <label className="block text-sm font-semibold text-slate-700">{label}<input required className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal" onChange={(e) => onChange(e.target.value)} {...props} /></label>; }
function Select({ label, options, onChange, ...props }) { return <label className="block text-sm font-semibold text-slate-700">{label}<select className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal" onChange={(e) => onChange(e.target.value)} {...props}>{options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>; }
export default ApplicationStudioPage;
