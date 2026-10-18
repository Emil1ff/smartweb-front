import assert from "node:assert/strict";
import test from "node:test";
import {
  createAuthScopeMiddleware,
  shouldResetAuthScopedState,
} from "./authScope.js";

test("resets tenant-scoped state for every local logout outcome", () => {
  for (const type of [
    "auth/logout/pending",
    "auth/logout/fulfilled",
    "auth/logout/rejected",
    "auth/clearAuthenticatedSession",
  ]) {
    assert.equal(shouldResetAuthScopedState("user-a", { type }), true);
  }
});

test("resets tenant-scoped state when authentication changes identity", () => {
  assert.equal(
    shouldResetAuthScopedState("user-a", {
      type: "auth/login/fulfilled",
      payload: { user: { id: "user-b" } },
    }),
    true,
  );
});

test("keeps tenant-scoped state for same-user refreshes and unrelated actions", () => {
  assert.equal(
    shouldResetAuthScopedState("user-a", {
      type: "auth/initialize/fulfilled",
      payload: { user: { id: "user-a" } },
    }),
    false,
  );
  assert.equal(
    shouldResetAuthScopedState("user-a", {
      type: "workspaces/fetchAll/fulfilled",
      payload: { user: { id: "user-b" } },
    }),
    false,
  );
});

test("drops terminal actions from requests started before logout", () => {
  const forwarded = [];
  const middleware = createAuthScopeMiddleware()({
    getState: () => ({ auth: { user: { id: "user-a" } } }),
  })((action) => {
    forwarded.push(action.type);
    return action;
  });

  middleware(pending("workspaces/fetchAll", "old-request"));
  middleware({
    type: "auth/logout/pending",
    meta: { requestId: "logout-request", requestStatus: "pending" },
  });
  middleware(fulfilled("workspaces/fetchAll", "old-request"));
  middleware(fulfilled("auth/logout", "logout-request"));

  assert.deepEqual(forwarded, [
    "workspaces/fetchAll/pending",
    "auth/logout/pending",
    "auth/logout/fulfilled",
  ]);
});

test("allows requests that start inside the new auth scope", () => {
  const forwarded = [];
  const middleware = createAuthScopeMiddleware()({
    getState: () => ({ auth: { user: null } }),
  })((action) => {
    forwarded.push(action.type);
    return action;
  });

  middleware({ type: "auth/clearAuthenticatedSession" });
  middleware(pending("workspaces/fetchAll", "new-request"));
  middleware(fulfilled("workspaces/fetchAll", "new-request"));

  assert.deepEqual(forwarded, [
    "auth/clearAuthenticatedSession",
    "workspaces/fetchAll/pending",
    "workspaces/fetchAll/fulfilled",
  ]);
});

test("drops requests started while remote logout is still settling", () => {
  const forwarded = [];
  const middleware = createAuthScopeMiddleware()({
    getState: () => ({ auth: { user: { id: "user-a" } } }),
  })((action) => {
    forwarded.push(action.type);
    return action;
  });

  middleware({
    type: "auth/logout/pending",
    meta: { requestId: "logout-request", requestStatus: "pending" },
  });
  middleware(pending("applications/fetchAll", "late-request"));
  middleware(fulfilled("auth/logout", "logout-request"));
  middleware(fulfilled("applications/fetchAll", "late-request"));

  assert.equal(
    forwarded.includes("applications/fetchAll/fulfilled"),
    false,
  );
});

function pending(prefix, requestId) {
  return {
    type: `${prefix}/pending`,
    meta: { requestId, requestStatus: "pending" },
  };
}

function fulfilled(prefix, requestId) {
  return {
    type: `${prefix}/fulfilled`,
    meta: { requestId, requestStatus: "fulfilled" },
  };
}
