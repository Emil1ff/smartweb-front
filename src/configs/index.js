export const env = {
  apiUrl: (import.meta.env.VITE_API_URL ?? "/api").replace(/\/$/, ""),
  liveUrl: import.meta.env.VITE_LIVE_URL ?? "",
  socketPath: import.meta.env.VITE_SOCKET_PATH ?? "/api/socket.io",
  googleOAuthEnabled: import.meta.env.VITE_GOOGLE_OAUTH_ENABLED === "true",
};
