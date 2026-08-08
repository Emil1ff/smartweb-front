import { http } from "@/services/http";

const base = (language, applicationId) =>
  `/${language}/applications/${applicationId}`;

export const landingApi = {
  resolveSite: (language, siteSlug) =>
    http(`/${language}/sites/${encodeURIComponent(siteSlug)}`),
  resolveApplicationSite: (language, applicationId) =>
    http(
      `/${language}/sites/by-application/${encodeURIComponent(applicationId)}`,
    ),
  templates: (language, token, applicationId, signal) =>
    http(`${base(language, applicationId)}/landing/templates`, {
      token,
      signal,
    }),
  applyTemplate: (language, token, applicationId, templateKey, body) =>
    http(
      `${base(language, applicationId)}/landing/templates/${encodeURIComponent(templateKey)}/apply`,
      { method: "POST", token, body },
    ),
  get: (language, token, applicationId, signal) =>
    http(`${base(language, applicationId)}/landing`, { token, signal }),
  create: (language, token, applicationId, body) =>
    http(`${base(language, applicationId)}/landing`, {
      method: "POST",
      token,
      body,
    }),
  update: (language, token, applicationId, body) =>
    http(`${base(language, applicationId)}/landing`, {
      method: "PATCH",
      token,
      body,
    }),
  submissions: (language, token, applicationId, status = "") =>
    http(
      `${base(language, applicationId)}/landing/submissions${
        status ? `?status=${encodeURIComponent(status)}` : ""
      }`,
      { token },
    ),
  analytics: (language, token, applicationId, query = "") =>
    http(
      `${base(language, applicationId)}/landing/analytics${
        query ? `?${query}` : ""
      }`,
      { token },
    ),
  updateSubmission: (language, token, applicationId, submissionId, body) =>
    http(
      `${base(language, applicationId)}/landing/submissions/${submissionId}`,
      { method: "PATCH", token, body },
    ),
  pages: (language, token, applicationId, signal) =>
    http(`${base(language, applicationId)}/landing/pages`, { token, signal }),
  createPage: (language, token, applicationId, body) =>
    http(`${base(language, applicationId)}/landing/pages`, {
      method: "POST",
      token,
      body,
    }),
  updatePage: (language, token, applicationId, pageId, body) =>
    http(`${base(language, applicationId)}/landing/pages/${pageId}`, {
      method: "PATCH",
      token,
      body,
    }),
  removePage: (language, token, applicationId, pageId, version) =>
    http(
      `${base(language, applicationId)}/landing/pages/${pageId}?version=${encodeURIComponent(version)}`,
      { method: "DELETE", token },
    ),
  components: (language, token, applicationId, pageId, signal) =>
    http(`${base(language, applicationId)}/pages/${pageId}/components`, {
      token,
      signal,
    }),
  createComponent: (language, token, applicationId, pageId, body) =>
    http(`${base(language, applicationId)}/pages/${pageId}/components`, {
      method: "POST",
      token,
      body,
    }),
  updateComponent: (
    language,
    token,
    applicationId,
    pageId,
    componentId,
    body,
  ) =>
    http(
      `${base(language, applicationId)}/pages/${pageId}/components/${componentId}`,
      { method: "PATCH", token, body },
    ),
  removeComponent: (
    language,
    token,
    applicationId,
    pageId,
    componentId,
    version,
  ) =>
    http(
      `${base(language, applicationId)}/pages/${pageId}/components/${componentId}?version=${encodeURIComponent(version)}`,
      { method: "DELETE", token },
    ),
  reorderComponents: (language, token, applicationId, pageId, body) =>
    http(`${base(language, applicationId)}/pages/${pageId}/components/layout`, {
      method: "PUT",
      token,
      body,
    }),
  previewBootstrap: (language, previewToken) =>
    http(`/${language}/preview/${previewToken}/landing/bootstrap`),
  previewPage: (language, previewToken, pageSlug) =>
    http(
      `/${language}/preview/${previewToken}/landing/pages/${encodeURIComponent(pageSlug)}`,
    ),
  publishedBootstrap: (language, token, applicationId) =>
    http(`${base(language, applicationId)}/runtime/landing/bootstrap`, {
      token,
    }),
  publishedPage: (language, token, applicationId, pageSlug) =>
    http(
      `${base(language, applicationId)}/runtime/landing/pages/${encodeURIComponent(pageSlug)}`,
      { token },
    ),
  submit: (language, token, applicationId, pageSlug, body) =>
    http(
      `${base(language, applicationId)}/runtime/landing/pages/${encodeURIComponent(pageSlug)}/submissions`,
      { method: "POST", token, body },
    ),
  track: (language, token, applicationId, pageSlug, body) =>
    http(
      `${base(language, applicationId)}/runtime/landing/pages/${encodeURIComponent(pageSlug)}/events`,
      { method: "POST", token, body },
    ),
  hostedBootstrap: (language, token) =>
    http(`/${language}/runtime/landing/bootstrap`, { token }),
  hostedPage: (language, token, pageSlug) =>
    http(
      `/${language}/runtime/landing/pages/${encodeURIComponent(pageSlug)}`,
      { token },
    ),
};
