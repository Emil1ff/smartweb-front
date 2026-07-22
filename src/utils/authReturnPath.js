const storageKey = "smartweb.auth.returnPath";

export function getAuthReturnPath(location) {
  return normalizePath(location?.state?.from) ?? storedPath();
}

export function rememberAuthReturnPath(path) {
  const normalized = normalizePath(path);
  if (normalized) window.sessionStorage.setItem(storageKey, normalized);
  return normalized;
}

export function clearAuthReturnPath() {
  window.sessionStorage.removeItem(storageKey);
}

function storedPath() {
  return normalizePath(window.sessionStorage.getItem(storageKey));
}

function normalizePath(value) {
  const path = typeof value === "string"
    ? value
    : value?.pathname
      ? `${value.pathname}${value.search ?? ""}${value.hash ?? ""}`
      : null;
  const invitationPath = path?.startsWith("/auth/application-invitation?");
  if (!path?.startsWith("/") || path.startsWith("//") || (path.startsWith("/auth/") && !invitationPath)) return null;
  return path;
}
