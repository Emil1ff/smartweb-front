import { http } from "@/services/http";

const base = (language) => `/${language}/workspaces`;

export const workspaceApi = {
  list: (
    language,
    token,
    { includeDeleted = false, deletedOnly = false, signal } = {},
  ) => {
    const query = new URLSearchParams({
      includeDeleted: String(Boolean(includeDeleted)),
      deletedOnly: String(Boolean(deletedOnly)),
    });
    return http(`${base(language)}?${query}`, { token, signal });
  },
  get: (language, token, workspaceId, signal) =>
    http(`${base(language)}/${workspaceId}`, { token, signal }),
  create: (language, token, body) =>
    http(base(language), { method: "POST", token, body }),
  update: (language, token, workspaceId, body) =>
    http(`${base(language)}/${workspaceId}`, {
      method: "PATCH",
      token,
      body,
    }),
  remove: (language, token, workspaceId) =>
    http(`${base(language)}/${workspaceId}`, { method: "DELETE", token }),
  restore: (language, token, workspaceId) =>
    http(`${base(language)}/${workspaceId}/restore`, {
      method: "POST",
      token,
    }),
  members: (language, token, workspaceId, signal) =>
    http(`${base(language)}/${workspaceId}/members`, { token, signal }),
  invitations: (language, token, workspaceId, signal) =>
    http(`${base(language)}/${workspaceId}/invitations`, { token, signal }),
  invite: (language, token, workspaceId, body) =>
    http(`${base(language)}/${workspaceId}/invitations`, {
      method: "POST",
      token,
      body,
    }),
  revokeInvitation: (
    language,
    token,
    workspaceId,
    invitationId,
  ) =>
    http(
      `${base(language)}/${workspaceId}/invitations/${invitationId}`,
      { method: "DELETE", token },
    ),
  acceptInvitation: (language, token, body) =>
    http(`/${language}/workspace-invitations/accept`, {
      method: "POST",
      token,
      body,
    }),
  updateMember: (
    language,
    token,
    workspaceId,
    membershipId,
    body,
  ) =>
    http(`${base(language)}/${workspaceId}/members/${membershipId}`, {
      method: "PATCH",
      token,
      body,
    }),
  removeMember: (
    language,
    token,
    workspaceId,
    membershipId,
    body,
  ) =>
    http(`${base(language)}/${workspaceId}/members/${membershipId}`, {
      method: "DELETE",
      token,
      body,
    }),
  transferOwnership: (language, token, workspaceId, body) =>
    http(`${base(language)}/${workspaceId}/transfer-ownership`, {
      method: "POST",
      token,
      body,
    }),
};
