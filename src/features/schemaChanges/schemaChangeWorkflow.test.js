import assert from "node:assert/strict";
import test from "node:test";
import {
  buildSchemaChangeProposal,
  blockingSchemaChangePlans,
  frozenSchemaChangeBuilderModelIds,
  isSchemaChangeBatchSizeValid,
  isSchemaChangeVersionConflict,
  modelRecordCount,
  parseBackfillValue,
  resolveSchemaChangePlanResources,
  requiresBackfillValue,
  schemaChangeAllowedActions,
  schemaChangeFreezesBuilderModel,
  schemaChangeFreezesRecordWrites,
  schemaChangeImpact,
  schemaChangeIsUnresolved,
  schemaChangePlanSupportsField,
  strengtheningKeys,
  unwrapSchemaChangePlans,
  weakeningKeys,
} from "./schemaChangeWorkflow.js";

test("builds the exact release-safe proposal contract", () => {
  assert.deepEqual(
    buildSchemaChangeProposal({
      publishedVersion: 7,
      draftRevision: 12,
      model: { version: 4 },
      field: { version: 3 },
      target: {
        required: true,
        unique: false,
        indexed: true,
        searchable: true,
        sortable: false,
      },
      backfill: { present: true, value: "unknown" },
    }),
    {
      expectedPublishedVersion: 7,
      expectedDraftRevision: 12,
      expectedModelVersion: 4,
      expectedFieldVersion: 3,
      required: true,
      unique: false,
      indexed: true,
      searchable: true,
      sortable: false,
      backfillDefaultProvided: true,
      backfillDefault: "unknown",
    },
  );
  assert.deepEqual(
    buildSchemaChangeProposal({
      publishedVersion: 0,
      draftRevision: 1,
      model: { version: 1 },
      field: { version: 1 },
      target: { indexed: true },
      backfill: { present: false },
    }),
    {
      expectedPublishedVersion: 0,
      expectedDraftRevision: 1,
      expectedModelVersion: 1,
      expectedFieldVersion: 1,
      required: false,
      unique: false,
      indexed: true,
      searchable: false,
      sortable: false,
      backfillDefaultProvided: false,
    },
  );
});

test("detects only strengthened field constraints", () => {
  const field = {
    required: false,
    unique: false,
    indexed: true,
    searchable: true,
    sortable: false,
  };
  const target = {
    required: true,
    unique: true,
    indexed: false,
    searchable: false,
    sortable: false,
  };
  assert.deepEqual(strengtheningKeys(field, target), ["required", "unique"]);
  assert.deepEqual(weakeningKeys(field, target), ["indexed", "searchable"]);
});

test("normalizes optional record-count hints without treating them as authority", () => {
  assert.equal(modelRecordCount({ _count: { records: 2 } }), 2);
  assert.equal(modelRecordCount({ recordCount: 0 }), 0);
  assert.equal(modelRecordCount({}), null);
});

test("does not offer migration plans for system, relation, or asset fields", () => {
  assert.equal(schemaChangePlanSupportsField({ type: "TEXT" }), true);
  assert.equal(
    schemaChangePlanSupportsField({ type: "TEXT", isSystem: true }),
    false,
  );
  for (const type of ["RELATION", "FILE", "IMAGE", "MULTIPLE_FILES"]) {
    assert.equal(schemaChangePlanSupportsField({ type }), false);
  }
});

test("respects server allowedActions, including an intentionally empty list", () => {
  assert.deepEqual(
    schemaChangeAllowedActions({ status: "FAILED", allowedActions: [{ action: "retry" }] }),
    ["RETRY"],
  );
  assert.deepEqual(schemaChangeAllowedActions({ status: "PROPOSED", allowedActions: [] }), []);
  assert.deepEqual(schemaChangeAllowedActions({ status: "VALIDATED" }), ["BACKFILL", "ROLLBACK"]);
  assert.deepEqual(schemaChangeAllowedActions({ status: "READY" }), ["ROLLBACK"]);
});

test("blocks incompatible unfinished plans while allowing READY to publish", () => {
  assert.deepEqual(
    blockingSchemaChangePlans([
      { id: "one", status: "BACKFILLING" },
      { id: "two", status: "FAILED" },
      { id: "three", status: "ACTIVE" },
      { id: "four", status: "ROLLED_BACK" },
      { id: "five", status: "FAILED", rolledBackAt: "2026-10-18T00:00:00Z" },
      { id: "six", status: "READY" },
    ]).map(({ id }) => id),
    ["one", "two"],
  );
});

test("keeps READY reserved for the model until publish activation", () => {
  assert.equal(schemaChangeIsUnresolved({ status: "READY" }), true);
  assert.equal(schemaChangeIsUnresolved({ status: "ACTIVE" }), false);
  assert.equal(
    schemaChangeIsUnresolved({ status: "FAILED", rolledBackAt: "2026-10-18T00:00:00Z" }),
    false,
  );
});

test("freezes builder schema controls for every unresolved affected model", () => {
  const plans = [
    { modelId: "proposed", status: "PROPOSED" },
    { modelId: "validated", status: "VALIDATED" },
    { modelId: "backfilling", status: "BACKFILLING" },
    { model: { id: "ready" }, status: "READY" },
    { dataModelId: "failed", status: "FAILED" },
    { modelId: "rolled-back", status: "FAILED", rolledBackAt: "2026-10-18" },
    { modelId: "active", status: "ACTIVE" },
  ];
  assert.equal(schemaChangeFreezesBuilderModel(plans[0]), true);
  assert.equal(schemaChangeFreezesBuilderModel(plans[1]), true);
  assert.equal(schemaChangeFreezesBuilderModel(plans[2]), true);
  assert.deepEqual(
    [...frozenSchemaChangeBuilderModelIds(plans)].sort(),
    ["backfilling", "failed", "proposed", "ready", "validated"],
  );
});

test("fails closed for existing builder models until the plan list is authoritative", () => {
  const models = [{ id: "orders" }, { id: "customers" }];
  assert.deepEqual(
    [...frozenSchemaChangeBuilderModelIds([], models, "loading")].sort(),
    ["customers", "orders"],
  );
  assert.deepEqual(
    [...frozenSchemaChangeBuilderModelIds([], models, "error")].sort(),
    ["customers", "orders"],
  );
  assert.deepEqual(
    [...frozenSchemaChangeBuilderModelIds([], models, "ready")],
    [],
  );
});

test("keeps runtime record-write fences narrower than builder schema fences", () => {
  assert.equal(schemaChangeFreezesRecordWrites({ status: "PROPOSED" }), false);
  assert.equal(schemaChangeFreezesRecordWrites({ status: "VALIDATED" }), false);
  assert.equal(schemaChangeFreezesRecordWrites({ status: "BACKFILLING" }), true);
  assert.equal(schemaChangeFreezesRecordWrites({ status: "READY" }), true);
  assert.equal(schemaChangeFreezesRecordWrites({ status: "FAILED" }), true);
  assert.equal(
    schemaChangeFreezesRecordWrites({ status: "FAILED", rolledBackAt: "2026-10-18" }),
    false,
  );
});

test("resolves plan model and field snapshots when builder resources are absent", () => {
  assert.deepEqual(
    resolveSchemaChangePlanResources(
      {
        modelId: "model-1",
        fieldId: "field-1",
        model: { id: "model-1", key: "orders", name: "Orders", version: 8 },
        field: { id: "field-1", key: "reference", label: "Reference", version: 5 },
        sourceConstraints: { required: false, unique: false, type: "TEXT" },
      },
      [],
    ),
    {
      model: {
        id: "model-1",
        key: "orders",
        name: "Orders",
        version: 8,
        fields: [
          {
            id: "field-1",
            key: "reference",
            label: "Reference",
            version: 5,
            required: false,
            unique: false,
            type: "TEXT",
          },
        ],
      },
      field: {
        id: "field-1",
        key: "reference",
        label: "Reference",
        version: 5,
        required: false,
        unique: false,
        type: "TEXT",
      },
    },
  );
});

test("normalizes impact counters and blockers", () => {
  assert.deepEqual(
    schemaChangeImpact({
      impact: { recordCount: 9, nullRecords: 4, duplicateCount: 2 },
      progress: { processed: 3, remaining: 6 },
      blockers: [{ code: "DUPLICATES", count: 2, message: "Duplicates" }],
    }),
    {
      totalRecords: 9,
      affectedRecords: 4,
      duplicateRecords: 2,
      processedRecords: 3,
      remainingRecords: 6,
      preflightPassed: null,
      validationScannedRecords: null,
      validationComplete: null,
      validationLimit: null,
      authoritative: null,
      blockers: [{ code: "DUPLICATES", count: 2, message: "Duplicates" }],
    },
  );
});

test("maps bounded-preflight authority metadata without inventing completion", () => {
  assert.deepEqual(
    schemaChangeImpact({
      impact: {
        totalRecords: 9000,
        preflightPassed: true,
        validationScannedRecords: 5000,
        validationComplete: false,
        validationLimit: 5000,
        authoritative: false,
      },
    }),
    {
      totalRecords: 9000,
      affectedRecords: null,
      duplicateRecords: null,
      processedRecords: null,
      remainingRecords: null,
      preflightPassed: true,
      validationScannedRecords: 5000,
      validationComplete: false,
      validationLimit: 5000,
      authoritative: false,
      blockers: [],
    },
  );
});

test("parses typed backfill defaults without silently coercing invalid values", () => {
  assert.deepEqual(parseBackfillValue("false", "BOOLEAN"), { ok: true, value: false });
  assert.deepEqual(parseBackfillValue("  false  ", "BOOLEAN"), { ok: true, value: false });
  assert.deepEqual(parseBackfillValue("42", "INTEGER"), { ok: true, value: 42 });
  assert.equal(parseBackfillValue("4.2", "INTEGER").ok, false);
  assert.deepEqual(parseBackfillValue("", "TEXT"), { ok: true, value: "" });
  assert.deepEqual(parseBackfillValue("  exact text  ", "TEXT"), {
    ok: true,
    value: "  exact text  ",
  });
});

test("accepts only integer schema-change batch sizes from 1 through 500", () => {
  assert.equal(isSchemaChangeBatchSizeValid("1"), true);
  assert.equal(isSchemaChangeBatchSizeValid(500), true);
  assert.equal(isSchemaChangeBatchSizeValid("1.5"), false);
  assert.equal(isSchemaChangeBatchSizeValid(0), false);
  assert.equal(isSchemaChangeBatchSizeValid(501), false);
});

test("requires a default only after server impact proves required values are missing", () => {
  const field = { required: false };
  const target = { required: true };
  assert.equal(requiresBackfillValue(field, target), false);
  assert.equal(requiresBackfillValue(field, target, { missingRequired: 0 }), false);
  assert.equal(requiresBackfillValue(field, target, { missingRequired: 2 }), true);
});

test("parses array field defaults as JSON string arrays", () => {
  assert.deepEqual(parseBackfillValue('["one","two"]', "MULTI_SELECT"), {
    ok: true,
    value: ["one", "two"],
  });
  assert.deepEqual(parseBackfillValue("[]", "MULTIPLE_FILES"), {
    ok: true,
    value: [],
  });
  assert.equal(parseBackfillValue('["one",2]', "MULTI_SELECT").ok, false);
  assert.equal(parseBackfillValue("one,two", "MULTIPLE_FILES").ok, false);
});

test("recognizes optimistic schema-change conflicts", () => {
  assert.equal(isSchemaChangeVersionConflict({ status: 409 }), false);
  assert.equal(
    isSchemaChangeVersionConflict({ code: "SCHEMA_CHANGE_PLAN_VERSION_CONFLICT" }),
    true,
  );
  assert.equal(isSchemaChangeVersionConflict({ status: 400 }), false);
});

test("fails closed when the schema-plan list response is malformed", () => {
  assert.deepEqual(
    unwrapSchemaChangePlans({ data: { plans: [{ id: "plan-1" }] } }),
    [{ id: "plan-1" }],
  );
  for (const payload of [null, {}, { data: {} }, { plans: [] }, { data: { plans: {} } }]) {
    assert.throws(() => unwrapSchemaChangePlans(payload), TypeError);
  }
});
