import { http } from "@/services/http";

export const platformCapabilitiesApi = {
  list: (language, token) =>
    http(`/${language}/platform/capabilities`, { token }),
  upsert: (language, token, key, body) =>
    http(`/${language}/platform/capabilities/${encodeURIComponent(key)}`, {
      method: "PUT",
      token,
      body,
    }),
  enable: (language, token, key, body) =>
    http(
      `/${language}/platform/capabilities/${encodeURIComponent(key)}/enable`,
      { method: "POST", token, body },
    ),
  disable: (language, token, key, body) =>
    http(
      `/${language}/platform/capabilities/${encodeURIComponent(key)}/disable`,
      { method: "POST", token, body },
    ),
};
