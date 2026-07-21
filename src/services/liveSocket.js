import { io } from "socket.io-client";
import { env } from "@/configs";

function resolveLiveOrigin() {
  if (env.liveUrl) return env.liveUrl.replace(/\/$/, "");
  if (/^https?:\/\//.test(env.apiUrl)) return new URL(env.apiUrl).origin;
  return window.location.origin;
}

export function createLiveSocket(accessToken) {
  return io(`${resolveLiveOrigin()}/live`, {
    path: env.socketPath,
    auth: { token: accessToken },
    autoConnect: false,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 600,
    reconnectionDelayMax: 5000,
    timeout: 8000,
  });
}
