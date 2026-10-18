import { http } from "./http";

export const authApi = {
  register: (language, body) =>
    http(`/${language}/auth/register`, { method: "POST", body }),
  login: (language, body) =>
    http(`/${language}/auth/login`, { method: "POST", body }),
  me: (language, token) => http(`/${language}/auth/me`, { token }),
  refresh: (language, refreshToken) =>
    http(`/${language}/auth/refresh`, {
      method: "POST",
      body: { refreshToken },
    }),
  logout: (language, token, refreshToken) =>
    http(`/${language}/auth/logout`, {
      method: "POST",
      token,
      body: { refreshToken },
    }),
  logoutAll: (language, token) =>
    http(`/${language}/auth/logout-all`, { method: "POST", token }),
  sessions: (language, token) => http(`/${language}/auth/sessions`, { token }),
  revokeSession: (language, token, id) =>
    http(`/${language}/auth/sessions/${id}`, { method: "DELETE", token }),
  audit: (language, token, limit = 50) =>
    http(`/${language}/auth/audit?limit=${limit}`, { token }),
  forgotPassword: (language, body) =>
    http(`/${language}/auth/forgot-password`, { method: "POST", body }),
  resetPassword: (language, body) =>
    http(`/${language}/auth/reset-password`, { method: "POST", body }),
  changePassword: (language, token, body) =>
    http(`/${language}/auth/change-password`, { method: "POST", token, body }),
  requestEmailVerification: (language, body) =>
    http(`/${language}/auth/verify-email/request`, { method: "POST", body }),
  confirmEmailVerification: (language, body) =>
    http(`/${language}/auth/verify-email/confirm`, { method: "POST", body }),
  setupTwoFactor: (language, token) =>
    http(`/${language}/auth/2fa/setup`, { method: "POST", token }),
  enableTwoFactor: (language, token, body) =>
    http(`/${language}/auth/2fa/enable`, { method: "POST", token, body }),
  disableTwoFactor: (language, token, body) =>
    http(`/${language}/auth/2fa/disable`, { method: "POST", token, body }),
  verifyTwoFactorLogin: (language, body) =>
    http(`/${language}/auth/2fa/login-verify`, { method: "POST", body }),
  regenerateRecoveryCodes: (language, token, body) =>
    http(`/${language}/auth/2fa/recovery-codes/regenerate`, {
      method: "POST",
      token,
      body,
    }),
  createQr: (language, body) =>
    http(`/${language}/auth/qr/sessions`, { method: "POST", body }),
  qrStatus: (language, id, secret, signal) =>
    http(`/${language}/auth/qr/sessions/${id}/status`, {
      signal,
      headers: { "x-qr-browser-secret": secret },
    }),
  qrScan: (language, token, body) =>
    http(`/${language}/auth/qr/scan`, { method: "POST", token, body }),
  qrApprove: (language, token, body) =>
    http(`/${language}/auth/qr/approve`, { method: "POST", token, body }),
  qrDeny: (language, token, body) =>
    http(`/${language}/auth/qr/deny`, { method: "POST", token, body }),
  exchangeQr: (language, body) =>
    http(`/${language}/auth/qr/exchange`, { method: "POST", body }),
  exchangeGoogle: (language, ticket) =>
    http(`/${language}/auth/google/exchange`, {
      method: "POST",
      body: { ticket },
    }),
  googleStatus: (language) => http(`/${language}/auth/google/status`),
};

export const platformApi = {
  dashboard: (language, token, signal) =>
    http(`/${language}/platform/dashboard`, { token, signal }),
  audit: (language, token, filters = {}) => {
    const query = new URLSearchParams();
    const limit = filters.limit ?? 100;
    query.set("limit", String(limit));
    query.set("page", String(filters.page ?? 1));
    if (filters.userId) query.set("userId", filters.userId);
    if (filters.workspaceId) query.set("workspaceId", filters.workspaceId);
    if (filters.action) query.set("action", filters.action);
    if (filters.resource) query.set("resource", filters.resource);
    if (filters.resourceId) query.set("resourceId", filters.resourceId);
    if (filters.search) query.set("search", filters.search);
    if (filters.status) query.set("status", filters.status);
    if (filters.from) query.set("from", filters.from);
    if (filters.to) query.set("to", filters.to);
    if (filters.sortBy) query.set("sortBy", filters.sortBy);
    if (filters.sortDir) query.set("sortDir", filters.sortDir);
    return http(`/${language}/audit?${query}`, { token });
  },
};

export const notificationApi = {
  list: (language, token, { limit = 20, unreadOnly = false } = {}) =>
    http(`/${language}/notifications?limit=${limit}&unreadOnly=${unreadOnly}`, {
      token,
    }),
  markRead: (language, token, id) =>
    http(`/${language}/notifications/${id}/read`, { method: "PATCH", token }),
  markAllRead: (language, token) =>
    http(`/${language}/notifications/read-all`, { method: "POST", token }),
  sent: (language, token, limit = 50) =>
    http(`/${language}/notifications/admin/sent?limit=${limit}`, { token }),
  templates: (language, token) =>
    http(`/${language}/notifications/admin/templates`, { token }),
  automationRules: (language, token) =>
    http(`/${language}/notifications/admin/automation/rules`, { token }),
  createAutomationRule: (language, token, body) =>
    http(`/${language}/notifications/admin/automation/rules`, {
      method: "POST",
      token,
      body,
    }),
  updateAutomationRule: (language, token, id, body) =>
    http(`/${language}/notifications/admin/automation/rules/${id}`, {
      method: "PATCH",
      token,
      body,
    }),
  deleteAutomationRule: (language, token, id) =>
    http(`/${language}/notifications/admin/automation/rules/${id}`, {
      method: "DELETE",
      token,
    }),
  runAutomationRule: (language, token, id) =>
    http(`/${language}/notifications/admin/automation/rules/${id}/run`, {
      method: "POST",
      token,
    }),
  automationRuns: (language, token, id, limit = 20) =>
    http(
      `/${language}/notifications/admin/automation/rules/${id}/runs?limit=${limit}`,
      { token },
    ),
  send: (language, token, body) =>
    http(`/${language}/notifications/admin/send`, {
      method: "POST",
      token,
      body,
    }),
  preferences: (language, token) =>
    http(`/${language}/users/me/notification-preferences`, { token }),
  updatePreferences: (language, token, body) =>
    http(`/${language}/users/me/notification-preferences`, {
      method: "PATCH",
      token,
      body,
    }),
};

export const profileApi = {
  get: (language, token) => http(`/${language}/users/me/profile`, { token }),
  update: (language, token, body) =>
    http(`/${language}/users/me/profile`, { method: "PATCH", token, body }),
  uploadAvatar: (language, token, file) => {
    const body = new FormData();
    body.append("file", file);
    return http(`/${language}/users/me/avatar`, {
      method: "POST",
      token,
      body,
    });
  },
  removeAvatar: (language, token) =>
    http(`/${language}/users/me/avatar`, { method: "DELETE", token }),
};

export const platformSitesApi = {
  list: (language, token) =>
    http(`/${language}/platform/dashboard/sites`, { token }),
};

export { http };
export { applicationsApi, builderApi, publishingApi } from "./api/applications";
export { filesApi, recordsApi, schemaApi, schemaChangeApi } from "./api/data";
export { applicationAccessApi } from "./api/access";
export { applicationSystemApi } from "./api/system";
export { landingApi } from "./api/landing";
export { capabilitiesApi } from "./api/capabilities";
export { smartCareApi } from "./api/smartCare";
export { platformCapabilitiesApi } from "./api/platform-capabilities";
export {
  accountBillingApi,
  platformBillingApi,
} from "./api/billing";
export { platformIntegrationsApi } from "./api/integrations";
export { aiBuilderApi } from "./api/ai-builder";
export { platformMarketingApi } from "./api/platform-marketing";
export { workspaceApi } from "./api/workspaces";
