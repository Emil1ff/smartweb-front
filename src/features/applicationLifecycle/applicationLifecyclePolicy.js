import {
  liveMatchesApplication,
  liveType,
} from "../../utils/liveEvents.js";

export const APPLICATION_ACTIONS = Object.freeze({
  UPDATE: "UPDATE",
  CHANGE_LIFECYCLE: "CHANGE_LIFECYCLE",
  DELETE: "DELETE",
  RESTORE: "RESTORE",
  PUBLISH: "PUBLISH",
  MANAGE_DOMAINS: "MANAGE_DOMAINS",
  PLATFORM_SUSPEND: "PLATFORM_SUSPEND",
  PLATFORM_REACTIVATE: "PLATFORM_REACTIVATE",
});

export const DOMAIN_ACTIONS = Object.freeze({
  VERIFY: "VERIFY",
  ROTATE_CHALLENGE: "ROTATE_CHALLENGE",
  UPDATE: "UPDATE",
  REMOVE: "REMOVE",
  PLATFORM_SUSPEND: "PLATFORM_SUSPEND",
  PLATFORM_REACTIVATE: "PLATFORM_REACTIVATE",
});

const APPLICATION_ACTION_SET = new Set(Object.values(APPLICATION_ACTIONS));
const DOMAIN_ACTION_SET = new Set(Object.values(DOMAIN_ACTIONS));

const TERMINAL_LIFECYCLE_CODES = new Set([
  "APPLICATION_ARCHIVED",
  "APPLICATION_DELETED",
  "APPLICATION_LIFECYCLE_BLOCKED",
  "APPLICATION_MAINTENANCE",
  "APPLICATION_NOT_ACTIVE",
  "APPLICATION_PLATFORM_SUSPENDED",
  "APPLICATION_SUSPENDED",
  "DOMAIN_SUSPENDED",
  "PREVIEW_TOKEN_EXPIRED",
  "PREVIEW_TOKEN_REVOKED",
  "SITE_SUSPENDED",
  "SITE_UNAVAILABLE",
]);

const MEMBERSHIP_REQUIRED_CODES = new Set([
  "APPLICATION_ACCESS_REQUIRED",
  "APPLICATION_MEMBERSHIP_REQUIRED",
  "APPLICATION_RUNTIME_ACCESS_NOT_FOUND",
  "LANDING_ACCESS_REQUIRED",
]);

const APPLICATION_LIFECYCLE_FIELDS = Object.freeze([
  "status",
  "version",
  "publishedVersion",
  "deletedAt",
  "deletedBy",
  "restorableUntil",
  "suspendedAt",
  "suspendedBy",
  "suspensionSource",
  "suspensionReasonCode",
  "statusBeforeSuspension",
  "statusBeforeDeletion",
]);

export function allowedApplicationActions(application) {
  return normalizeAllowedActions(application?.allowedActions, APPLICATION_ACTION_SET);
}

export function allowedDomainActions(domain) {
  return normalizeAllowedActions(domain?.allowedActions, DOMAIN_ACTION_SET);
}

export function hasApplicationAction(application, action) {
  return (
    APPLICATION_ACTION_SET.has(action) &&
    allowedApplicationActions(application).includes(action)
  );
}

export function hasDomainAction(domain, action) {
  return DOMAIN_ACTION_SET.has(action) && allowedDomainActions(domain).includes(action);
}

export function previewPublishAllowed({
  enabled,
  authenticated,
  applicationId,
  authorityApplicationId,
  authorityStatus,
  authorityApplication,
} = {}) {
  return Boolean(
    enabled === true &&
      authenticated === true &&
      applicationId &&
      authorityApplicationId === applicationId &&
      authorityStatus === "succeeded" &&
      authorityApplication?.id === applicationId &&
      hasApplicationAction(authorityApplication, APPLICATION_ACTIONS.PUBLISH),
  );
}

export function applicationLifecycle(application) {
  if (!application || typeof application !== "object") return {};
  const lifecycle =
    application.lifecycle && typeof application.lifecycle === "object"
      ? application.lifecycle
      : null;
  return Object.fromEntries(
    APPLICATION_LIFECYCLE_FIELDS.map((field) => [
      field,
      lifecycle && Object.hasOwn(lifecycle, field)
        ? lifecycle[field]
        : application[field],
    ]),
  );
}

export function effectiveApplicationStatus(application) {
  if (!application || typeof application !== "object") return "UNKNOWN";
  const lifecycle = applicationLifecycle(application);
  if (lifecycle.deletedAt) return "DELETED";
  if (lifecycle.status === "SUSPENDED" || lifecycle.suspendedAt)
    return "SUSPENDED";
  return typeof lifecycle.status === "string" && lifecycle.status
    ? lifecycle.status
    : "UNKNOWN";
}

export function canOpenLiveApplication(application) {
  return (
    effectiveApplicationStatus(application) === "ACTIVE" &&
    Number(applicationLifecycle(application).publishedVersion ?? 0) > 0
  );
}

export function canLoadBuilderForLifecycle(application) {
  return new Set(["DRAFT_ONLY", "ACTIVE", "MAINTENANCE", "ARCHIVED"]).has(
    effectiveApplicationStatus(application),
  );
}

export function isPlatformSuspension(entity) {
  const suspension = suspensionDetails(entity);
  const status = entity?.lifecycle
    ? effectiveApplicationStatus(entity)
    : entity?.status;
  if (!suspension.suspendedAt && status !== "SUSPENDED") return false;
  const source = String(suspension.source ?? "").toUpperCase();
  return source === "PLATFORM" || source.startsWith("PLATFORM_");
}

export function suspensionDetails(entity) {
  return {
    source: suspensionField(entity, "suspensionSource", "source"),
    reasonCode: suspensionField(
      entity,
      "suspensionReasonCode",
      "reasonCode",
    ),
    statusBeforeSuspension: suspensionField(
      entity,
      "statusBeforeSuspension",
      "statusBeforeSuspension",
    ),
    suspendedAt: suspensionField(entity, "suspendedAt", "suspendedAt"),
  };
}

export function classifyApplicationLifecycleError(error) {
  const code = String(error?.code ?? "REQUEST_FAILED").toUpperCase();
  const terminal =
    TERMINAL_LIFECYCLE_CODES.has(code) ||
    ((error?.status === 410 || error?.status === 423) &&
      (code.startsWith("APPLICATION_") || code.startsWith("SITE_")));

  let publicMessageKey = "applicationLifecycle.public.unavailable";
  if (code.includes("MAINTENANCE"))
    publicMessageKey = "applicationLifecycle.public.maintenance";
  else if (code.includes("DELETED") || error?.status === 410)
    publicMessageKey = "applicationLifecycle.public.unavailable";
  else if (code.includes("SUSPENDED"))
    publicMessageKey = "applicationLifecycle.public.suspended";
  else if (code.includes("ARCHIVED"))
    publicMessageKey = "applicationLifecycle.public.archived";

  return {
    code,
    terminal,
    retryable: !terminal,
    membershipRequired: MEMBERSHIP_REQUIRED_CODES.has(code),
    publicMessageKey,
  };
}

export function applicationLifecycleMutationMessageKey(
  error,
  fallbackKey = "applicationLifecycle.errors.transitionFailed",
) {
  const code = String(error?.code ?? "").toUpperCase();
  if (code === "APPLICATION_VERSION_CONFLICT")
    return "applicationLifecycle.errors.versionConflict";
  if (code === "AUTH_RECENT_LOGIN_REQUIRED" || code === "RECENT_AUTH_REQUIRED")
    return "applicationLifecycle.errors.recentAuth";
  return fallbackKey;
}

export function isApplicationLifecycleEvent(event) {
  const type = String(liveType(event)).toLowerCase();
  if (!type) return false;
  const applicationEvent =
    type.startsWith("application.lifecycle.") ||
    type.startsWith("platform.application.") ||
    type.startsWith("builder.application.");
  return (
    applicationEvent &&
    ["lifecycle", "deleted", "restored", "suspend", "reactivat", "status"].some(
      (part) => type.includes(part),
    )
  );
}

export function isApplicationDomainEvent(event) {
  const type = String(liveType(event)).toLowerCase();
  return (
    type.startsWith("application.domain.") ||
    type.startsWith("platform.domain.")
  );
}

export function lifecycleEventMatchesApplication(event, applicationId) {
  if (!applicationId || !isApplicationLifecycleEvent(event)) return false;
  const payload = event?.detail ?? event ?? {};
  return (
    liveMatchesApplication(event, applicationId) ||
    payload?.payload?.applicationId === applicationId
  );
}

export function retainLifecycleApplicationScope(
  currentScope,
  scopeKey,
  applicationId,
) {
  const nextScopeKey = typeof scopeKey === "string" && scopeKey ? scopeKey : null;
  const nextApplicationId =
    typeof applicationId === "string" && applicationId ? applicationId : null;
  if (!nextScopeKey) return { scopeKey: null, applicationId: null };
  if (currentScope?.scopeKey !== nextScopeKey) {
    return { scopeKey: nextScopeKey, applicationId: nextApplicationId };
  }
  return {
    scopeKey: nextScopeKey,
    applicationId: nextApplicationId ?? currentScope?.applicationId ?? null,
  };
}

export function isCurrentScopedRequest(
  activeRequestId,
  responseRequestId,
  activeScope,
  responseScope,
) {
  return Boolean(
    activeRequestId &&
      responseRequestId &&
      activeRequestId === responseRequestId &&
      activeScope &&
      activeScope === responseScope,
  );
}

function normalizeAllowedActions(value, knownActions) {
  if (!Array.isArray(value)) return [];
  if (
    !value.every(
      (action) => typeof action === "string" && knownActions.has(action),
    )
  )
    return [];
  return [...new Set(value)];
}

function suspensionField(entity, lifecycleField, suspensionFieldName) {
  const lifecycle =
    entity?.lifecycle && typeof entity.lifecycle === "object"
      ? entity.lifecycle
      : null;
  if (lifecycle && Object.hasOwn(lifecycle, lifecycleField))
    return lifecycle[lifecycleField];
  return (
    entity?.suspension?.[suspensionFieldName] ??
    entity?.[lifecycleField] ??
    null
  );
}

