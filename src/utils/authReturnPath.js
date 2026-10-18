const storageKey = "smartweb.auth.returnPath";
const localOrigin = "https://smartweb.local";
const invitationPaths = new Set([
  "/auth/application-invitation",
  "/auth/workspace-invitation",
]);
const invitationTokenPattern = /^[A-Za-z0-9_-]{43}$/;

export function getAuthReturnPath(location) {
  return normalizeAuthReturnPath(location?.state?.from) ?? storedPath();
}

export function rememberAuthReturnPath(path) {
  const normalized = normalizeAuthReturnPath(path);
  if (normalized) window.sessionStorage.setItem(storageKey, normalized);
  return normalized;
}

export function clearAuthReturnPath() {
  window.sessionStorage.removeItem(storageKey);
}

function storedPath() {
  const stored = window.sessionStorage.getItem(storageKey);
  const normalized = normalizeAuthReturnPath(stored);
  if (stored && !normalized) window.sessionStorage.removeItem(storageKey);
  return normalized;
}

export function isAuthInvitationTokenValid(token) {
  return typeof token === "string" && invitationTokenPattern.test(token);
}

export function normalizeAuthReturnPath(value) {
  const path = typeof value === "string"
    ? value
    : value?.pathname
      ? `${value.pathname}${value.search ?? ""}${value.hash ?? ""}`
      : null;
  if (!path?.startsWith("/") || path.startsWith("//")) return null;

  let parsed;
  try {
    parsed = new URL(path, localOrigin);
  } catch {
    return null;
  }
  if (parsed.origin !== localOrigin) return null;

  const normalized = `${parsed.pathname}${parsed.search}${parsed.hash}`;
  if (!parsed.pathname.startsWith("/auth/")) return normalized;
  if (!invitationPaths.has(parsed.pathname) || parsed.hash) return null;

  const parameters = [...parsed.searchParams.entries()];
  if (
    parameters.length !== 1 ||
    parameters[0][0] !== "token" ||
    !isAuthInvitationTokenValid(parameters[0][1])
  )
    return null;
  return normalized;
}
