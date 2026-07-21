import { env } from "@/configs";
import {
  clearSession,
  loadSession,
  saveSession,
} from "@/store/slices/utils/sessionStorage";

let refreshPromise = null;

export class ApiError extends Error {
  constructor(message, status, code, payload) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.payload = payload;
  }
}

export async function http(path, options = {}) {
  return request(path, options, false);
}

async function request(
  path,
  { method = "GET", token, body, signal, headers = {} } = {},
  retried,
) {
  const isFormData = body instanceof FormData;
  const effectiveToken = token ? (loadSession()?.accessToken ?? token) : null;
  const response = await fetch(`${env.apiUrl}${path}`, {
    method,
    signal,
    headers: {
      Accept: "application/json",
      ...(body && !isFormData ? { "Content-Type": "application/json" } : {}),
      ...(effectiveToken ? { Authorization: `Bearer ${effectiveToken}` } : {}),
      "x-request-id": requestId(),
      ...headers,
    },
    ...(body ? { body: isFormData ? body : JSON.stringify(body) } : {}),
  });
  const payload = parsePayload(await response.text());
  if (
    response.status === 401 &&
    token &&
    !retried &&
    !path.endsWith("/auth/refresh")
  ) {
    const refreshed = await refreshAccessToken(path);
    if (refreshed)
      return request(
        path,
        { method, token: refreshed.accessToken, body, signal, headers },
        true,
      );
  }
  if (!response.ok) {
    throw new ApiError(
      errorMessage(payload),
      response.status,
      payload?.code ?? "REQUEST_FAILED",
      payload,
    );
  }
  return payload;
}

async function refreshAccessToken(path) {
  const session = loadSession();
  if (!session?.refreshToken) return null;
  const language = path.split("/").filter(Boolean)[0] || "az";
  if (!refreshPromise) {
    refreshPromise = fetch(`${env.apiUrl}/${language}/auth/refresh`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        "x-request-id": requestId(),
      },
      body: JSON.stringify({
        refreshToken: session.refreshToken,
        sessionId: session.sessionId,
      }),
    })
      .then(async (response) => {
        const payload = parsePayload(await response.text());
        if (!response.ok || !payload?.data?.tokens) {
          clearSession();
          notifySession("smartweb:session-expired");
          return null;
        }
        saveSession(payload.data.tokens);
        notifySession("smartweb:session-refreshed", payload.data.tokens);
        return payload.data.tokens;
      })
      .catch(() => {
        clearSession();
        notifySession("smartweb:session-expired");
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

function notifySession(name, detail) {
  if (typeof window !== "undefined")
    window.dispatchEvent(new CustomEvent(name, { detail }));
}

function errorMessage(payload) {
  if (Array.isArray(payload?.errors) && payload.errors.length) {
    return payload.errors
      .map((error) => (typeof error === "string" ? error : error?.message))
      .filter(Boolean)
      .join(" ");
  }
  return payload?.message ?? "Server sorğusu tamamlanmadı.";
}

function parsePayload(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function requestId() {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `web-${Date.now()}-${Math.random().toString(16).slice(2)}`
  );
}
