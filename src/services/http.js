import { env } from "@/configs";
import {
  clearSession,
  loadSession,
  saveSession,
} from "@/store/slices/utils/sessionStorage";

let refreshPromise = null;
const REFRESH_TIMEOUT_MS = 10_000;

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
  const effectiveToken = token ?? null;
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
    expireStoredSession();
    throw new ApiError(
      errorMessage(payload),
      response.status,
      "AUTH_SESSION_EXPIRED",
      payload,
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
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${env.apiUrl}/${language}/auth/refresh`, {
      method: "POST",
      signal: controller.signal,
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
  } finally {
    clearTimeout(timeoutId);
  }
  const payload = parsePayload(await response.text());

  if (response.status === 401 || response.status === 403) {
    expireStoredSession();
    throw new ApiError(
      errorMessage(payload),
      response.status,
      "AUTH_SESSION_EXPIRED",
      payload,
    );
  }

  if (!response.ok) {
    throw new ApiError(
      errorMessage(payload),
      response.status,
      payload?.code ?? "AUTH_REFRESH_UNAVAILABLE",
      payload,
    );
  }

  if (!payload?.data?.tokens) {
    throw new ApiError(
      "Sessiya yeniləmə cavabı etibarsızdır.",
      response.status,
      "AUTH_REFRESH_RESPONSE_INVALID",
      payload,
    );
  }

  saveSession(payload.data.tokens);
  notifySession("smartweb:session-refreshed", payload.data.tokens);
  return payload.data.tokens;
}

function expireStoredSession() {
  clearSession();
  notifySession("smartweb:session-expired");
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
