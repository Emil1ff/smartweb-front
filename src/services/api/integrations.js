import { http } from "@/services/http";

export const platformIntegrationsApi = {
  list: (language, token) =>
    http(`/${language}/platform/integrations`, { token }),
  save: (language, token, kind, body) =>
    http(`/${language}/platform/integrations/${kind}`, {
      method: "PUT",
      token,
      body,
    }),
  test: (language, token, kind, body) =>
    http(`/${language}/platform/integrations/${kind}/test`, {
      method: "POST",
      token,
      body,
    }),
  activate: (language, token, kind, version) =>
    http(`/${language}/platform/integrations/${kind}/activate`, {
      method: "POST",
      token,
      body: { version },
    }),
  disable: (language, token, kind, version) =>
    http(`/${language}/platform/integrations/${kind}/disable`, {
      method: "POST",
      token,
      body: { version },
    }),
};
