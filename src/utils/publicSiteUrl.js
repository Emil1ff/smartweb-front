function isLocalHostname(hostname = "") {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");
  return (
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized === "127.0.0.1" ||
    normalized === "::1"
  );
}

export function publicApplicationUrl(applicationId, hostname) {
  const normalized = hostname?.trim().toLowerCase().replace(/\.$/, "");

  if (normalized && !isLocalHostname(normalized)) {
    return `https://${normalized}`;
  }

  if (normalized && isLocalHostname(window.location.hostname)) {
    const url = new URL(window.location.origin);
    url.hostname = normalized;
    return url.toString().replace(/\/$/, "");
  }

  return `/app/${encodeURIComponent(applicationId)}/site`;
}
