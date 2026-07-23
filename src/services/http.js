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
    const language = path.split("/").filter(Boolean)[0] || "az";
    const refreshed = await refreshSession(language);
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

export async function refreshSession(language = "az") {
  if (!refreshPromise) {
    const expectedRefreshToken = loadSession()?.refreshToken;
    if (!expectedRefreshToken) return null;
    refreshPromise = withRefreshLock(async () => {
      const current = loadSession();
      if (!current?.refreshToken) return null;
      if (current.refreshToken !== expectedRefreshToken) return current;
      return rotateRefreshToken(language, current);
    }).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function withRefreshLock(operation) {
  if (typeof navigator !== "undefined" && navigator.locks?.request) {
    return navigator.locks.request("smartweb-auth-refresh", operation);
  }
  return operation();
}

async function rotateRefreshToken(language, session) {
  try {
    const response = await fetch(`${env.apiUrl}/${language}/auth/refresh`, {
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
    });
    const payload = parsePayload(await response.text());
    if (!response.ok || !payload?.data?.tokens) {
      clearSession();
      notifySession("smartweb:session-expired");
      return null;
    }
    saveSession(payload.data.tokens);
    notifySession("smartweb:session-refreshed", payload.data.tokens);
    return payload.data.tokens;
  } catch {
    clearSession();
    notifySession("smartweb:session-expired");
    return null;
  }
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
