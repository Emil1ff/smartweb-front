const SESSION_BOUNDARY_ACTIONS = new Set([
  "auth/logout/pending",
  "auth/logout/fulfilled",
  "auth/logout/rejected",
  "auth/clearAuthenticatedSession",
]);

const SESSION_BOUNDARY_START_ACTIONS = new Set([
  "auth/logout/pending",
  "auth/logout/fulfilled",
  "auth/logout/rejected",
  "auth/clearAuthenticatedSession",
]);

export function shouldResetAuthScopedState(currentUserId, action) {
  if (SESSION_BOUNDARY_ACTIONS.has(action?.type)) return true;

  const nextUserId = action?.payload?.user?.id;
  return (
    typeof action?.type === "string" &&
    action.type.startsWith("auth/") &&
    action.type.endsWith("/fulfilled") &&
    typeof currentUserId === "string" &&
    typeof nextUserId === "string" &&
    currentUserId !== nextUserId
  );
}

export function startsAuthScopeBoundary(currentUserId, action) {
  return (
    SESSION_BOUNDARY_START_ACTIONS.has(action?.type) ||
    changesAuthenticatedIdentity(currentUserId, action)
  );
}

export function createAuthScopeMiddleware() {
  const activeRequestIds = new Set();
  const staleRequestIds = new Set();

  return ({ getState }) => (next) => (action) => {
    const requestId = action?.meta?.requestId;
    const requestStatus = action?.meta?.requestStatus;

    if (
      typeof requestId === "string" &&
      (requestStatus === "fulfilled" || requestStatus === "rejected")
    ) {
      if (staleRequestIds.delete(requestId)) return action;
      activeRequestIds.delete(requestId);
    }

    if (startsAuthScopeBoundary(getState().auth?.user?.id, action)) {
      for (const activeRequestId of activeRequestIds)
        staleRequestIds.add(activeRequestId);
      activeRequestIds.clear();
    }

    if (typeof requestId === "string" && requestStatus === "pending")
      activeRequestIds.add(requestId);

    return next(action);
  };
}

function changesAuthenticatedIdentity(currentUserId, action) {
  const nextUserId = action?.payload?.user?.id;
  return (
    typeof action?.type === "string" &&
    action.type.startsWith("auth/") &&
    action.type.endsWith("/fulfilled") &&
    typeof currentUserId === "string" &&
    typeof nextUserId === "string" &&
    currentUserId !== nextUserId
  );
}
