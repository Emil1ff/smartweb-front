import assert from "node:assert/strict";
import test from "node:test";
import {
  careProtectionDraftCanSave,
  careProtectionDraftIsDirty,
  careProtectionUpdateInput,
  createCareProtectionDraft,
  editCareProtectionDraft,
  reconcileCareProtectionDraft,
} from "./careProtectionDraft.js";

const installation = (version, requireCareRelationship, extra = {}) => ({
  id: "capability-1",
  version,
  config: { timezone: "Asia/Baku", requireCareRelationship, ...extra },
});

test("syncs a pristine care-protection draft to a newer installation", () => {
  const draft = createCareProtectionDraft(installation(1, false));
  const synced = reconcileCareProtectionDraft(
    draft,
    installation(2, true, { slotMinutes: 45 }),
  );

  assert.equal(synced.value, true);
  assert.equal(synced.baseVersion, 2);
  assert.equal(synced.remoteChanged, false);
  assert.equal(careProtectionDraftIsDirty(synced), false);
  assert.equal(synced.baseConfig.slotMinutes, 45);
});

test("keeps a dirty local value but marks a remote version change", () => {
  const base = installation(1, false);
  const draft = editCareProtectionDraft(createCareProtectionDraft(base), true);
  const reconciled = reconcileCareProtectionDraft(draft, installation(2, true));

  assert.equal(reconciled.value, true);
  assert.equal(reconciled.baseVersion, 1);
  assert.equal(reconciled.remoteVersion, 2);
  assert.equal(reconciled.remoteChanged, true);
  assert.equal(careProtectionDraftCanSave(reconciled, installation(2, true)), false);
  assert.equal(careProtectionUpdateInput(reconciled, installation(2, true)), null);
});

test("saves only with the base version and base config snapshot", () => {
  const base = installation(4, false, { slotMinutes: 30 });
  const draft = editCareProtectionDraft(createCareProtectionDraft(base), true);

  assert.deepEqual(careProtectionUpdateInput(draft, base), {
    version: 4,
    config: {
      timezone: "Asia/Baku",
      slotMinutes: 30,
      requireCareRelationship: true,
    },
  });
  assert.equal(
    careProtectionUpdateInput(draft, installation(5, false, { slotMinutes: 60 })),
    null,
  );
});
