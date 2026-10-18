import { http } from "@/services/http";

const base = (language, applicationId) =>
  `/${language}/applications/${applicationId}/capabilities`;

const appointmentBase = (language, applicationId) =>
  `/${language}/applications/${applicationId}/runtime/capabilities/scheduling.appointments`;

const withQuery = (path, query = {}) => {
  const params = new URLSearchParams(
    Object.entries(query).filter(([, value]) => value !== undefined && value !== ""),
  );
  const value = params.toString();
  return value ? `${path}?${value}` : path;
};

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
  appointmentProviders: (language, token, applicationId, panelId, signal) =>
    http(
      withQuery(`${appointmentBase(language, applicationId)}/providers`, {
        panelId,
      }),
      { token, signal },
    ),
  appointmentList: (language, token, applicationId, query, signal) =>
    http(
      withQuery(`${appointmentBase(language, applicationId)}/appointments`, query),
      { token, signal },
    ),
  appointmentSlots: (language, token, applicationId, query, signal) =>
    http(withQuery(`${appointmentBase(language, applicationId)}/slots`, query), {
      token,
      signal,
    }),
  appointmentCreateAvailability: (
    language,
    token,
    applicationId,
    panelId,
    body,
  ) =>
    http(
      withQuery(`${appointmentBase(language, applicationId)}/availability`, {
        panelId,
      }),
      { method: "POST", token, body },
    ),
  appointmentUpdateAvailability: (
    language,
    token,
    applicationId,
    availabilityId,
    panelId,
    body,
  ) =>
    http(
      withQuery(
        `${appointmentBase(language, applicationId)}/availability/${availabilityId}`,
        { panelId },
      ),
      { method: "PATCH", token, body },
    ),
  appointmentBook: (language, token, applicationId, panelId, body) =>
    http(
      withQuery(`${appointmentBase(language, applicationId)}/appointments`, {
        panelId,
      }),
      { method: "POST", token, body },
    ),
  appointmentReschedule: (
    language,
    token,
    applicationId,
    appointmentId,
    panelId,
    body,
  ) =>
    http(
      withQuery(
        `${appointmentBase(language, applicationId)}/appointments/${appointmentId}/reschedule`,
        { panelId },
      ),
      { method: "PATCH", token, body },
    ),
  appointmentTransition: (
    language,
    token,
    applicationId,
    appointmentId,
    panelId,
    body,
  ) =>
    http(
      withQuery(
        `${appointmentBase(language, applicationId)}/appointments/${appointmentId}/status`,
        { panelId },
      ),
      { method: "PATCH", token, body },
    ),
};
