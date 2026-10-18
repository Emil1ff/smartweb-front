import {
  AlertCircle,
  ArrowRightLeft,
  LoaderCircle,
  MailPlus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserMinus,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import {
  canChangeMemberRole,
  canInviteRole,
  canRemoveMember,
  canTransferOwnership,
  isWorkspaceTeamQuotaError,
  isWorkspaceTeamRecentAuthError,
  isWorkspaceTeamStaleVersionError,
} from "@/features/workspaceTeam/workspaceTeamPolicy";
import {
  fetchWorkspaceTeam,
  inviteWorkspaceMember,
  removeWorkspaceMember,
  revokeWorkspaceInvitation,
  transferWorkspaceOwnership,
  updateWorkspaceMemberRole,
} from "@/store/slices/workspacesSlice";

const EMPTY_ITEMS = Object.freeze([]);
const EMPTY_TEAM = Object.freeze({
  members: EMPTY_ITEMS,
  invitations: EMPTY_ITEMS,
  status: "idle",
  mutationStatus: "idle",
  error: null,
});

const ERROR_KEYS = {
  WORKSPACE_MEMBER_EXISTS: "workspaceTeam.errors.memberExists",
  TEAM_MEMBER_PLAN_LIMIT_REACHED: "workspaceTeam.errors.quota",
  WORKSPACE_PLAN_LIMIT_REACHED: "workspaceTeam.errors.quota",
  WORKSPACE_MEMBERSHIP_VERSION_CONFLICT: "workspaceTeam.errors.stale",
  WORKSPACE_MEMBER_NOT_FOUND: "workspaceTeam.errors.stale",
  WORKSPACE_INVITATION_NOT_FOUND: "workspaceTeam.errors.invitationMissing",
  WORKSPACE_INVITATION_ALREADY_USED: "workspaceTeam.errors.stale",
  WORKSPACE_ROLE_HIERARCHY_VIOLATION:
    "workspaceTeam.errors.roleHierarchy",
  WORKSPACE_LAST_OWNER_PROTECTED: "workspaceTeam.errors.ownerProtected",
  WORKSPACE_OWNER_TRANSFER_REQUIRED:
    "workspaceTeam.errors.ownerTransferRequired",
  PERSONAL_WORKSPACE_OWNERSHIP_IMMUTABLE:
    "workspaceTeam.errors.personalOwnership",
  RECENT_AUTH_REQUIRED: "workspaceTeam.errors.recentAuth",
};

export function WorkspaceTeamModal({
  workspace,
  onClose,
  onPlanUpgrade,
  onReauthenticate,
}) {
  const dispatch = useDispatch();
  const { t, i18n } = useTranslation();
  const actor = useSelector((state) => state.auth.user);
  const team = useSelector(
    (state) => state.workspaces.teamByWorkspace?.[workspace.id] ?? EMPTY_TEAM,
  );
  const members = team.members ?? EMPTY_ITEMS;
  const invitations = team.invitations ?? EMPTY_ITEMS;
  const [invite, setInvite] = useState({
    email: "",
    role: "MEMBER",
    expiresInHours: 72,
  });
  const [roleDrafts, setRoleDrafts] = useState({});
  const [busyAction, setBusyAction] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [confirmation, setConfirmation] = useState(null);

  const actorRole = workspace.membershipRole;
  const actorMembership = resolveActorMembership(
    workspace.currentMembership,
    members,
    actor?.id,
  );
  const actorMembershipId = actorMembership?.id;
  const transferActorRole =
    actorRole === "ROOT" && actorMembership?.role === "OWNER"
      ? "OWNER"
      : actorRole;
  const inviteRoles = ["MEMBER", "ADMIN"].filter((role) =>
    canInviteRole(actorRole, role),
  );
  const pendingInvitations = useMemo(
    () => invitations.filter((item) => effectiveStatus(item) === "PENDING"),
    [invitations],
  );
  const busy =
    Boolean(busyAction) ||
    team.mutationStatus === "loading" ||
    team.status === "loading";

  useEffect(() => {
    dispatch(fetchWorkspaceTeam({ workspaceId: workspace.id }));
  }, [dispatch, i18n.resolvedLanguage, workspace.id]);

  async function refresh() {
    setFeedback(null);
    await dispatch(fetchWorkspaceTeam({ workspaceId: workspace.id }));
  }

  async function submitInvite(event) {
    event.preventDefault();
    if (busy) return;
    const email = invite.email.trim().toLocaleLowerCase("en-US");
    if (!validEmail(email)) {
      setFeedback({ tone: "error", key: "workspaceTeam.errors.invalidEmail" });
      return;
    }
    const expiresInHours = Number(invite.expiresInHours);
    if (
      !Number.isInteger(expiresInHours) ||
      expiresInHours < 1 ||
      expiresInHours > 168
    ) {
      setFeedback({ tone: "error", key: "workspaceTeam.invite.expiryHelp" });
      return;
    }

    await runMutation(
      "invite",
      inviteWorkspaceMember({
        workspaceId: workspace.id,
        input: {
          email,
          role: invite.role,
          expiresInHours,
        },
      }),
      { key: "workspaceTeam.feedback.invited", values: { email } },
      () =>
        setInvite({ email: "", role: "MEMBER", expiresInHours: 72 }),
    );
  }

  async function saveRole(member) {
    const role = roleDrafts[member.id];
    if (!role || role === member.role || busy) return;
    await runMutation(
      `role:${member.id}`,
      updateWorkspaceMemberRole({
        workspaceId: workspace.id,
        membershipId: member.id,
        role,
        version: member.version,
      }),
      { key: "workspaceTeam.feedback.roleUpdated" },
      () =>
        setRoleDrafts((current) => {
          const next = { ...current };
          delete next[member.id];
          return next;
        }),
    );
  }

  async function revokeInvitation(invitation) {
    if (busy) return;
    await runMutation(
      `revoke:${invitation.id}`,
      revokeWorkspaceInvitation({
        workspaceId: workspace.id,
        invitationId: invitation.id,
      }),
      { key: "workspaceTeam.feedback.invitationRevoked" },
    );
  }

  async function confirmAction() {
    if (!confirmation || busy) return;
    const member = confirmation.member;
    if (confirmation.type === "remove") {
      await runMutation(
        `remove:${member.id}`,
        removeWorkspaceMember({
          workspaceId: workspace.id,
          membershipId: member.id,
          version: member.version,
        }),
        { key: "workspaceTeam.feedback.memberRemoved" },
        () => setConfirmation(null),
      );
      return;
    }

    await runMutation(
      `transfer:${member.id}`,
      transferWorkspaceOwnership({
        workspaceId: workspace.id,
        targetMembershipId: member.id,
        targetVersion: member.version,
      }),
      { key: "workspaceTeam.feedback.ownershipTransferred" },
      () => {
        setConfirmation(null);
        setInvite((current) => ({ ...current, role: "MEMBER" }));
      },
    );
  }

  async function runMutation(actionName, action, success, afterSuccess) {
    setBusyAction(actionName);
    setFeedback(null);
    try {
      await dispatch(action).unwrap();
      afterSuccess?.();
      setFeedback({ tone: "success", ...success });
    } catch (requestError) {
      const code = requestError?.code;
      const quotaError = isWorkspaceTeamQuotaError(requestError);
      const recentAuthError = isWorkspaceTeamRecentAuthError(requestError);
      const staleVersionError = isWorkspaceTeamStaleVersionError(requestError);
      setConfirmation(null);
      setFeedback({
        tone: "error",
        key: ERROR_KEYS[code] ?? "workspaceTeam.errors.generic",
        action:
          quotaError || code === "WORKSPACE_PLAN_LIMIT_REACHED"
            ? "upgrade"
            : recentAuthError
              ? "reauthenticate"
              : undefined,
      });
      if (staleVersionError) {
        setRoleDrafts({});
        await dispatch(fetchWorkspaceTeam({ workspaceId: workspace.id }));
      } else if (
        code === "WORKSPACE_MEMBER_NOT_FOUND" ||
        code === "WORKSPACE_INVITATION_NOT_FOUND" ||
        code === "WORKSPACE_INVITATION_ALREADY_USED"
      ) {
        await dispatch(fetchWorkspaceTeam({ workspaceId: workspace.id }));
      }
    } finally {
      setBusyAction("");
    }
  }

  if (confirmation) {
    const memberName = displayName(confirmation.member);
    const transferring = confirmation.type === "transfer";
    const titleKey = transferring
      ? "workspaceTeam.confirm.transferTitle"
      : "workspaceTeam.confirm.removeTitle";
    const descriptionKey = transferring
      ? "workspaceTeam.confirm.transferDescription"
      : "workspaceTeam.confirm.removeDescription";
    return (
      <Modal
        description={t(descriptionKey, { name: memberName })}
        onClose={onClose}
        size="wide"
        title={t(titleKey)}
      >
        <div className="space-y-5 p-6">
          <div
            aria-live="assertive"
            className={`rounded-2xl border p-5 ${
              transferring
                ? "border-amber-200 bg-amber-50"
                : "border-red-200 bg-red-50"
            }`}
          >
            <div className="flex items-start gap-3">
              {transferring ? (
                <ArrowRightLeft className="mt-0.5 size-5 shrink-0 text-amber-700" />
              ) : (
                <UserMinus className="mt-0.5 size-5 shrink-0 text-red-700" />
              )}
              <div>
                <p
                  className={`text-sm font-semibold leading-6 ${
                    transferring ? "text-amber-950" : "text-red-950"
                  }`}
                >
                  {t(
                    transferring
                      ? "workspaceTeam.confirm.transferWarning"
                      : "workspaceTeam.confirm.removeWarning",
                  )}
                </p>
              </div>
            </div>
          </div>

          {feedback && <Feedback feedback={feedback} t={t} />}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <Button
              className="w-full sm:w-auto"
              disabled={busy}
              onClick={() => setConfirmation(null)}
              variant="secondary"
            >
              {t("workspaceTeam.confirm.cancel")}
            </Button>
            <Button
              autoFocus
              className="w-full sm:w-auto"
              disabled={busy}
              onClick={confirmAction}
              variant={transferring ? "primary" : "danger"}
            >
              {busy && <LoaderCircle className="size-4 animate-spin" />}
              {t(
                transferring
                  ? "workspaceTeam.confirm.transferAction"
                  : "workspaceTeam.confirm.removeAction",
              )}
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      description={t("workspaceTeam.description")}
      onClose={onClose}
      size="extraWide"
      title={t("workspaceTeam.title", { name: workspace.name })}
    >
      <div className="space-y-6 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <SummaryBadge
              icon={Users}
              label={t("workspaceTeam.summary.members", {
                count: members.length,
              })}
            />
            <SummaryBadge
              icon={MailPlus}
              label={t("workspaceTeam.summary.pending", {
                count: pendingInvitations.length,
              })}
            />
          </div>
          <Button
            disabled={busy || team.status === "loading"}
            onClick={refresh}
            variant="secondary"
          >
            <RefreshCw
              className={`size-4 ${team.status === "loading" ? "animate-spin" : ""}`}
            />
            {t("workspaceTeam.refresh")}
          </Button>
        </div>

        {feedback && (
          <Feedback
            feedback={feedback}
            onPlanUpgrade={() => onPlanUpgrade?.({ workspace })}
            onReauthenticate={() => onReauthenticate?.({ workspace })}
            t={t}
          />
        )}

        {team.status === "failed" && members.length > 0 && (
          <Feedback
            feedback={{ tone: "error", key: "workspaceTeam.loadError" }}
            t={t}
          />
        )}

        {(team.status === "idle" || team.status === "loading") &&
        members.length === 0 ? (
          <div
            aria-live="polite"
            className="grid min-h-56 place-items-center rounded-2xl border border-slate-200 bg-slate-50"
          >
            <div className="text-center text-slate-500">
              <LoaderCircle className="mx-auto size-7 animate-spin" />
              <p className="mt-3 text-sm font-semibold">
                {t("workspaceTeam.loading")}
              </p>
            </div>
          </div>
        ) : team.status === "failed" && members.length === 0 ? (
          <div
            className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center"
            role="alert"
          >
            <AlertCircle className="mx-auto size-7 text-red-600" />
            <p className="mt-3 text-sm font-semibold text-red-800">
              {t("workspaceTeam.loadError")}
            </p>
            <Button className="mt-4" onClick={refresh} variant="secondary">
              {t("workspaceTeam.retry")}
            </Button>
          </div>
        ) : (
          <>
            <InviteForm
              busy={busy}
              invite={invite}
              inviteRoles={inviteRoles}
              inviting={busyAction === "invite"}
              onChange={setInvite}
              onSubmit={submitInvite}
              t={t}
            />

            <section aria-labelledby="workspace-team-members-heading">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h3
                  className="font-bold text-slate-900"
                  id="workspace-team-members-heading"
                >
                  {t("workspaceTeam.members.title")}
                </h3>
              </div>
              {members.length === 0 ? (
                <EmptyState label={t("workspaceTeam.members.empty")} />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-slate-200">
                  <ul className="divide-y divide-slate-200">
                    {members.map((member) => {
                      const name = displayName(member);
                      const isActor = member.user?.id === actor?.id;
                      const selectedRole =
                        roleDrafts[member.id] ?? member.role;
                      const canChange = canChangeMemberRole({
                        actorMembershipId,
                        actorRole,
                        nextRole:
                          selectedRole === member.role
                            ? member.role === "MEMBER"
                              ? "ADMIN"
                              : "MEMBER"
                            : selectedRole,
                        targetMembershipId: member.id,
                        targetRole: member.role,
                      });
                      const canTransfer = canTransferOwnership({
                        actorMembershipId,
                        actorRole: transferActorRole,
                        targetMembershipId: member.id,
                        targetRole: member.role,
                        workspaceType: workspace.type,
                      });
                      const canRemove = canRemoveMember({
                        actorMembershipId,
                        actorRole,
                        targetMembershipId: member.id,
                        targetRole: member.role,
                      });
                      const roleChanged =
                        roleDrafts[member.id] &&
                        roleDrafts[member.id] !== member.role;

                      return (
                        <li
                          className="flex flex-col gap-4 bg-white p-4 lg:flex-row lg:items-center"
                          key={member.id}
                        >
                          <MemberIdentity
                            isActor={isActor}
                            language={i18n.resolvedLanguage}
                            member={member}
                            name={name}
                            t={t}
                          />
                          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end sm:justify-end">
                            {canChange ? (
                              <label className="text-xs font-semibold text-slate-600">
                                {t("workspaceTeam.members.roleLabel", {
                                  name,
                                })}
                                <select
                                  className="field mt-1 block min-w-36"
                                  disabled={busy}
                                  onChange={(event) =>
                                    setRoleDrafts((current) => ({
                                      ...current,
                                      [member.id]: event.target.value,
                                    }))
                                  }
                                  value={roleDrafts[member.id] ?? member.role}
                                >
                                  <option value="MEMBER">
                                    {t("workspaceTeam.roles.MEMBER")}
                                  </option>
                                  <option value="ADMIN">
                                    {t("workspaceTeam.roles.ADMIN")}
                                  </option>
                                </select>
                              </label>
                            ) : (
                              <RoleBadge role={member.role} t={t} />
                            )}

                            {canChange && roleChanged && (
                              <Button
                                disabled={busy}
                                onClick={() => saveRole(member)}
                                variant="secondary"
                              >
                                {busyAction === `role:${member.id}` && (
                                  <LoaderCircle className="size-4 animate-spin" />
                                )}
                                {t(
                                  busyAction === `role:${member.id}`
                                    ? "workspaceTeam.members.updating"
                                    : "workspaceTeam.members.saveRole",
                                )}
                              </Button>
                            )}

                            {canTransfer && (
                              <Button
                                disabled={busy}
                                onClick={() =>
                                  setConfirmation({
                                    type: "transfer",
                                    member,
                                  })
                                }
                                variant="secondary"
                              >
                                <ArrowRightLeft className="size-4" />
                                {t(
                                  "workspaceTeam.members.transferOwnership",
                                )}
                              </Button>
                            )}

                            {canRemove && (
                              <Button
                                className="text-red-600"
                                disabled={busy}
                                onClick={() =>
                                  setConfirmation({ type: "remove", member })
                                }
                                variant="ghost"
                              >
                                <Trash2 className="size-4" />
                                {t("workspaceTeam.members.remove")}
                              </Button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>

            <section aria-labelledby="workspace-team-invitations-heading">
              <h3
                className="mb-3 font-bold text-slate-900"
                id="workspace-team-invitations-heading"
              >
                {t("workspaceTeam.invitations.title")}
              </h3>
              {invitations.length === 0 ? (
                <EmptyState label={t("workspaceTeam.invitations.empty")} />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-slate-200">
                  <ul className="divide-y divide-slate-200">
                    {invitations.map((invitation) => {
                      const status = effectiveStatus(invitation);
                      return (
                        <li
                          className="flex flex-col gap-3 bg-white p-4 sm:flex-row sm:items-center"
                          key={invitation.id}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="truncate font-semibold text-slate-900">
                                {invitation.email}
                              </p>
                              <RoleBadge role={invitation.role} t={t} />
                              <InvitationStatus status={status} t={t} />
                            </div>
                            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                              <span>
                                {t("workspaceTeam.invitations.createdAt", {
                                  date: formatDate(
                                    invitation.createdAt,
                                    i18n.resolvedLanguage,
                                  ),
                                })}
                              </span>
                              <span>
                                {t("workspaceTeam.invitations.expiresAt", {
                                  date: formatDate(
                                    invitation.expiresAt,
                                    i18n.resolvedLanguage,
                                  ),
                                })}
                              </span>
                            </div>
                          </div>
                          {status === "PENDING" && (
                            <Button
                              disabled={busy}
                              onClick={() => revokeInvitation(invitation)}
                              variant="ghost"
                            >
                              {busyAction === `revoke:${invitation.id}` ? (
                                <LoaderCircle className="size-4 animate-spin" />
                              ) : (
                                <UserMinus className="size-4" />
                              )}
                              {t(
                                busyAction === `revoke:${invitation.id}`
                                  ? "workspaceTeam.invitations.revoking"
                                  : "workspaceTeam.invitations.revoke",
                              )}
                            </Button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </Modal>
  );
}

function InviteForm({
  busy,
  invite,
  inviteRoles,
  inviting,
  onChange,
  onSubmit,
  t,
}) {
  return (
    <section
      aria-labelledby="workspace-team-invite-heading"
      className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white">
          <MailPlus className="size-5" />
        </span>
        <div>
          <h3
            className="font-bold text-slate-900"
            id="workspace-team-invite-heading"
          >
            {t("workspaceTeam.invite.title")}
          </h3>
          <p className="mt-1 text-sm leading-5 text-slate-600">
            {t("workspaceTeam.invite.description")}
          </p>
        </div>
      </div>

      <form
        className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_10rem_10rem_auto] lg:items-end"
        noValidate
        onSubmit={onSubmit}
      >
        <label className="text-xs font-semibold text-slate-700">
          {t("workspaceTeam.invite.emailLabel")}
          <input
            autoComplete="email"
            className="field mt-1 w-full"
            disabled={busy}
            maxLength={320}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                email: event.target.value,
              }))
            }
            placeholder={t("workspaceTeam.invite.emailPlaceholder")}
            required
            type="email"
            value={invite.email}
          />
        </label>
        <label className="text-xs font-semibold text-slate-700">
          {t("workspaceTeam.invite.roleLabel")}
          <select
            className="field mt-1 w-full"
            disabled={busy}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                role: event.target.value,
              }))
            }
            value={invite.role}
          >
            {inviteRoles.map((role) => (
              <option key={role} value={role}>
                {t(`workspaceTeam.roles.${role}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">
          {t("workspaceTeam.invite.expiryLabel")}
          <input
            aria-describedby="workspace-team-expiry-help"
            className="field mt-1 w-full"
            disabled={busy}
            max={168}
            min={1}
            onChange={(event) =>
              onChange((current) => ({
                ...current,
                expiresInHours: event.target.value,
              }))
            }
            required
            type="number"
            value={invite.expiresInHours}
          />
        </label>
        <Button className="w-full" disabled={busy} type="submit">
          {inviting && <LoaderCircle className="size-4 animate-spin" />}
          {t(
            inviting
              ? "workspaceTeam.invite.submitting"
              : "workspaceTeam.invite.submit",
          )}
        </Button>
      </form>
      <p
        className="mt-2 text-xs text-slate-500"
        id="workspace-team-expiry-help"
      >
        {t("workspaceTeam.invite.expiryHelp")}
      </p>
    </section>
  );
}

function MemberIdentity({ isActor, language, member, name, t }) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      {member.user?.profile?.avatar ? (
        <img
          alt=""
          className="size-11 shrink-0 rounded-full object-cover"
          src={member.user.profile.avatar}
        />
      ) : (
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-black text-slate-600">
          {initials(name)}
        </span>
      )}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-semibold text-slate-900">{name}</p>
          {isActor && (
            <span className="rounded-full bg-cyan-50 px-2 py-0.5 text-[11px] font-bold text-cyan-700">
              {t("workspaceTeam.members.you")}
            </span>
          )}
        </div>
        <p className="truncate text-sm text-slate-500">{member.user.email}</p>
        <p className="mt-1 text-xs text-slate-400">
          {t("workspaceTeam.members.joinedAt", {
            date: formatDate(member.joinedAt, language),
          })}
        </p>
      </div>
    </div>
  );
}

function RoleBadge({ role, t }) {
  const owner = role === "OWNER";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
        owner
          ? "bg-amber-50 text-amber-800"
          : role === "ADMIN"
            ? "bg-indigo-50 text-indigo-700"
            : "bg-slate-100 text-slate-600"
      }`}
    >
      {owner && <ShieldCheck className="size-3.5" />}
      {t(`workspaceTeam.roles.${role}`)}
    </span>
  );
}

function InvitationStatus({ status, t }) {
  const classes = {
    PENDING: "bg-blue-50 text-blue-700",
    ACCEPTED: "bg-emerald-50 text-emerald-700",
    REVOKED: "bg-slate-100 text-slate-600",
    EXPIRED: "bg-amber-50 text-amber-800",
  };
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-bold ${classes[status] ?? classes.REVOKED}`}
    >
      {t(`workspaceTeam.invitationStatuses.${status}`)}
    </span>
  );
}

function SummaryBadge({ icon: Icon, label }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600">
      <Icon className="size-4" />
      {label}
    </span>
  );
}

function EmptyState({ label }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-7 text-center text-sm text-slate-500">
      {label}
    </div>
  );
}

function Feedback({
  feedback,
  onPlanUpgrade,
  onReauthenticate,
  t,
}) {
  const error = feedback.tone === "error";
  return (
    <div
      aria-live={error ? "assertive" : "polite"}
      className={`flex flex-col gap-3 rounded-xl border p-3 text-sm sm:flex-row sm:items-center sm:justify-between ${
        error
          ? "border-red-200 bg-red-50 text-red-800"
          : "border-emerald-200 bg-emerald-50 text-emerald-800"
      }`}
      role={error ? "alert" : "status"}
    >
      <span className="flex items-start gap-2">
        {error ? (
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
        ) : (
          <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        )}
        {t(feedback.key, feedback.values)}
      </span>
      {feedback.action === "upgrade" && onPlanUpgrade && (
        <Button onClick={onPlanUpgrade} variant="secondary">
          {t("workspaceTeam.upgradeAction")}
        </Button>
      )}
      {feedback.action === "reauthenticate" && onReauthenticate && (
        <Button onClick={onReauthenticate} variant="secondary">
          {t("workspaceTeam.reauthenticateAction")}
        </Button>
      )}
    </div>
  );
}

function effectiveStatus(invitation) {
  if (
    invitation.effectiveStatus === "EXPIRED" ||
    (invitation.status === "PENDING" &&
      new Date(invitation.expiresAt).getTime() <= Date.now())
  )
    return "EXPIRED";
  return invitation.effectiveStatus ?? invitation.status ?? "REVOKED";
}

function resolveActorMembership(currentMembership, members, actorId) {
  if (
    !currentMembership?.id ||
    !currentMembership.role ||
    !actorId
  )
    return null;
  return (
    members.find(
      (member) =>
        member.id === currentMembership.id &&
        member.role === currentMembership.role &&
        member.user?.id === actorId,
    ) ?? null
  );
}

function displayName(member) {
  const firstName = member.user?.profile?.firstName?.trim();
  const lastName = member.user?.profile?.lastName?.trim();
  return (
    [firstName, lastName].filter(Boolean).join(" ") ||
    member.user?.username ||
    member.user?.email
  );
}

function initials(name) {
  return String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase())
    .join("");
}

function formatDate(value, language) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat(language || undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function validEmail(value) {
  return (
    value.length <= 320 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  );
}
