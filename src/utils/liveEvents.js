/**
 * Helpers for Socket.IO domain events broadcast as `smartweb:domain-event`.
 * Live envelopes use `scope.applicationId` / `scope.workspaceId`, not top-level ids.
 */

export function liveType(event) {
  return event?.type ?? event?.detail?.type ?? "";
}

export function liveScope(event) {
  const payload = event?.detail ?? event ?? {};
  return payload.scope ?? {};
}

export function liveApplicationId(event) {
  const payload = event?.detail ?? event ?? {};
  return (
    liveScope(event).applicationId ??
    payload.applicationId ??
    (payload.aggregateType === "Application" ? payload.aggregateId : null)
  );
}

export function liveWorkspaceId(event) {
  const payload = event?.detail ?? event ?? {};
  return (
    liveScope(event).workspaceId ??
    payload.workspaceId ??
    (payload.aggregateType === "Workspace" ? payload.aggregateId : null)
  );
}

export function liveMatchesApplication(event, applicationId) {
  if (!applicationId) return false;
  const appId = liveApplicationId(event);
  if (appId === applicationId) return true;
  const payload = event?.detail ?? event ?? {};
  return payload.aggregateId === applicationId;
}

export function liveMatchesWorkspace(event, workspaceId) {
  if (!workspaceId) return false;
  return liveWorkspaceId(event) === workspaceId;
}

export function liveTypeStartsWith(event, ...prefixes) {
  const type = liveType(event);
  return prefixes.some((prefix) => type.startsWith(prefix));
}

export const STUDIO_BUILDER_EVENT_PREFIXES = [
  "builder.",
  "ai-builder.",
  "application.capability.",
  "application.file.",
  "application.domain.",
  "platform.domain.",
  "application.access-mode.",
  "application.registration-mode.",
  "application.system-settings.",
  "application.membership.",
  "application.rbac.",
  "application.invitation.",
];

export function isStudioApplicationEvent(event, applicationId) {
  return (
    liveMatchesApplication(event, applicationId) &&
    liveTypeStartsWith(event, ...STUDIO_BUILDER_EVENT_PREFIXES)
  );
}
