import { AlertTriangle, Code2, Database, GitBranch, KeyRound, List, Pencil, Plus, Table2, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import { applicationLifecycle } from "@/features/applicationLifecycle/applicationLifecyclePolicy";
import {
  blockingSchemaChangePlans,
  frozenSchemaChangeBuilderModelIds,
  schemaChangeFreezesBuilderModel,
  schemaChangeIsUnresolved,
  schemaChangePlanModelId,
  resolveSchemaChangePlanResources,
} from "@/features/schemaChanges/schemaChangeWorkflow";
import { useSchemaChangePlans } from "@/hooks/useSchemaChangePlans";
import { FieldSettingsDialog } from "./FieldSettingsDialog";
import { SchemaChangeDialog } from "./SchemaChangeDialog";

const NODE_WIDTH = 272;
const NODE_HEIGHT = 312;
const COLUMN_GAP = 112;
const ROW_GAP = 70;
const PADDING = 36;

const relationStyles = {
  ONE_TO_ONE: { color: "#4f46e5", label: "Bir-bir", cardinality: "1 : 1" },
  ONE_TO_MANY: { color: "#0891b2", label: "Bir-çox", cardinality: "1 : N" },
  MANY_TO_MANY: { color: "#d97706", label: "Çox-çox", cardinality: "N : N" },
};

export function SchemaDesigner({ application, applicationId, builder, onCreateModel, onCreateField, onCreateRelation, onDelete, onExportSql, onRefresh }) {
  const { t } = useTranslation();
  const [view, setView] = useState("diagram");
  const [editing, setEditing] = useState(null);
  const [planContext, setPlanContext] = useState(null);
  const schemaChanges = useSchemaChangePlans(applicationId);
  const publishBlockers = blockingSchemaChangePlans(schemaChanges.plans);
  const unresolvedPlans = schemaChanges.plans.filter(schemaChangeIsUnresolved);
  const schemaPlansChecking = ["idle", "loading"].includes(schemaChanges.status);
  const frozenModelIds = useMemo(
    () => frozenSchemaChangeBuilderModelIds(
      schemaChanges.plans,
      builder.models,
      schemaChanges.status,
    ),
    [builder.models, schemaChanges.plans, schemaChanges.status],
  );
  const frozenPlanByModel = useMemo(
    () => new Map(
      schemaChanges.plans
        .filter(schemaChangeFreezesBuilderModel)
        .map((plan) => [schemaChangePlanModelId(plan), plan])
        .filter(([modelId]) => Boolean(modelId)),
    ),
    [schemaChanges.plans],
  );

  useEffect(() => {
    if (!editing || !frozenModelIds.has(editing.model.id)) return undefined;
    const timer = window.setTimeout(() => setEditing(null), 0);
    return () => window.clearTimeout(timer);
  }, [editing, frozenModelIds]);

  const freezeHint = (model) => {
    const plan = frozenPlanByModel.get(model.id);
    if (!plan) {
      if (schemaChanges.status === "error")
        return t("schemaChange.publish.unknownDescription");
      if (schemaPlansChecking) return t("schemaChange.publish.checking");
      return "";
    }
    return plan
      ? t("schemaChange.freeze.modelHint", {
          model: model.name,
          status: t(`schemaChange.status.${String(plan.status).toLowerCase()}`),
        })
      : "";
  };

  function requirePlan(context) {
    const existingPlan = context.initialPlan ?? schemaChanges.plans.find(
      (plan) =>
        schemaChangePlanModelId(plan) === context.model.id &&
        schemaChangeIsUnresolved(plan),
    );
    setEditing(null);
    if (existingPlan) {
      const resources = resolveSchemaChangePlanResources(existingPlan, builder.models, context);
      if (resources) {
        setPlanContext({
          existingPlanRedirected: !context.initialPlan,
          field: resources.field,
          initialPlan: existingPlan,
          model: resources.model,
          target: existingPlan.targetConstraints ?? existingPlan.target,
        });
        return;
      }
    }
    setPlanContext({ ...context, initialPlan: null });
  }

  function openPlan(plan) {
    const resources = resolveSchemaChangePlanResources(plan, builder.models);
    if (!resources) return;
    setPlanContext({
      field: resources.field,
      initialPlan: plan,
      model: resources.model,
      target: plan.targetConstraints ?? plan.target,
    });
  }

  async function refreshSchema(plan) {
    await Promise.all([
      schemaChanges.refresh({ silent: true }),
      onRefresh?.(),
    ]);
    return plan;
  }

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-black uppercase tracking-[.18em] text-indigo-600">Schema designer</p>
          <h1 className="mt-1 text-2xl font-black text-slate-950">Məlumat modeli</h1>
          <p className="mt-1 text-sm text-slate-500">
            Cədvəlləri və onların açar əsaslı əlaqələrini vahid sxemdə idarə edin.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={!builder.models.length} variant="secondary" onClick={() => onExportSql()}>
            <Code2 className="size-4" /> SQL ixracı
          </Button>
          <Button onClick={onCreateModel}><Plus className="size-4" /> Cədvəl</Button>
        </div>
      </header>

      {(unresolvedPlans.length > 0 || schemaChanges.status !== "ready") && (
        <section
          className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950"
          role="status"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-black">
                {schemaChanges.error
                  ? t("schemaChange.publish.unknownTitle")
                  : schemaPlansChecking
                    ? t("schemaChange.publish.checkingTitle")
                  : publishBlockers.length > 0
                    ? t("schemaChange.publish.blockedTitle")
                    : t("schemaChange.publish.readyTitle")}
              </h2>
              <p className="mt-1 text-xs leading-5 text-amber-800">
                {schemaChanges.error
                  ? t("schemaChange.publish.unknownDescription")
                  : schemaPlansChecking
                    ? t("schemaChange.publish.checking")
                  : publishBlockers.length > 0
                    ? t("schemaChange.publish.blockedDescription", { count: publishBlockers.length })
                    : t("schemaChange.publish.readyDescription", { count: unresolvedPlans.length })}
              </p>
              {frozenModelIds.size > 0 && (
                <div className="mt-3 rounded-xl border border-amber-300 bg-white/70 p-3">
                  <p className="text-xs font-black">
                    {t("schemaChange.freeze.title")}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-amber-800">
                    {t("schemaChange.freeze.description", {
                      count: frozenModelIds.size,
                    })}
                  </p>
                </div>
              )}
              {unresolvedPlans.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {unresolvedPlans.map((plan) => (
                    <button
                      className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-black text-amber-900 hover:bg-amber-100"
                      key={plan.id}
                      onClick={() => openPlan(plan)}
                      type="button"
                    >
                      {plan.field?.label ?? plan.fieldLabel ?? t("schemaChange.publish.planFallback")} · {t(`schemaChange.status.${String(plan.status).toLowerCase()}`)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {!builder.models.length ? (
        <PageState type="empty" title="Hələ cədvəl yoxdur" onAction={onCreateModel} actionLabel="Cədvəl yarat" />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
              <button className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold ${view === "diagram" ? "bg-slate-950 text-white" : "text-slate-500"}`} onClick={() => setView("diagram")} type="button">
                <GitBranch className="size-4" /> Diaqram
              </button>
              <button className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold ${view === "tables" ? "bg-slate-950 text-white" : "text-slate-500"}`} onClick={() => setView("tables")} type="button">
                <List className="size-4" /> Cədvəllər
              </button>
            </div>
            <p className="text-xs font-semibold text-slate-500">
              Hər iki cədvəl arasında yalnız bir aktiv əlaqə yaradıla bilər.
            </p>
          </div>
          {view === "diagram" ? <SchemaDiagram editFieldAria={(field) => t("schemaChange.field.editAria", { field: field.label })} freezeBadge={t("schemaChange.freeze.badge")} freezeHint={freezeHint} frozenModelIds={frozenModelIds} models={builder.models} relations={builder.relations} onCreateField={onCreateField} onCreateRelation={onCreateRelation} onDelete={onDelete} onEditField={(model, field) => setEditing({ model, field })} onExportSql={onExportSql} /> : <TableList editFieldAria={(field) => t("schemaChange.field.editAria", { field: field.label })} freezeBadge={t("schemaChange.freeze.badge")} freezeHint={freezeHint} frozenModelIds={frozenModelIds} models={builder.models} relations={builder.relations} onCreateField={onCreateField} onCreateRelation={onCreateRelation} onDelete={onDelete} onEditField={(model, field) => setEditing({ model, field })} />}
        </>
      )}
      {editing && (
        <FieldSettingsDialog
          applicationId={applicationId}
          field={editing.field}
          model={editing.model}
          onClose={() => setEditing(null)}
          onPlanRequired={requirePlan}
          onSaved={refreshSchema}
        />
      )}
      {planContext && (
        <SchemaChangeDialog
          applicationId={applicationId}
          draftRevision={builder.draft?.revision}
          existingPlanRedirected={planContext.existingPlanRedirected}
          field={planContext.field}
          initialPlan={planContext.initialPlan}
          model={planContext.model}
          onChanged={refreshSchema}
          onClose={() => {
            setPlanContext(null);
            schemaChanges.refresh({ silent: true });
          }}
          target={planContext.target}
          publishedVersion={applicationLifecycle(application).publishedVersion}
        />
      )}
    </>
  );
}

function SchemaDiagram({ editFieldAria, freezeBadge, freezeHint, frozenModelIds, models, relations, onCreateField, onCreateRelation, onDelete, onEditField, onExportSql }) {
  const [selectedId, setSelectedId] = useState(relations[0]?.id ?? null);
  const layout = useMemo(() => createLayout(models), [models]);
  const activeId = relations.some((relation) => relation.id === selectedId) ? selectedId : relations[0]?.id ?? null;
  const selected = relations.find((relation) => relation.id === activeId) ?? null;

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Cədvəl əlaqələri diaqramı">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><Database className="size-4" /></span>
          <div><h2 className="text-sm font-black text-slate-900">Database diaqramı</h2><p className="text-xs text-slate-400">Ox mənbədən hədəfə yönəlir</p></div>
        </div>
        <div className="flex flex-wrap gap-3 text-xs font-semibold text-slate-500">
          {Object.entries(relationStyles).map(([type, style]) => <span className="flex items-center gap-1.5" key={type}><span className="size-2.5 rounded-full" style={{ backgroundColor: style.color }} />{style.label}</span>)}
        </div>
      </div>

      <div className="overflow-auto bg-[radial-gradient(circle_at_1px_1px,#cbd5e1_1px,transparent_0)] bg-[size:22px_22px]">
        <div className="relative" style={{ width: layout.width, height: layout.height }}>
          <svg className="absolute inset-0 size-full" role="img" aria-label={`${models.length} cədvəl və ${relations.length} əlaqə`}>
            <defs>
              {Object.entries(relationStyles).map(([type, style]) => (
                <marker id={`arrow-${type}`} key={type} markerHeight="8" markerWidth="8" orient="auto" refX="7" refY="4">
                  <path d="M0,0 L8,4 L0,8 Z" fill={style.color} />
                </marker>
              ))}
            </defs>
            {relations.map((relation) => {
              const source = layout.positions.get(relation.sourceModelId);
              const target = layout.positions.get(relation.targetModelId);
              if (!source || !target) return null;
              const geometry = edgeGeometry(source, target);
              const style = relationStyles[relation.type] ?? relationStyles.ONE_TO_MANY;
              const active = activeId === relation.id;
              const label = `${relation.sourceKey} → ${relation.targetKey}`;
              const labelWidth = Math.max(116, Math.min(250, label.length * 7 + 24));
              return (
                <g key={relation.id}>
                  <path d={geometry.path} fill="none" markerEnd={`url(#arrow-${relation.type})`} stroke={style.color} strokeLinecap="round" strokeWidth={active ? 4 : 2.5} />
                  <path d={geometry.path} fill="none" onClick={() => setSelectedId(relation.id)} role="button" stroke="transparent" strokeWidth="18" className="cursor-pointer" />
                  <g className="cursor-pointer" onClick={() => setSelectedId(relation.id)}>
                    <rect fill="white" height="28" rx="9" stroke={style.color} strokeWidth={active ? 2 : 1} width={labelWidth} x={geometry.labelX - labelWidth / 2} y={geometry.labelY - 14} />
                    <text dominantBaseline="middle" fill="#334155" fontSize="11" fontWeight="700" textAnchor="middle" x={geometry.labelX} y={geometry.labelY}>{truncate(label, 32)}</text>
                  </g>
                </g>
              );
            })}
          </svg>

          {models.map((model) => {
            const position = layout.positions.get(model.id);
            const connected = relations.filter((relation) => relation.sourceModelId === model.id || relation.targetModelId === model.id);
            const selectedConnection = selected && (selected.sourceModelId === model.id || selected.targetModelId === model.id);
            const frozen = frozenModelIds.has(model.id);
            const modelFreezeHint = frozen ? freezeHint(model) : "";
            const availableRelationTargets = models.filter(
              (target) =>
                target.id !== model.id &&
                !findPair(relations, model.id, target.id),
            );
            const frozenTarget = availableRelationTargets.find((target) => frozenModelIds.has(target.id));
            const canCreateRelation = !frozen && availableRelationTargets.some(
              (target) => !frozenModelIds.has(target.id),
            );
            const relationFreezeHint = modelFreezeHint || (frozenTarget ? freezeHint(frozenTarget) : "");
            return (
              <article className={`absolute overflow-hidden rounded-2xl border bg-white shadow-lg shadow-slate-200/70 ${selectedConnection ? "border-indigo-400 ring-4 ring-indigo-100" : "border-slate-200"}`} key={model.id} style={{ left: position.x, top: position.y, width: NODE_WIDTH, height: NODE_HEIGHT }}>
                <header className="flex items-center justify-between border-b border-slate-200 bg-slate-950 px-4 py-3 text-white">
                  <div className="min-w-0"><h3 className="truncate text-sm font-black">{model.name}</h3><p className="truncate text-[11px] text-slate-400">{model.key}</p></div>
                  <div className="flex items-center gap-2">
                    {frozen && <span aria-label={modelFreezeHint} className="rounded-lg bg-amber-400/20 px-2 py-1 text-[9px] font-black text-amber-200" title={modelFreezeHint}>{freezeBadge}</span>}
                    <span className="rounded-lg bg-white/10 px-2 py-1 text-[10px] font-bold">{connected.length} əlaqə</span>
                    <button aria-label={`${model.name} cədvəlini sil`} className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-rose-500/20 hover:text-rose-300 disabled:cursor-not-allowed disabled:opacity-40" disabled={frozen} onClick={() => onDelete({ kind: "model", modelId: model.id, version: model.version, name: model.name })} title={modelFreezeHint || undefined}><Trash2 className="size-3.5" /></button>
                  </div>
                </header>
                <div className="divide-y divide-slate-100">
                  {(model.fields ?? []).slice(0, 5).map((field) => {
                    const keyActive = selected && ((selected.sourceModelId === model.id && selected.sourceKey === field.key) || (selected.targetModelId === model.id && selected.targetKey === field.key));
                    return <button aria-label={editFieldAria(field)} className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-xs hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-55 ${keyActive ? "bg-indigo-50" : "bg-white"}`} disabled={frozen} key={field.id} onClick={() => onEditField(model, field)} title={modelFreezeHint || undefined} type="button"><span className="flex min-w-0 items-center gap-1.5 truncate font-bold text-slate-700">{field.key === "id" && <KeyRound className="size-3 text-amber-500" />}{field.key}</span><span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-slate-400">{field.key === "id" ? "PK · " : ""}{field.type}<Pencil className="size-3" /></span></button>;
                  })}
                  {relations.filter((relation) => relation.targetModelId === model.id).slice(0, 1).map((relation) => <div className="flex items-center justify-between gap-3 bg-cyan-50 px-4 py-2.5 text-xs" key={`fk-${relation.id}`}><span className="flex min-w-0 items-center gap-1.5 truncate font-black text-cyan-800"><KeyRound className="size-3" />{relation.targetKey}</span><span className="text-[10px] font-black text-cyan-700">FK</span></div>)}
                </div>
                {(model.fields ?? []).length > 5 && <p className="border-t border-slate-100 px-4 py-2 text-[11px] font-semibold text-slate-400">+{model.fields.length - 5} sütun</p>}
                {!model.fields?.length && <p className="px-4 py-8 text-center text-xs text-slate-400">Sütun yoxdur</p>}
                <footer className="absolute inset-x-0 bottom-0 grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 p-3">
                  <button className="rounded-lg bg-white px-2 py-2 text-[11px] font-black text-indigo-700 shadow-sm hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-40" disabled={frozen} onClick={() => onCreateField(model.id)} title={modelFreezeHint || undefined}>+ Sütun əlavə et</button>
                  <button className="rounded-lg bg-white px-2 py-2 text-[11px] font-black text-cyan-700 shadow-sm hover:bg-cyan-50 disabled:cursor-not-allowed disabled:opacity-40" disabled={!canCreateRelation} onClick={() => onCreateRelation(model.id, [...frozenModelIds])} title={relationFreezeHint || undefined}>Əlaqələndir</button>
                </footer>
              </article>
            );
          })}
        </div>
      </div>

      {selected ? <RelationDetails freezeHint={freezeHint} frozenModelIds={frozenModelIds} models={models} relation={selected} onDelete={onDelete} onExportSql={onExportSql} /> : <div className="border-t border-slate-200 px-5 py-4 text-sm text-slate-500">Əlaqə yaratdıqdan sonra istiqamət və açarlar burada görünəcək.</div>}
    </section>
  );
}

function RelationDetails({ freezeHint, frozenModelIds, models, relation, onDelete, onExportSql }) {
  const style = relationStyles[relation.type] ?? relationStyles.ONE_TO_MANY;
  const frozenModel = models.find(
    (model) =>
      frozenModelIds.has(model.id) &&
      (model.id === relation.sourceModelId || model.id === relation.targetModelId),
  );
  const mutationFrozen = Boolean(frozenModel);
  const mutationFreezeHint = frozenModel ? freezeHint(frozenModel) : "";
  return (
    <div className="grid gap-4 border-t border-slate-200 px-5 py-4 md:grid-cols-[1fr_auto] md:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2"><span className="size-2.5 rounded-full" style={{ backgroundColor: style.color }} /><h3 className="text-sm font-black text-slate-900">{relation.name}</h3><span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-black text-slate-500">{style.cardinality}</span></div>
        <p className="mt-1 text-xs text-slate-500"><b className="text-slate-700">{relation.sourceModel?.name ?? "Mənbə"}</b> · <code className="font-bold text-indigo-600">{relation.sourceKey}</code> → <b className="text-slate-700">{relation.targetModel?.name ?? "Hədəf"}</b> · <code className="font-bold text-cyan-700">{relation.targetKey}</code></p>
      </div>
      <div className="flex flex-wrap gap-2 text-[11px] font-bold text-slate-500"><span className="rounded-lg bg-slate-100 px-2.5 py-1.5">{style.label}</span><span className="rounded-lg bg-slate-100 px-2.5 py-1.5">Silinmə: {relation.onDelete}</span>{relation.required && <span className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-amber-700">Məcburi</span>}<button className="flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-indigo-700" onClick={() => onExportSql(relation.id)}><Code2 className="size-3" /> SQL kodu</button><button className="flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-rose-700 disabled:cursor-not-allowed disabled:opacity-40" disabled={mutationFrozen} onClick={() => onDelete({ kind: "relation", relationId: relation.id, version: relation.version, name: relation.name })} title={mutationFreezeHint || undefined}><Trash2 className="size-3" /> Əlaqəni kəs</button></div>
    </div>
  );
}

function TableList({ editFieldAria, freezeBadge, freezeHint, frozenModelIds, models, relations, onCreateField, onCreateRelation, onDelete, onEditField }) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {models.map((model) => {
        const frozen = frozenModelIds.has(model.id);
        const modelFreezeHint = frozen ? freezeHint(model) : "";
        const availableRelationTargets = models.filter(
          (target) =>
            target.id !== model.id &&
            !findPair(relations, model.id, target.id),
        );
        const frozenTarget = availableRelationTargets.find((target) => frozenModelIds.has(target.id));
        const canCreateRelation = !frozen && availableRelationTargets.some(
          (target) => !frozenModelIds.has(target.id),
        );
        const relationFreezeHint = modelFreezeHint || (frozenTarget ? freezeHint(frozenTarget) : "");
        return (
          <section className="dashboard-card p-5" key={model.id}>
            <div className="flex justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-bold text-slate-900">{model.name}</h2>
                  {frozen && <span aria-label={modelFreezeHint} className="rounded-lg bg-amber-100 px-2 py-1 text-[10px] font-black text-amber-800" title={modelFreezeHint}>{freezeBadge}</span>}
                </div>
                <p className="text-xs text-slate-400">{model.key}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1 text-xs font-bold text-indigo-600"><Table2 className="size-3.5" />{model.ownershipMode}</span>
                <button className="grid size-8 place-items-center rounded-lg bg-rose-50 text-rose-600 disabled:cursor-not-allowed disabled:opacity-40" disabled={frozen} onClick={() => onDelete({ kind: "model", modelId: model.id, version: model.version, name: model.name })} title={modelFreezeHint || undefined}><Trash2 className="size-3.5" /></button>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {(model.fields ?? []).map((field) => <button aria-label={editFieldAria(field)} className="flex w-full justify-between rounded-lg bg-slate-50 px-3 py-2 text-left text-sm hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-55" disabled={frozen} key={field.id} onClick={() => onEditField(model, field)} title={modelFreezeHint || undefined} type="button"><b className="flex items-center gap-2">{field.key === "id" && <KeyRound className="size-3.5 text-amber-500" />}{field.label}</b><span className="flex items-center gap-1 text-slate-400">{field.key === "id" ? "PK · " : ""}{field.type}<Pencil className="size-3.5" /></span></button>)}
            </div>
            <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4">
              <Button disabled={frozen} title={modelFreezeHint || undefined} variant="secondary" onClick={() => onCreateField(model.id)}><Plus className="size-4" /> Sütun əlavə et</Button>
              <Button disabled={!canCreateRelation} title={relationFreezeHint || undefined} variant="secondary" onClick={() => onCreateRelation(model.id, [...frozenModelIds])}>Əlaqələndir</Button>
            </div>
          </section>
        );
      })}
    </div>
  );
}

function findPair(relations, firstId, secondId) {
  return relations.some((relation) => (relation.sourceModelId === firstId && relation.targetModelId === secondId) || (relation.sourceModelId === secondId && relation.targetModelId === firstId));
}

function createLayout(models) {
  const columns = Math.min(3, Math.max(1, Math.ceil(Math.sqrt(models.length))));
  const rows = Math.ceil(models.length / columns);
  const positions = new Map(models.map((model, index) => [model.id, {
    x: PADDING + (index % columns) * (NODE_WIDTH + COLUMN_GAP),
    y: PADDING + Math.floor(index / columns) * (NODE_HEIGHT + ROW_GAP),
  }]));
  return {
    positions,
    width: Math.max(720, PADDING * 2 + columns * NODE_WIDTH + (columns - 1) * COLUMN_GAP),
    height: Math.max(420, PADDING * 2 + rows * NODE_HEIGHT + (rows - 1) * ROW_GAP),
  };
}

function edgeGeometry(source, target) {
  if (source.x === target.x) {
    const down = source.y < target.y;
    const startX = source.x + NODE_WIDTH / 2;
    const startY = down ? source.y + NODE_HEIGHT : source.y;
    const endY = down ? target.y : target.y + NODE_HEIGHT;
    const middleY = (startY + endY) / 2;
    return { path: `M ${startX} ${startY} C ${startX + 80} ${middleY}, ${startX + 80} ${middleY}, ${startX} ${endY}`, labelX: startX + 80, labelY: middleY };
  }
  const right = source.x < target.x;
  const startX = right ? source.x + NODE_WIDTH : source.x;
  const endX = right ? target.x : target.x + NODE_WIDTH;
  const startY = source.y + NODE_HEIGHT / 2;
  const endY = target.y + NODE_HEIGHT / 2;
  const middleX = (startX + endX) / 2;
  return { path: `M ${startX} ${startY} C ${middleX} ${startY}, ${middleX} ${endY}, ${endX} ${endY}`, labelX: middleX, labelY: (startY + endY) / 2 };
}

function truncate(value, max) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}
