export const WORKSPACE_TEAM_ROLE = Object.freeze({
  ROOT: "ROOT",
  OWNER: "OWNER",
  ADMIN: "ADMIN",
  MEMBER: "MEMBER",
});

export const WORKSPACE_TEAM_ERROR_KIND = Object.freeze({
  STALE_VERSION: "STALE_VERSION",
  QUOTA: "QUOTA",
  RECENT_AUTH: "RECENT_AUTH",
  OTHER: "OTHER",
});

export const WORKSPACE_INVITATION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const MANAGER_ROLES = new Set([
  WORKSPACE_TEAM_ROLE.ROOT,
  WORKSPACE_TEAM_ROLE.OWNER,
  WORKSPACE_TEAM_ROLE.ADMIN,
]);
const ASSIGNABLE_ROLES = new Set([
  WORKSPACE_TEAM_ROLE.ADMIN,
  WORKSPACE_TEAM_ROLE.MEMBER,
]);
const STALE_VERSION_CODES = new Set([
  "WORKSPACE_MEMBERSHIP_VERSION_CONFLICT",
  "WORKSPACE_VERSION_CONFLICT",
]);

export function canManageTeam(actorRole) {
  return MANAGER_ROLES.has(actorRole);
}

export function canLeaveWorkspace({ membershipRole, currentMembership } = {}) {
  return (
    membershipRole === WORKSPACE_TEAM_ROLE.MEMBER &&
    currentMembership?.role === WORKSPACE_TEAM_ROLE.MEMBER &&
    validMembershipId(currentMembership.id) &&
    Number.isInteger(currentMembership.version) &&
    currentMembership.version >= 1
  );
}

export function canInviteRole(actorRole, invitedRole) {
  if (!ASSIGNABLE_ROLES.has(invitedRole)) return false;
  if (
    actorRole === WORKSPACE_TEAM_ROLE.ROOT ||
    actorRole === WORKSPACE_TEAM_ROLE.OWNER
  )
    return true;
  return (
    actorRole === WORKSPACE_TEAM_ROLE.ADMIN &&
    invitedRole === WORKSPACE_TEAM_ROLE.MEMBER
  );
}

export function canChangeMemberRole({
  actorRole,
  actorMembershipId,
  targetMembershipId,
  targetRole,
  nextRole,
} = {}) {
  if (!validMembershipId(targetMembershipId)) return false;
  if (!ASSIGNABLE_ROLES.has(targetRole)) return false;
  if (!ASSIGNABLE_ROLES.has(nextRole) || nextRole === targetRole) return false;
  if (
    actorRole !== WORKSPACE_TEAM_ROLE.ROOT &&
    !validMembershipId(actorMembershipId)
  )
    return false;
  if (sameMembership(actorMembershipId, targetMembershipId)) return false;
  return (
    actorRole === WORKSPACE_TEAM_ROLE.ROOT ||
    actorRole === WORKSPACE_TEAM_ROLE.OWNER
  );
}

export function canRemoveMember({
  actorRole,
  actorMembershipId,
  targetMembershipId,
  targetRole,
} = {}) {
  if (!validMembershipId(targetMembershipId)) return false;
  if (!isWorkspaceRole(targetRole)) return false;
  if (targetRole === WORKSPACE_TEAM_ROLE.OWNER) return false;

  if (actorRole === WORKSPACE_TEAM_ROLE.ROOT) return true;
  if (!validMembershipId(actorMembershipId)) return false;

  const isSelf = sameMembership(actorMembershipId, targetMembershipId);
  if (actorRole === WORKSPACE_TEAM_ROLE.OWNER) return !isSelf;
  if (actorRole === WORKSPACE_TEAM_ROLE.ADMIN)
    return !isSelf && targetRole === WORKSPACE_TEAM_ROLE.MEMBER;
  return (
    actorRole === WORKSPACE_TEAM_ROLE.MEMBER &&
    isSelf &&
    targetRole === WORKSPACE_TEAM_ROLE.MEMBER
  );
}

export function canTransferOwnership({
  actorRole,
  workspaceType,
  actorMembershipId,
  targetMembershipId,
  targetRole,
} = {}) {
  return (
    actorRole === WORKSPACE_TEAM_ROLE.OWNER &&
    workspaceType === "COMPANY" &&
    validMembershipId(actorMembershipId) &&
    validMembershipId(targetMembershipId) &&
    !sameMembership(actorMembershipId, targetMembershipId) &&
    ASSIGNABLE_ROLES.has(targetRole)
  );
}

export function isWorkspaceInvitationTokenValid(token) {
  return (
    typeof token === "string" && WORKSPACE_INVITATION_TOKEN_PATTERN.test(token)
  );
}

export function classifyWorkspaceTeamError(error) {
  const code = errorCode(error);
  if (STALE_VERSION_CODES.has(code))
    return WORKSPACE_TEAM_ERROR_KIND.STALE_VERSION;
  if (code === "TEAM_MEMBER_PLAN_LIMIT_REACHED")
    return WORKSPACE_TEAM_ERROR_KIND.QUOTA;
  if (code === "RECENT_AUTH_REQUIRED")
    return WORKSPACE_TEAM_ERROR_KIND.RECENT_AUTH;
  return WORKSPACE_TEAM_ERROR_KIND.OTHER;
}

export function isWorkspaceTeamStaleVersionError(error) {
  return (
    classifyWorkspaceTeamError(error) ===
    WORKSPACE_TEAM_ERROR_KIND.STALE_VERSION
  );
}

export function isWorkspaceTeamQuotaError(error) {
  return classifyWorkspaceTeamError(error) === WORKSPACE_TEAM_ERROR_KIND.QUOTA;
}

export function isWorkspaceTeamRecentAuthError(error) {
  return (
    classifyWorkspaceTeamError(error) ===
    WORKSPACE_TEAM_ERROR_KIND.RECENT_AUTH
  );
}

function isWorkspaceRole(role) {
  return Object.values(WORKSPACE_TEAM_ROLE).includes(role);
}

function validMembershipId(value) {
  return typeof value === "string" && value.length > 0;
}

function sameMembership(actorMembershipId, targetMembershipId) {
  return (
    validMembershipId(actorMembershipId) &&
    validMembershipId(targetMembershipId) &&
    actorMembershipId === targetMembershipId
  );
}

function errorCode(error) {
  if (typeof error?.code === "string") return error.code;
  if (typeof error?.payload?.code === "string") return error.payload.code;
  return null;
}
