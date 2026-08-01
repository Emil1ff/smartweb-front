import { http } from "@/services/http";

const base = (language, applicationId) =>
  `/${language}/applications/${applicationId}/capabilities`;

export const capabilitiesApi = {
  catalog: (language, token, signal) =>
    http(`/${language}/capabilities/catalog`, { token, signal }),
  list: (language, token, applicationId, signal) =>
    http(base(language, applicationId), { token, signal }),
  install: (language, token, applicationId, body) =>
    http(base(language, applicationId), { method: "POST", token, body }),
  update: (language, token, applicationId, capabilityId, body) =>
    http(`${base(language, applicationId)}/${capabilityId}`, {
      method: "PATCH",
      token,
      body,
    }),
  activate: (language, token, applicationId, capabilityId, body) =>
    http(`${base(language, applicationId)}/${capabilityId}/activate`, {
      method: "POST",
      token,
      body,
    }),
  suspend: (language, token, applicationId, capabilityId, body) =>
    http(`${base(language, applicationId)}/${capabilityId}/suspend`, {
      method: "POST",
      token,
      body,
    }),
  uninstallPreview: (language, token, applicationId, capabilityId, body) =>
    http(`${base(language, applicationId)}/${capabilityId}/uninstall-preview`, {
      method: "POST",
      token,
      body,
    }),
  uninstall: (language, token, applicationId, capabilityId, body) =>
    http(`${base(language, applicationId)}/${capabilityId}`, {
      method: "DELETE",
      token,
      body,
    }),
  exportRecords: (language, token, applicationId, body) =>
    http(
      `/${language}/applications/${applicationId}/runtime/capabilities/analytics.reports-export/export`,
      { method: "POST", token, body },
    ),
};
