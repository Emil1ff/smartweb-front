import { http } from "@/services/http";

const base = (language, applicationId) =>
  `/${language}/applications/${applicationId}/smartcare`;

export const smartCareApi = {
  me: (language, token, applicationId, signal) =>
    http(`${base(language, applicationId)}/me`, { token, signal }),
  directory: (language, token, applicationId, signal) =>
    http(`${base(language, applicationId)}/directory`, { token, signal }),
  savePatient: (language, token, applicationId, membershipId, body) =>
    http(`${base(language, applicationId)}/patients/${membershipId}`, {
      method: "PUT",
      token,
      body,
    }),
  savePractitioner: (
    language,
    token,
    applicationId,
    membershipId,
    body,
  ) =>
    http(`${base(language, applicationId)}/practitioners/${membershipId}`, {
      method: "PUT",
      token,
      body,
    }),
  assign: (language, token, applicationId, body) =>
    http(`${base(language, applicationId)}/care-team`, {
      method: "POST",
      token,
      body,
    }),
  endAssignment: (
    language,
    token,
    applicationId,
    assignmentId,
    body,
  ) =>
    http(`${base(language, applicationId)}/care-team/${assignmentId}/end`, {
      method: "PATCH",
      token,
      body,
    }),
};
