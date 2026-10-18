import assert from "node:assert/strict";
import test from "node:test";
import {
  isAuthInvitationTokenValid,
  normalizeAuthReturnPath,
} from "./authReturnPath.js";

const token = "A".repeat(43);

test("normalizes local non-auth return paths", () => {
  assert.equal(
    normalizeAuthReturnPath("/studio/workspaces?team=workspace-1#members"),
    "/studio/workspaces?team=workspace-1#members",
  );
  assert.equal(
    normalizeAuthReturnPath({
      pathname: "/app/application-1",
      search: "?panel=main",
      hash: "#top",
    }),
    "/app/application-1?panel=main#top",
  );
});

test("allows only exact invitation routes with one valid token", () => {
  for (const route of ["application-invitation", "workspace-invitation"])
    assert.equal(
      normalizeAuthReturnPath(`/auth/${route}?token=${token}`),
      `/auth/${route}?token=${token}`,
    );

  for (const path of [
    "/auth/sign-in",
    "/auth/workspace-invitation",
    `/auth/workspace-invitation/?token=${token}`,
    `/auth/workspace-invitation?token=${"A".repeat(42)}`,
    `/auth/workspace-invitation?token=${token}&next=/studio`,
    `/auth/workspace-invitation?token=${token}&token=${token}`,
    `/auth/workspace-invitation?token=${token}#details`,
    `/studio/../auth/sign-in?token=${token}`,
  ])
    assert.equal(normalizeAuthReturnPath(path), null);
});

test("rejects external, protocol-relative, and malformed paths", () => {
  for (const path of [
    "https://attacker.example/studio",
    "//attacker.example/studio",
    "/\\attacker.example/studio",
    "studio/workspaces",
    "",
    null,
    undefined,
  ])
    assert.equal(normalizeAuthReturnPath(path), null);
});

test("validates the exact invitation token contract", () => {
  assert.equal(isAuthInvitationTokenValid(token), true);
  assert.equal(isAuthInvitationTokenValid(`${"a".repeat(20)}_${"Z".repeat(21)}-`), true);
  assert.equal(isAuthInvitationTokenValid("A".repeat(42)), false);
  assert.equal(isAuthInvitationTokenValid(`${"A".repeat(42)}=`), false);
  assert.equal(isAuthInvitationTokenValid(null), false);
});
