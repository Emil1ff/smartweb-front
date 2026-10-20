import { http } from "@/services/http";

const base = (language, applicationId) => `/${language}/applications/${applicationId}`;

export const applicationsApi = {
  list: (language, token, workspaceId, signal, { deletedOnly = false } = {}) => {
    const query = deletedOnly ? "?deletedOnly=true" : "";
    return http(`/${language}/workspaces/${workspaceId}/applications${query}`, {
      token,
      signal,
    });
  },
  create: (language, token, workspaceId, body) => http(`/${language}/workspaces/${workspaceId}/applications`, { method: "POST", token, body }),
  get: (language, token, applicationId, signal) =>
    http(base(language, applicationId), { token, signal }),
  getBySlug: (language, token, slug, signal) =>
    http(`/${language}/applications/by-slug/${encodeURIComponent(slug)}`, {
      token,
      signal,
    }),
  update: (language, token, applicationId, body) => http(base(language, applicationId), { method: "PATCH", token, body }),
  changeLifecycle: (language, token, applicationId, body) =>
    http(`${base(language, applicationId)}/lifecycle`, {
      method: "POST",
      token,
      body,
    }),
  remove: (language, token, applicationId, body) =>
    http(base(language, applicationId), { method: "DELETE", token, body }),
  restore: (language, token, applicationId, body) =>
    http(`${base(language, applicationId)}/restore`, {
      method: "POST",
      token,
      body,
    }),
  domains: (language, token, applicationId, signal) =>
    http(`${base(language, applicationId)}/domains`, { token, signal }),
  createDomain: (language, token, applicationId, body) =>
    http(`${base(language, applicationId)}/domains`, { method: "POST", token, body }),
  rotateDomainChallenge: (language, token, applicationId, domainId, body) =>
    http(`${base(language, applicationId)}/domains/${domainId}/challenge`, { method: "POST", token, body }),
  verifyDomain: (language, token, applicationId, domainId, body) =>
    http(`${base(language, applicationId)}/domains/${domainId}/verify`, { method: "POST", token, body }),
  updateDomain: (language, token, applicationId, domainId, body) =>
    http(`${base(language, applicationId)}/domains/${domainId}`, { method: "PATCH", token, body }),
  removeDomain: (language, token, applicationId, domainId, body) =>
    http(`${base(language, applicationId)}/domains/${domainId}`, {
      method: "DELETE",
      token,
      body,
    }),
  catalog: (language, token, signal) =>
    http(`/${language}/application-catalog`, { token, signal }),
};

export const platformApplicationsApi = {
  list: (language, token, signal) =>
    http(`/${language}/platform/applications`, { token, signal }),
  suspend: (language, token, applicationId, body) =>
    http(`/${language}/platform/applications/${applicationId}/suspend`, {
      method: "POST",
      token,
      body,
    }),
  reactivate: (language, token, applicationId, body) =>
    http(`/${language}/platform/applications/${applicationId}/reactivate`, {
      method: "POST",
      token,
      body,
    }),
};

export const builderApi = {
  panels: (language, token, applicationId) => http(`${base(language, applicationId)}/panels`, { token }),
  createPanel: (language, token, applicationId, body) => http(`${base(language, applicationId)}/panels`, { method: "POST", token, body }),
  updatePanel: (language, token, applicationId, panelId, body) => http(`${base(language, applicationId)}/panels/${panelId}`, { method: "PATCH", token, body }),
  replacePanelAudienceRoles: (language, token, applicationId, panelId, body) =>
    http(`${base(language, applicationId)}/panels/${panelId}/audience-roles`, {
      method: "PUT",
      token,
      body,
    }),
  pages: (language, token, applicationId) => http(`${base(language, applicationId)}/pages`, { token }),
  page: (language, token, applicationId, pageId) => http(`${base(language, applicationId)}/pages/${pageId}`, { token }),
  createPage: (language, token, applicationId, body) => http(`${base(language, applicationId)}/pages`, { method: "POST", token, body }),
  updatePage: (language, token, applicationId, pageId, body) => http(`${base(language, applicationId)}/pages/${pageId}`, { method: "PATCH", token, body }),
  removePage: (language, token, applicationId, pageId) => http(`${base(language, applicationId)}/pages/${pageId}`, { method: "DELETE", token }),
  reorderPages: (language, token, applicationId, panelId, body) => http(`${base(language, applicationId)}/panels/${panelId}/pages/order`, { method: "PUT", token, body }),
  pageTemplates: (language, token, applicationId) => http(`${base(language, applicationId)}/page-templates`, { token }),
  createPageFromTemplate: (language, token, applicationId, body) => http(`${base(language, applicationId)}/pages/from-template`, { method: "POST", token, body }),
  componentRegistry: (language, token, applicationId) => http(`${base(language, applicationId)}/component-registry`, { token }),
  components: (language, token, applicationId, pageId) => http(`${base(language, applicationId)}/pages/${pageId}/components`, { token }),
  createComponent: (language, token, applicationId, pageId, body) => http(`${base(language, applicationId)}/pages/${pageId}/components`, { method: "POST", token, body }),
  updateComponent: (language, token, applicationId, pageId, componentId, body) => http(`${base(language, applicationId)}/pages/${pageId}/components/${componentId}`, { method: "PATCH", token, body }),
  removeComponent: (language, token, applicationId, pageId, componentId, version) =>
    http(
      `${base(language, applicationId)}/pages/${pageId}/components/${componentId}?version=${encodeURIComponent(version)}`,
      { method: "DELETE", token },
    ),
  updateLayout: (language, token, applicationId, pageId, body) => http(`${base(language, applicationId)}/pages/${pageId}/components/layout`, { method: "PUT", token, body }),
};

export const publishingApi = {
  draft: (language, token, applicationId) => http(`${base(language, applicationId)}/draft`, { token }),
  validate: (language, token, applicationId) => http(`${base(language, applicationId)}/publish/validate`, { method: "POST", token }),
  publish: (language, token, applicationId, body) => http(`${base(language, applicationId)}/publish`, { method: "POST", token, body }),
  versions: (language, token, applicationId) => http(`${base(language, applicationId)}/versions`, { token }),
  createPreview: (language, token, applicationId, body = { ttlSeconds: 300 }) =>
    http(`${base(language, applicationId)}/preview-tokens`, { method: "POST", token, body }),
  previewBootstrap: (language, previewToken) =>
    http(`/${language}/preview/${previewToken}/bootstrap`),
  previewPage: (language, previewToken, panelSlug, pageSlug) =>
    http(`/${language}/preview/${previewToken}/panels/${panelSlug}/pages/${pageSlug}`),
  runtimeBootstrap: (language, token, applicationId, signal) =>
    http(`${base(language, applicationId)}/runtime/bootstrap`, {
      token,
      signal,
    }),
  runtimePage: (language, token, applicationId, panelSlug, pageSlug) =>
    http(`${base(language, applicationId)}/runtime/panels/${panelSlug}/pages/${pageSlug}`, { token }),
  hostedContext: (language) => http(`/${language}/runtime/context`),
  hostedBootstrap: (language, token) =>
    http(`/${language}/runtime/bootstrap`, { token }),
  hostedPage: (language, token, panelSlug, pageSlug) =>
    http(`/${language}/runtime/panels/${panelSlug}/pages/${pageSlug}`, { token }),
};
