import { http } from "@/services/http";

export const platformMarketingApi = {
  publicPage: (language, signal) =>
    http(`/${language}/platform/marketing`, { signal }),
  adminPage: (language, token) =>
    http(`/${language}/platform/marketing/admin`, { token }),
  update: (language, token, body) =>
    http(`/${language}/platform/marketing/admin`, {
      method: "PUT",
      token,
      body,
    }),
};
