import assert from "node:assert/strict";
import test from "node:test";
import { applyUpdatedApplication } from "./applicationsStatePolicy.js";

test("a late application update cannot replace the newly selected application", () => {
  const applicationA = { id: "application-a", name: "Old A" };
  const applicationB = { id: "application-b", name: "Current B" };
  const state = {
    currentApplicationId: applicationB.id,
    current: applicationB,
    items: [applicationA, applicationB],
    mutationStatus: "loading",
  };
  const updatedApplicationA = { ...applicationA, name: "Updated A" };

  applyUpdatedApplication(state, updatedApplicationA);

  assert.equal(state.mutationStatus, "succeeded");
  assert.strictEqual(state.current, applicationB);
  assert.strictEqual(state.items[0], updatedApplicationA);
  assert.strictEqual(state.items[1], applicationB);
});
