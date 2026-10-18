import assert from "node:assert/strict";
import test from "node:test";
import {
  WORKSPACE_TEAM_ERROR_KIND,
  canChangeMemberRole,
  canInviteRole,
  canLeaveWorkspace,
  canManageTeam,
  canRemoveMember,
  canTransferOwnership,
  classifyWorkspaceTeamError,
  isWorkspaceInvitationTokenValid,
  isWorkspaceTeamQuotaError,
  isWorkspaceTeamRecentAuthError,
  isWorkspaceTeamStaleVersionError,
} from "./workspaceTeamPolicy.js";

const ROLES = ["ROOT", "OWNER", "ADMIN", "MEMBER"];

test("exposes team management only to root, owner, and admin", () => {
  assert.deepEqual(
    Object.fromEntries(ROLES.map((role) => [role, canManageTeam(role)])),
    { ROOT: true, OWNER: true, ADMIN: true, MEMBER: false },
  );
  for (const role of [undefined, null, "", "owner", "PLATFORM_ADMIN"])
    assert.equal(canManageTeam(role), false);
});

test("exposes self-leave only for a complete current MEMBER membership", () => {
  const currentMembership = {
    id: "membership-1",
    role: "MEMBER",
    version: 3,
  };
  assert.equal(
    canLeaveWorkspace({ membershipRole: "MEMBER", currentMembership }),
    true,
  );
  for (const input of [
    { membershipRole: "ADMIN", currentMembership },
    { membershipRole: "ROOT", currentMembership },
    {
      membershipRole: "MEMBER",
      currentMembership: { ...currentMembership, role: "ADMIN" },
    },
    {
      membershipRole: "MEMBER",
      currentMembership: { ...currentMembership, id: "" },
    },
    {
      membershipRole: "MEMBER",
      currentMembership: { ...currentMembership, version: undefined },
    },
    {
      membershipRole: "MEMBER",
      currentMembership: { ...currentMembership, version: 0 },
    },
    undefined,
  ])
    assert.equal(canLeaveWorkspace(input), false);
});

test("applies the invitation role matrix without accepting owner grants", () => {
  const actual = Object.fromEntries(
    ROLES.map((actorRole) => [
      actorRole,
      Object.fromEntries(
        ["OWNER", "ADMIN", "MEMBER"].map((invitedRole) => [
          invitedRole,
          canInviteRole(actorRole, invitedRole),
        ]),
      ),
    ]),
  );
  assert.deepEqual(actual, {
    ROOT: { OWNER: false, ADMIN: true, MEMBER: true },
    OWNER: { OWNER: false, ADMIN: true, MEMBER: true },
    ADMIN: { OWNER: false, ADMIN: false, MEMBER: true },
    MEMBER: { OWNER: false, ADMIN: false, MEMBER: false },
  });
  assert.equal(canInviteRole("OWNER", "member"), false);
  assert.equal(canInviteRole("UNKNOWN", "MEMBER"), false);
});

test("lets only root or owner make a real non-owner role change", () => {
  for (const actorRole of ["ROOT", "OWNER"]) {
    assert.equal(
      canChangeMemberRole({
        actorRole,
        actorMembershipId: actorRole === "ROOT" ? undefined : "actor",
        targetMembershipId: "target",
        targetRole: "MEMBER",
        nextRole: "ADMIN",
      }),
      true,
    );
    assert.equal(
      canChangeMemberRole({
        actorRole,
        actorMembershipId: actorRole === "ROOT" ? undefined : "actor",
        targetMembershipId: "target",
        targetRole: "ADMIN",
        nextRole: "MEMBER",
      }),
      true,
    );
  }

  for (const actorRole of ["ADMIN", "MEMBER"])
    assert.equal(
      canChangeMemberRole({
        actorRole,
        actorMembershipId: "actor",
        targetMembershipId: "target",
        targetRole: "MEMBER",
        nextRole: "ADMIN",
      }),
      false,
    );
});

test("fails role changes closed for owners, self, no-ops, and incomplete state", () => {
  const base = {
    actorRole: "OWNER",
    actorMembershipId: "actor",
    targetMembershipId: "target",
    targetRole: "MEMBER",
    nextRole: "ADMIN",
  };
  assert.equal(
    canChangeMemberRole({ ...base, targetRole: "OWNER" }),
    false,
  );
  assert.equal(
    canChangeMemberRole({ ...base, nextRole: "MEMBER" }),
    false,
  );
  assert.equal(
    canChangeMemberRole({ ...base, targetMembershipId: "actor" }),
    false,
  );
  assert.equal(
    canChangeMemberRole({ ...base, actorMembershipId: undefined }),
    false,
  );
  assert.equal(
    canChangeMemberRole({ ...base, targetMembershipId: "" }),
    false,
  );
  assert.equal(
    canChangeMemberRole({ ...base, nextRole: "ROOT" }),
    false,
  );
  assert.equal(canChangeMemberRole(), false);
});

test("enforces removal hierarchy, self-leave, and owner protection", () => {
  const remove = (actorRole, targetRole, targetMembershipId = "target") =>
    canRemoveMember({
      actorRole,
      actorMembershipId: actorRole === "ROOT" ? undefined : "actor",
      targetMembershipId,
      targetRole,
    });

  assert.equal(remove("ROOT", "ADMIN"), true);
  assert.equal(remove("ROOT", "MEMBER"), true);
  assert.equal(remove("OWNER", "ADMIN"), true);
  assert.equal(remove("OWNER", "MEMBER"), true);
  assert.equal(remove("ADMIN", "MEMBER"), true);

  assert.equal(remove("ROOT", "OWNER"), false);
  assert.equal(remove("OWNER", "OWNER", "actor"), false);
  assert.equal(remove("ADMIN", "ADMIN"), false);
  assert.equal(remove("ADMIN", "OWNER"), false);
  assert.equal(remove("ADMIN", "MEMBER", "actor"), false);
  assert.equal(remove("MEMBER", "MEMBER"), false);
  assert.equal(remove("MEMBER", "MEMBER", "actor"), true);
});

test("fails removal closed when actor, target, or role authority is incomplete", () => {
  assert.equal(
    canRemoveMember({
      actorRole: "OWNER",
      targetMembershipId: "target",
      targetRole: "MEMBER",
    }),
    false,
  );
  assert.equal(
    canRemoveMember({
      actorRole: "ROOT",
      targetMembershipId: "",
      targetRole: "MEMBER",
    }),
    false,
  );
  assert.equal(
    canRemoveMember({
      actorRole: "UNKNOWN",
      actorMembershipId: "actor",
      targetMembershipId: "target",
      targetRole: "MEMBER",
    }),
    false,
  );
  assert.equal(canRemoveMember(), false);
});

test("allows ownership transfer only from a company owner to another member", () => {
  const base = {
    actorRole: "OWNER",
    workspaceType: "COMPANY",
    actorMembershipId: "owner",
    targetMembershipId: "target",
    targetRole: "MEMBER",
  };
  assert.equal(canTransferOwnership(base), true);
  assert.equal(canTransferOwnership({ ...base, targetRole: "ADMIN" }), true);

  assert.equal(canTransferOwnership({ ...base, actorRole: "ROOT" }), false);
  assert.equal(canTransferOwnership({ ...base, actorRole: "ADMIN" }), false);
  assert.equal(
    canTransferOwnership({ ...base, workspaceType: "PERSONAL" }),
    false,
  );
  assert.equal(
    canTransferOwnership({ ...base, targetMembershipId: "owner" }),
    false,
  );
  assert.equal(canTransferOwnership({ ...base, targetRole: "OWNER" }), false);
  assert.equal(
    canTransferOwnership({ ...base, actorMembershipId: undefined }),
    false,
  );
  assert.equal(canTransferOwnership(), false);
});

test("validates the exact 32-byte base64url invitation token contract", () => {
  assert.equal(isWorkspaceInvitationTokenValid("A".repeat(43)), true);
  assert.equal(
    isWorkspaceInvitationTokenValid(`${"a".repeat(20)}_${"Z".repeat(21)}-`),
    true,
  );

  for (const token of [
    "A".repeat(42),
    "A".repeat(44),
    `${"A".repeat(42)}=`,
    `${"A".repeat(42)}+`,
    ` ${"A".repeat(43)}`,
    "",
    null,
    undefined,
    123,
  ])
    assert.equal(isWorkspaceInvitationTokenValid(token), false);
});

test("classifies optimistic, quota, and recent-auth failures by stable code", () => {
  assert.equal(
    classifyWorkspaceTeamError({
      code: "WORKSPACE_MEMBERSHIP_VERSION_CONFLICT",
    }),
    WORKSPACE_TEAM_ERROR_KIND.STALE_VERSION,
  );
  assert.equal(
    classifyWorkspaceTeamError({ payload: { code: "WORKSPACE_VERSION_CONFLICT" } }),
    WORKSPACE_TEAM_ERROR_KIND.STALE_VERSION,
  );
  assert.equal(
    classifyWorkspaceTeamError({ code: "TEAM_MEMBER_PLAN_LIMIT_REACHED" }),
    WORKSPACE_TEAM_ERROR_KIND.QUOTA,
  );
  assert.equal(
    classifyWorkspaceTeamError({ code: "RECENT_AUTH_REQUIRED" }),
    WORKSPACE_TEAM_ERROR_KIND.RECENT_AUTH,
  );
  assert.equal(
    classifyWorkspaceTeamError({ code: "WORKSPACE_ROLE_HIERARCHY_VIOLATION" }),
    WORKSPACE_TEAM_ERROR_KIND.OTHER,
  );
  assert.equal(classifyWorkspaceTeamError(null), WORKSPACE_TEAM_ERROR_KIND.OTHER);

  assert.equal(
    isWorkspaceTeamStaleVersionError({
      code: "WORKSPACE_MEMBERSHIP_VERSION_CONFLICT",
    }),
    true,
  );
  assert.equal(
    isWorkspaceTeamQuotaError({ code: "TEAM_MEMBER_PLAN_LIMIT_REACHED" }),
    true,
  );
  assert.equal(
    isWorkspaceTeamRecentAuthError({ code: "RECENT_AUTH_REQUIRED" }),
    true,
  );
  assert.equal(isWorkspaceTeamStaleVersionError({ status: 409 }), false);
});
