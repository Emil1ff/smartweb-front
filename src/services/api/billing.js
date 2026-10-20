import { http } from "@/services/http";

export const platformBillingApi = {
  providers: (language, token) =>
    http(`/${language}/platform/billing/providers`, { token }),
  saveProvider: (language, token, key, body) =>
    http(`/${language}/platform/billing/providers/${key}`, {
      method: "PUT",
      token,
      body,
    }),
  activateProvider: (language, token, key, version) =>
    http(`/${language}/platform/billing/providers/${key}/activate`, {
      method: "POST",
      token,
      body: { version },
    }),
  disableProvider: (language, token, key, version) =>
    http(`/${language}/platform/billing/providers/${key}/disable`, {
      method: "POST",
      token,
      body: { version },
    }),
  plans: (language, token) =>
    http(`/${language}/platform/billing/plans`, { token }),
  savePlan: (language, token, code, body) =>
    http(`/${language}/platform/billing/plans/${code}`, {
      method: "PUT",
      token,
      body,
    }),
  commerceWorkspaces: (language, token) =>
    http(`/${language}/platform/billing/commerce-workspaces`, { token }),
  setWorkspaceCommerce: (language, token, workspaceId, body) =>
    http(`/${language}/platform/billing/workspaces/${workspaceId}/commerce`, {
      method: "PUT",
      token,
      body,
    }),
  transactions: (language, token) =>
    http(`/${language}/platform/billing/transactions`, { token }),
  domains: (language, token) =>
    http(`/${language}/platform/domains?limit=200`, { token }),
  suspendDomain: (language, token, id, body) =>
    http(`/${language}/platform/domains/${id}/suspend`, {
      method: "POST",
      token,
      body,
    }),
  reactivateDomain: (language, token, id, body) =>
    http(`/${language}/platform/domains/${id}/reactivate`, {
      method: "POST",
      token,
      body,
    }),
};

export const accountBillingApi = {
  publicPlans: (language) => http(`/${language}/billing/plans`),
  publicProviders: (language) => http(`/${language}/billing/providers`),
  overview: (language, token) => http(`/${language}/billing/me`, { token }),
  checkout: (language, token, body) =>
    http(`/${language}/billing/me/checkout`, {
      method: "POST",
      token,
      body,
    }),
};
