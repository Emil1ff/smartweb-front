export const SCHEMA_CHANGE_TARGET_KEYS = [
  "required",
  "unique",
  "indexed",
  "searchable",
  "sortable",
];

export const SCHEMA_CHANGE_PROGRESS = [
  "PROPOSED",
  "VALIDATED",
  "BACKFILLING",
  "READY",
  "ACTIVE",
];

const FALLBACK_ACTIONS = {
  PROPOSED: ["VALIDATE", "ROLLBACK"],
  VALIDATED: ["BACKFILL", "ROLLBACK"],
  BACKFILLING: ["BACKFILL", "ROLLBACK"],
  READY: ["ROLLBACK"],
  FAILED: ["RETRY", "ROLLBACK"],
};

const PUBLISH_COMPATIBLE_STATUSES = new Set([
  "READY",
  "ACTIVE",
  "ROLLED_BACK",
  "CANCELLED",
]);
const UNRESOLVED_STATUSES = new Set([
  "PROPOSED",
  "VALIDATED",
  "BACKFILLING",
  "READY",
  "FAILED",
]);
const MODEL_WRITE_FROZEN_STATUSES = new Set([
  "BACKFILLING",
  "READY",
  "FAILED",
]);
const UNSUPPORTED_PLAN_FIELD_TYPES = new Set([
  "RELATION",
  "FILE",
  "IMAGE",
  "MULTIPLE_FILES",
]);

export function schemaChangeTarget(field = {}) {
  return Object.fromEntries(
    SCHEMA_CHANGE_TARGET_KEYS.map((key) => [key, field[key] === true]),
  );
}

export function schemaChangePlanTarget(plan = {}, fallback = {}) {
  const source = plan.target ?? plan.targetConstraints ?? plan;
  const fallbackTarget = schemaChangeTarget(fallback);
  return Object.fromEntries(
    SCHEMA_CHANGE_TARGET_KEYS.map((key) => [
      key,
      typeof source[key] === "boolean" ? source[key] : fallbackTarget[key],
    ]),
  );
}

export function buildSchemaChangeProposal({
  backfill,
  draftRevision,
  field,
  model,
  publishedVersion,
  target,
}) {
  return {
    expectedPublishedVersion: publishedVersion,
    expectedDraftRevision: draftRevision,
    expectedModelVersion: model.version,
    expectedFieldVersion: field.version,
    ...schemaChangeTarget({ ...schemaChangeTarget(field), ...target }),
    backfillDefaultProvided: backfill.present === true,
    ...(backfill.present === true ? { backfillDefault: backfill.value } : {}),
  };
}

export function strengtheningKeys(field = {}, target = {}) {
  return SCHEMA_CHANGE_TARGET_KEYS.filter(
    (key) => field[key] !== true && target[key] === true,
  );
}

export function weakeningKeys(field = {}, target = {}) {
  return SCHEMA_CHANGE_TARGET_KEYS.filter(
    (key) => field[key] === true && target[key] !== true,
  );
}

export function modelRecordCount(model = {}) {
  const candidates = [
    model.recordCount,
    model.recordsCount,
    model._count?.records,
    model.statistics?.recordCount,
  ];
  const value = candidates.find((candidate) => Number.isFinite(Number(candidate)));
  return value === undefined ? null : Math.max(0, Number(value));
}

export function schemaChangePlanSupportsField(field = {}) {
  return (
    field.isSystem !== true &&
    !UNSUPPORTED_PLAN_FIELD_TYPES.has(String(field.type ?? "").toUpperCase())
  );
}

export function schemaChangeAllowedActions(plan = {}) {
  if (Array.isArray(plan.allowedActions)) {
    return plan.allowedActions
      .map((entry) =>
        normalizeAction(
          typeof entry === "string"
            ? entry
            : entry?.action ?? entry?.key ?? entry?.name,
        ),
      )
      .filter(Boolean);
  }
  return FALLBACK_ACTIONS[normalizeStatus(plan.status)] ?? [];
}

export function schemaChangeBlocksPublish(plan = {}) {
  const status = normalizeStatus(plan.status);
  if (plan.rolledBackAt) return false;
  return Boolean(status) && !PUBLISH_COMPATIBLE_STATUSES.has(status);
}

export function schemaChangeIsUnresolved(plan = {}) {
  return !plan.rolledBackAt && UNRESOLVED_STATUSES.has(normalizeStatus(plan.status));
}

export function schemaChangePlanModelId(plan = {}) {
  return plan.modelId ?? plan.dataModelId ?? plan.model?.id ?? null;
}

export function schemaChangePlanFieldId(plan = {}) {
  return plan.fieldId ?? plan.dataFieldId ?? plan.field?.id ?? null;
}

export function schemaChangeFreezesRecordWrites(plan = {}) {
  return (
    !plan.rolledBackAt &&
    MODEL_WRITE_FROZEN_STATUSES.has(normalizeStatus(plan.status))
  );
}

export function schemaChangeFreezesBuilderModel(plan = {}) {
  return schemaChangeIsUnresolved(plan);
}

export function frozenSchemaChangeBuilderModelIds(
  plans = [],
  models = [],
  loadStatus = "ready",
) {
  if (loadStatus !== "ready") {
    return new Set(models.map((model) => model?.id).filter(Boolean));
  }
  return new Set(
    plans
      .filter(schemaChangeFreezesBuilderModel)
      .map(schemaChangePlanModelId)
      .filter(Boolean),
  );
}

export function resolveSchemaChangePlanResources(
  plan = {},
  models = [],
  fallback = {},
) {
  const modelId = schemaChangePlanModelId(plan) ?? fallback.model?.id;
  const fieldId = schemaChangePlanFieldId(plan) ?? fallback.field?.id;
  if (!modelId || !fieldId) return null;

  const liveModel = models.find((model) => model.id === modelId);
  const fallbackModel = fallback.model?.id === modelId ? fallback.model : null;
  const snapshotModel = plan.model?.id === modelId ? plan.model : null;
  const baseModel = liveModel ?? fallbackModel ?? snapshotModel;
  if (!baseModel) return null;

  const liveField = liveModel?.fields?.find((field) => field.id === fieldId);
  const fallbackField = fallback.field?.id === fieldId ? fallback.field : null;
  const snapshotField = plan.field?.id === fieldId ? plan.field : null;
  const baseField = liveField ?? fallbackField ?? snapshotField;
  if (!baseField) return null;

  const sourceConstraints = plainObject(plan.sourceConstraints);
  const field = {
    ...sourceConstraints,
    ...snapshotField,
    ...fallbackField,
    ...liveField,
    id: fieldId,
    key: baseField.key ?? fieldId,
    label: baseField.label ?? baseField.key ?? fieldId,
    type: baseField.type ?? sourceConstraints.type ?? "TEXT",
    version:
      baseField.version ??
      plan.targetFieldVersion ??
      plan.sourceFieldVersion,
  };
  const model = {
    ...snapshotModel,
    ...fallbackModel,
    ...liveModel,
    id: modelId,
    key: baseModel.key ?? modelId,
    name: baseModel.name ?? baseModel.key ?? modelId,
    version:
      baseModel.version ??
      plan.targetModelVersion ??
      plan.sourceModelVersion,
    fields: liveModel?.fields ?? fallbackModel?.fields ?? [field],
  };

  return { field, model };
}

export function blockingSchemaChangePlans(plans = []) {
  return plans.filter(schemaChangeBlocksPublish);
}

export function schemaChangeProgressIndex(status) {
  const normalized = normalizeStatus(status);
  if (normalized === "FAILED") return -1;
  return SCHEMA_CHANGE_PROGRESS.indexOf(normalized);
}

export function schemaChangeImpact(plan = {}) {
  const impact = {
    ...plainObject(plan.impact ?? plan.validation),
    ...plainObject(plan.status === "FAILED" ? plan.lastErrorMetadata : null),
  };
  const progress = plan.progress ?? {};
  return {
    totalRecords: numberFrom(
      impact.totalRecords,
      impact.recordCount,
      progress.total,
      plan.totalRecords,
    ),
    affectedRecords: numberFrom(
      impact.affectedRecords,
      impact.nullRecords,
      impact.missingValueCount,
      impact.missingRequired,
      plan.affectedRecords,
    ),
    duplicateRecords: numberFrom(
      impact.duplicateRecords,
      impact.duplicateCount,
      impact.duplicateValues,
      plan.duplicateRecords,
    ),
    processedRecords: numberFrom(
      progress.processedRecords,
      progress.processed,
      plan.processedRecords,
    ),
    remainingRecords: numberFrom(
      progress.remainingRecords,
      progress.remaining,
      plan.remainingRecords,
      Number.isFinite(Number(progress.total)) && Number.isFinite(Number(progress.processed))
        ? Number(progress.total) - Number(progress.processed)
        : undefined,
    ),
    preflightPassed: booleanFrom(impact.preflightPassed, impact.valid),
    validationScannedRecords: numberFrom(
      impact.validationScannedRecords,
      impact.scannedRecords,
    ),
    validationComplete: booleanFrom(impact.validationComplete),
    validationLimit: numberFrom(impact.validationLimit),
    authoritative: booleanFrom(impact.authoritative),
    blockers: impactBlockers(plan.blockers ?? impact.blockers, impact),
  };
}

export function requiresBackfillValue(field = {}, target = {}, impact = {}) {
  return (
    field.required !== true &&
    target.required === true &&
    Number(impact.missingRequired) > 0
  );
}

export function parseBackfillValue(rawValue, fieldType) {
  if (rawValue === undefined || rawValue === null) {
    return { ok: false, value: undefined };
  }
  if (fieldType === "BOOLEAN") {
    const normalized = String(rawValue).trim().toLowerCase();
    if (normalized === "true") return { ok: true, value: true };
    if (normalized === "false") return { ok: true, value: false };
    return { ok: false, value: undefined };
  }
  if (fieldType === "INTEGER") {
    const value = typeof rawValue === "string" ? rawValue.trim() : rawValue;
    if (value === "") return { ok: false, value: undefined };
    const number = Number(value);
    return Number.isInteger(number)
      ? { ok: true, value: number }
      : { ok: false, value: undefined };
  }
  if (["DECIMAL", "CURRENCY", "PERCENT"].includes(fieldType)) {
    const value = typeof rawValue === "string" ? rawValue.trim() : rawValue;
    if (value === "") return { ok: false, value: undefined };
    const number = Number(value);
    return Number.isFinite(number)
      ? { ok: true, value: number }
      : { ok: false, value: undefined };
  }
  if (["MULTI_SELECT", "MULTIPLE_FILES"].includes(fieldType)) {
    try {
      const parsed = Array.isArray(rawValue)
        ? rawValue
        : JSON.parse(String(rawValue));
      return Array.isArray(parsed) && parsed.every((item) => typeof item === "string")
        ? { ok: true, value: parsed }
        : { ok: false, value: undefined };
    } catch {
      return { ok: false, value: undefined };
    }
  }
  return { ok: true, value: rawValue };
}

export function isSchemaChangeBatchSizeValid(value) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 500;
}

export function isSchemaChangeVersionConflict(error) {
  return (
    [
      "SCHEMA_CHANGE_PLAN_VERSION_CONFLICT",
      "SCHEMA_CHANGE_VERSION_CONFLICT",
      "SCHEMA_CHANGE_SOURCE_VERSION_CONFLICT",
      "SCHEMA_CHANGE_PLAN_STATE_CONFLICT",
      "SCHEMA_CHANGE_PLAN_STALE",
      "FIELD_VERSION_CONFLICT",
    ].includes(error?.code)
  );
}

export function unwrapSchemaChangePlan(payload) {
  const data = payload?.data ?? payload;
  return data?.plan ??
    data?.schemaChangePlan ??
    (data?.id && data?.status ? data : null);
}

export function unwrapSchemaChangePlans(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("Schema change plan response is not an object.");
  }
  const data = payload.data;
  if (!data || typeof data !== "object" || !Array.isArray(data.plans)) {
    throw new TypeError("Schema change plan response is missing data.plans.");
  }
  return data.plans;
}

function normalizeStatus(status) {
  return String(status ?? "").trim().toUpperCase().replaceAll("-", "_");
}

function normalizeAction(action) {
  const value = normalizeStatus(action);
  return ["VALIDATE", "BACKFILL", "RETRY", "ROLLBACK"].includes(value)
    ? value
    : "";
}

function numberFrom(...values) {
  const value = values.find((candidate) => Number.isFinite(Number(candidate)));
  return value === undefined ? null : Number(value);
}

function booleanFrom(...values) {
  const value = values.find((candidate) => typeof candidate === "boolean");
  return value ?? null;
}

function normalizeBlockers(blockers) {
  if (!Array.isArray(blockers)) return [];
  return blockers.map((blocker, index) =>
    typeof blocker === "string"
      ? { code: `BLOCKER_${index + 1}`, message: blocker }
      : {
          code: blocker?.code ?? `BLOCKER_${index + 1}`,
          message: blocker?.message ?? blocker?.description ?? blocker?.code,
          ...(Number.isFinite(Number(blocker?.count))
            ? { count: Number(blocker.count) }
            : {}),
        },
  );
}

function impactBlockers(blockers, impact) {
  const normalized = normalizeBlockers(blockers);
  if (normalized.length) return normalized;
  return [
    ["MISSING_REQUIRED", impact.missingRequired],
    ["UNSUPPORTED_VALUES", impact.unsupportedValues],
    ["DUPLICATE_VALUES", impact.duplicateValues],
  ].flatMap(([code, count]) =>
    Number(count) > 0 ? [{ code, message: code, count: Number(count) }] : [],
  );
}

function plainObject(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
