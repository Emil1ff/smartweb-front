import assert from "node:assert/strict";
import test from "node:test";
import { isStudioApplicationEvent } from "../../utils/liveEvents.js";
import {
  APPLICATION_ACTIONS,
  DOMAIN_ACTIONS,
  allowedApplicationActions,
  allowedDomainActions,
  applicationLifecycle,
  applicationLifecycleMutationMessageKey,
  canOpenLiveApplication,
  canLoadBuilderForLifecycle,
  classifyApplicationLifecycleError,
  effectiveApplicationStatus,
  hasApplicationAction,
  hasDomainAction,
  isApplicationLifecycleEvent,
  isApplicationDomainEvent,
  isCurrentScopedRequest,
  isPlatformSuspension,
  suspensionDetails,
  lifecycleEventMatchesApplication,
  previewPublishAllowed,
  retainLifecycleApplicationScope,
} from "./applicationLifecyclePolicy.js";

test("application actions fail closed when the server contract is missing or malformed", () => {
  for (const allowedActions of [undefined, null, "DELETE", {}, ["DELETE", 7]]) {
    const application = allowedActions === undefined ? {} : { allowedActions };
    assert.equal(hasApplicationAction(application, APPLICATION_ACTIONS.DELETE), false);
  }
  assert.deepEqual(
    allowedApplicationActions({ allowedActions: ["DELETE", "DELETE"] }),
    ["DELETE"],
  );
  assert.deepEqual(
    allowedApplicationActions({ allowedActions: ["DELETE", "UNKNOWN"] }),
    [],
  );
});

test("request scope rejects an older response for the same application", () => {
  assert.equal(
    isCurrentScopedRequest("new-request", "old-request", "app-1", "app-1"),
    false,
  );
  assert.equal(
    isCurrentScopedRequest("new-request", "new-request", "app-1", "app-2"),
    false,
  );
  assert.equal(
    isCurrentScopedRequest("new-request", "new-request", "app-1", "app-1"),
    true,
  );
});

test("runtime lifecycle scope survives a reset but not a route-scope change", () => {
  const loaded = retainLifecycleApplicationScope(
    null,
    "preview:token-a",
    "application-a",
  );
  assert.deepEqual(
    retainLifecycleApplicationScope(loaded, "preview:token-a", null),
    loaded,
  );
  assert.deepEqual(
    retainLifecycleApplicationScope(loaded, "preview:token-b", null),
    { scopeKey: "preview:token-b", applicationId: null },
  );
  assert.deepEqual(
    retainLifecycleApplicationScope(
      loaded,
      "published:application-b",
      "application-b",
    ),
    {
      scopeKey: "published:application-b",
      applicationId: "application-b",
    },
  );
});

test("lifecycle mutation conflicts and recent-auth failures use stable locale keys", () => {
  assert.equal(
    applicationLifecycleMutationMessageKey({ code: "APPLICATION_VERSION_CONFLICT" }),
    "applicationLifecycle.errors.versionConflict",
  );
  assert.equal(
    applicationLifecycleMutationMessageKey({ code: "AUTH_RECENT_LOGIN_REQUIRED" }),
    "applicationLifecycle.errors.recentAuth",
  );
});

test("domain actions accept only known server capabilities", () => {
  const domain = { allowedActions: ["VERIFY", "PLATFORM_REACTIVATE"] };
  assert.equal(hasDomainAction(domain, DOMAIN_ACTIONS.VERIFY), true);
  assert.equal(hasDomainAction(domain, DOMAIN_ACTIONS.UPDATE), false);
  assert.deepEqual(allowedDomainActions(domain), ["VERIFY", "PLATFORM_REACTIVATE"]);
  assert.deepEqual(allowedDomainActions({ allowedActions: ["VERIFY", "ACTIVATE"] }), []);
});

test("preview publish requires a successful scoped authenticated authority read", () => {
  const application = { id: "app-1", allowedActions: ["PUBLISH"] };
  const allowed = {
    enabled: true,
    authenticated: true,
    applicationId: "app-1",
    authorityApplicationId: "app-1",
    authorityStatus: "succeeded",
    authorityApplication: application,
  };
  assert.equal(previewPublishAllowed(allowed), true);
  assert.equal(previewPublishAllowed({ ...allowed, authenticated: false }), false);
  assert.equal(previewPublishAllowed({ ...allowed, authorityStatus: "loading" }), false);
  assert.equal(previewPublishAllowed({ ...allowed, authorityStatus: "failed" }), false);
  assert.equal(
    previewPublishAllowed({ ...allowed, authorityApplicationId: "app-2" }),
    false,
  );
  assert.equal(
    previewPublishAllowed({
      ...allowed,
      authorityApplication: { id: "app-1", allowedActions: [] },
    }),
    false,
  );
  assert.equal(
    previewPublishAllowed({
      ...allowed,
      authorityApplication: { id: "app-1", allowedActions: ["PUBLISH", 7] },
    }),
    false,
  );
});

test("effective state and live availability are conservative", () => {
  assert.equal(effectiveApplicationStatus({ status: "ACTIVE", deletedAt: "2026-01-01" }), "DELETED");
  assert.equal(effectiveApplicationStatus({ status: "ACTIVE", suspendedAt: "2026-01-01" }), "SUSPENDED");
  assert.equal(canOpenLiveApplication({ status: "ACTIVE", publishedVersion: 1 }), true);
  assert.equal(canOpenLiveApplication({ status: "MAINTENANCE", publishedVersion: 3 }), false);
  assert.equal(canOpenLiveApplication({ status: "ACTIVE", publishedVersion: 0 }), false);
  assert.equal(canLoadBuilderForLifecycle({ status: "ARCHIVED" }), true);
  assert.equal(canLoadBuilderForLifecycle({ status: "SUSPENDED" }), false);
  assert.equal(canLoadBuilderForLifecycle({ status: "ACTIVE", deletedAt: "now" }), false);
});

test("application lifecycle reads the nested projection before legacy top-level fields", () => {
  const application = {
    status: "ACTIVE",
    version: 3,
    publishedVersion: 9,
    deletedAt: "legacy-delete",
    suspensionSource: "legacy-source",
    lifecycle: {
      status: "ARCHIVED",
      version: 4,
      publishedVersion: 0,
      deletedAt: null,
      suspensionSource: null,
    },
  };
  assert.equal(applicationLifecycle(application).version, 4);
  assert.equal(effectiveApplicationStatus(application), "ARCHIVED");
  assert.equal(canOpenLiveApplication(application), false);
  assert.equal(suspensionDetails(application).source, null);
  assert.equal(applicationLifecycle({ status: "ACTIVE", version: 2 }).version, 2);
});

test("platform reactivation requires explicit platform suspension provenance", () => {
  assert.equal(
    isPlatformSuspension({ status: "SUSPENDED", suspendedAt: "now", suspensionSource: "PLATFORM_POLICY" }),
    true,
  );
  assert.equal(
    isPlatformSuspension({ status: "SUSPENDED", suspendedAt: "now", suspensionSource: "APPLICATION_DELETE" }),
    false,
  );
  const nested = {
    status: "SUSPENDED",
    suspension: {
      source: "PLATFORM_OPERATOR",
      reasonCode: "SECURITY_REVIEW",
      suspendedAt: "now",
    },
  };
  assert.equal(isPlatformSuspension(nested), true);
  assert.equal(suspensionDetails(nested).reasonCode, "SECURITY_REVIEW");
});

test("terminal lifecycle failures are safe and never treated as membership failures", () => {
  const suspended = classifyApplicationLifecycleError({
    code: "APPLICATION_PLATFORM_SUSPENDED",
    status: 423,
    message: "internal policy reason",
  });
  assert.equal(suspended.terminal, true);
  assert.equal(suspended.retryable, false);
  assert.equal(suspended.membershipRequired, false);
  assert.equal(suspended.publicMessageKey, "applicationLifecycle.public.suspended");

  const membership = classifyApplicationLifecycleError({
    code: "APPLICATION_ACCESS_REQUIRED",
    status: 403,
  });
  assert.equal(membership.terminal, false);
  assert.equal(membership.membershipRequired, true);

  for (const code of [
    "APPLICATION_ACCESS_REQUIRED",
    "APPLICATION_MEMBERSHIP_REQUIRED",
    "APPLICATION_RUNTIME_ACCESS_NOT_FOUND",
    "LANDING_ACCESS_REQUIRED",
  ]) {
    assert.equal(
      classifyApplicationLifecycleError({ code, status: 403 }).membershipRequired,
      true,
    );
  }
  assert.equal(
    classifyApplicationLifecycleError({ code: "REQUEST_FAILED", status: 500 })
      .membershipRequired,
    false,
  );
  for (const code of ["PREVIEW_TOKEN_REVOKED", "PREVIEW_TOKEN_EXPIRED"]) {
    const preview = classifyApplicationLifecycleError({ code, status: 410 });
    assert.equal(preview.terminal, true);
    assert.equal(preview.retryable, false);
    assert.equal(preview.membershipRequired, false);
  }
});

test("lifecycle invalidation events are scoped to their application", () => {
  const event = {
    type: "platform.application.suspended.v1",
    scope: { applicationId: "app-1" },
  };
  assert.equal(isApplicationLifecycleEvent(event), true);
  assert.equal(lifecycleEventMatchesApplication(event, "app-1"), true);
  assert.equal(lifecycleEventMatchesApplication(event, "app-2"), false);
  assert.equal(
    lifecycleEventMatchesApplication(
      { detail: { type: "application.lifecycle.changed.v1", scope: { applicationId: "app-1" } } },
      "app-1",
    ),
    true,
  );
  assert.equal(
    isApplicationLifecycleEvent({ type: "builder.application.updated.v1" }),
    false,
  );
  assert.equal(
    isApplicationDomainEvent({ type: "platform.domain.suspended.v1" }),
    true,
  );
  assert.equal(
    isApplicationDomainEvent({ detail: { type: "platform.domain.reactivated.v1" } }),
    true,
  );
  assert.equal(
    isStudioApplicationEvent(
      {
        type: "platform.domain.suspended.v1",
        scope: { applicationId: "app-1" },
      },
      "app-1",
    ),
    true,
  );
});
