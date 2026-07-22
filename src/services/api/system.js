import { http } from "@/services/http";

const base = (language, applicationId) => `/${language}/applications/${applicationId}/system`;

export const applicationSystemApi = {
  profile: (language, token, applicationId) => http(`${base(language, applicationId)}/profile`, { token }),
  updateProfile: (language, token, applicationId, body) => http(`${base(language, applicationId)}/profile`, { method: "PATCH", token, body }),
  preferences: (language, token, applicationId) => http(`${base(language, applicationId)}/preferences`, { token }),
  updatePreferences: (language, token, applicationId, body) => http(`${base(language, applicationId)}/preferences`, { method: "PATCH", token, body }),
  settings: (language, token, applicationId) => http(`${base(language, applicationId)}/settings`, { token }),
  updateSettings: (language, token, applicationId, body) => http(`${base(language, applicationId)}/settings`, { method: "PATCH", token, body }),
  notifications: (language, token, applicationId, query = "") => http(`${base(language, applicationId)}/notifications${query ? `?${query}` : ""}`, { token }),
  markNotificationRead: (language, token, applicationId, recipientId) => http(`${base(language, applicationId)}/notifications/${recipientId}/read`, { method: "PATCH", token }),
  markAllNotificationsRead: (language, token, applicationId) => http(`${base(language, applicationId)}/notifications/read-all`, { method: "POST", token }),
  sendNotification: (language, token, applicationId, body) => http(`${base(language, applicationId)}/notifications/send`, { method: "POST", token, body }),
  audit: (language, token, applicationId, query = "") => http(`${base(language, applicationId)}/audit${query ? `?${query}` : ""}`, { token }),
};
