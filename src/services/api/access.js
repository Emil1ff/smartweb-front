import { http } from "@/services/http";

const base = (language, applicationId) => `/${language}/applications/${applicationId}`;

export const applicationAccessApi = {
  registrationInfo: (language, applicationId) => http(`${base(language, applicationId)}/registration`),
  updateRegistration: (language, token, applicationId, body) =>
    http(`${base(language, applicationId)}/registration`, {
      method: "PATCH",
      token,
      body,
    }),
  register: (language, applicationId, body) => http(`${base(language, applicationId)}/registration`, { method: "POST", body }),
  join: (language, token, applicationId) => http(`${base(language, applicationId)}/registration/join`, { method: "POST", token }),
  me: (language, token, applicationId, signal) =>
    http(`${base(language, applicationId)}/access/me`, { token, signal }),
  members: (language, token, applicationId, signal) =>
    http(`${base(language, applicationId)}/members`, { token, signal }),
  updateMember: (language, token, applicationId, membershipId, body) => http(`${base(language, applicationId)}/members/${membershipId}`, { method: "PATCH", token, body }),
  removeMember: (language, token, applicationId, membershipId) => http(`${base(language, applicationId)}/members/${membershipId}`, { method: "DELETE", token }),
  invitations: (language, token, applicationId, signal) =>
    http(`${base(language, applicationId)}/invitations`, { token, signal }),
  invite: (language, token, applicationId, body) => http(`${base(language, applicationId)}/invitations`, { method: "POST", token, body }),
  revokeInvitation: (language, token, applicationId, invitationId) => http(`${base(language, applicationId)}/invitations/${invitationId}`, { method: "DELETE", token }),
  acceptInvitation: (language, token, body) => http(`/${language}/application-invitations/accept`, { method: "POST", token, body }),
  previewMode: (language, token, applicationId, body) => http(`${base(language, applicationId)}/access-mode/preview`, { method: "POST", token, body }),
  changeMode: (language, token, applicationId, body) => http(`${base(language, applicationId)}/access-mode`, { method: "POST", token, body }),
  permissions: (language, token, applicationId, signal) =>
    http(`${base(language, applicationId)}/permissions`, { token, signal }),
  roles: (language, token, applicationId, signal) =>
    http(`${base(language, applicationId)}/roles`, { token, signal }),
  createRole: (language, token, applicationId, body) => http(`${base(language, applicationId)}/roles`, { method: "POST", token, body }),
  updateRole: (language, token, applicationId, roleId, body) => http(`${base(language, applicationId)}/roles/${roleId}`, { method: "PATCH", token, body }),
  removeRole: (language, token, applicationId, roleId) => http(`${base(language, applicationId)}/roles/${roleId}`, { method: "DELETE", token }),
  replaceRolePermissions: (language, token, applicationId, roleId, body) => http(`${base(language, applicationId)}/roles/${roleId}/permissions`, { method: "PUT", token, body }),
  replaceMemberRoles: (language, token, applicationId, membershipId, body) => http(`${base(language, applicationId)}/members/${membershipId}/roles`, { method: "PUT", token, body }),
};
