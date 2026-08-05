import { http } from "@/services/http";

const base = (language, applicationId) =>
  `/${language}/applications/${applicationId}/ai-builder`;

export const aiBuilderApi = {
  sessions: (language, token, applicationId) =>
    http(`${base(language, applicationId)}/sessions`, { token }),
  createSession: (language, token, applicationId, body = {}) =>
    http(`${base(language, applicationId)}/sessions`, {
      method: "POST",
      token,
      body,
    }),
  session: (language, token, applicationId, sessionId) =>
    http(`${base(language, applicationId)}/sessions/${sessionId}`, { token }),
  sendMessage: (language, token, applicationId, sessionId, message) =>
    http(`${base(language, applicationId)}/sessions/${sessionId}/messages`, {
      method: "POST",
      token,
      body: { message },
    }),
  plan: (language, token, applicationId, sessionId, planId) =>
    http(
      `${base(language, applicationId)}/sessions/${sessionId}/plans/${planId}`,
      { token },
    ),
  applyPlan: (
    language,
    token,
    applicationId,
    sessionId,
    planId,
    body,
  ) =>
    http(
      `${base(language, applicationId)}/sessions/${sessionId}/plans/${planId}/apply`,
      { method: "POST", token, body },
    ),
};
