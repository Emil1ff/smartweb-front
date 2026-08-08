const platformHosts = (
  import.meta.env.VITE_PLATFORM_HOSTS ??
  "localhost,127.0.0.1,smartwebaz.netlify.app"
)
  .split(",")
  .map((host) => host.trim().toLowerCase())
  .filter(Boolean);
const currentHostname = window.location.hostname
  .trim()
  .toLowerCase()
  .replace(/\.$/, "");
const hostedApplication = !platformHosts.includes(currentHostname);

export const env = {
  apiUrl: (hostedApplication
    ? "/api"
    : (import.meta.env.VITE_API_URL ?? "/api")
  ).replace(/\/$/, ""),
  liveUrl: import.meta.env.VITE_LIVE_URL ?? "",
  socketPath: import.meta.env.VITE_SOCKET_PATH ?? "/api/socket.io",
  socketTransports: (import.meta.env.VITE_SOCKET_TRANSPORTS ?? "websocket,polling")
    .split(",")
    .map((transport) => transport.trim())
    .filter(Boolean),
  googleOAuthEnabled: import.meta.env.VITE_GOOGLE_OAUTH_ENABLED === "true",
  platformHosts,
};

export function isHostedApplicationHost(hostname = window.location.hostname) {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");
  return !env.platformHosts.includes(normalized);
}
