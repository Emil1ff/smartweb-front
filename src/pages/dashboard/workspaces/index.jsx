import {
  AlertCircle,
  ArchiveRestore,
  ArrowRight,
  Boxes,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  CreditCard,
  LogOut,
  UsersRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageState } from "@/components/ui/PageState";
import {
  canLeaveWorkspace,
  canManageTeam,
} from "@/features/workspaceTeam/workspaceTeamPolicy";
import { useAuth } from "@/store/exports";
import { createApplication } from "@/store/slices/applicationsSlice";
import { hasPermission, isRootUser } from "@/utils/accessControl";
import { rememberAuthReturnPath } from "@/utils/authReturnPath";
import {
  deleteWorkspace,
  fetchWorkspaces,
  removeWorkspaceMember,
  restoreWorkspace,
  setIncludeDeleted,
} from "@/store/slices/workspacesSlice";
import { WorkspaceFormModal } from "./components/WorkspaceFormModal";
import { WorkspaceTeamModal } from "./components/WorkspaceTeamModal";

export function WorkspacesPage({ adminMode = false }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const language = useSelector((state) => state.ui.language);
  const user = useSelector((state) => state.auth.user);
  const { items, status, mutationStatus, includeDeleted, error } = useSelector(
    (state) => state.workspaces,
  );
  const [pendingDraft] = useState(() =>
    readPendingWorkspaceDraft(adminMode, searchParams),
  );
  const [editor, setEditor] = useState(pendingDraft ? null : undefined);
  const [bootstrapName, setBootstrapName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [leaveWorkspaceId, setLeaveWorkspaceId] = useState(null);
  const [leaveError, setLeaveError] = useState("");
  const [leavingWorkspaceId, setLeavingWorkspaceId] = useState(null);
  const [teamWorkspaceId, setTeamWorkspaceId] = useState(null);
  const selectedTeamWorkspaceId =
    teamWorkspaceId ?? searchParams.get("team");
  const activeTeamWorkspace = items.find(
    (item) =>
      item.id === selectedTeamWorkspaceId &&
      !item.deletedAt &&
      canManageTeam(item.membershipRole),
  );
  const leaveWorkspace = items.find((item) => item.id === leaveWorkspaceId);
  const isBootstrapping = Boolean(bootstrapName);

  useEffect(() => {
    dispatch(fetchWorkspaces(includeDeleted));
  }, [dispatch, includeDeleted, language]);

  useEffect(() => {
    if (pendingDraft) navigate("/studio/workspaces", { replace: true });
  }, [navigate, pendingDraft]);

  function openTeam(workspace) {
    setTeamWorkspaceId(workspace.id);
    const next = new URLSearchParams(searchParams);
    next.set("team", workspace.id);
    setSearchParams(next, { replace: true });
  }

  function closeTeam() {
    setTeamWorkspaceId(null);
    const next = new URLSearchParams(searchParams);
    next.delete("team");
    setSearchParams(next, { replace: true });
  }

  async function reauthenticateForTeam() {
    if (!activeTeamWorkspace) return;
    const returnPath = `/studio/workspaces?team=${encodeURIComponent(activeTeamWorkspace.id)}`;
    rememberAuthReturnPath(returnPath);
    await logout();
    navigate("/auth/sign-in", {
      replace: true,
      state: { from: returnPath },
    });
  }

  async function confirmRemove() {
    if (!confirmDelete) return;
    await dispatch(deleteWorkspace(confirmDelete.id));
    setConfirmDelete(null);
  }

  async function confirmLeaveWorkspace() {
    if (!canLeaveWorkspace(leaveWorkspace)) {
      setLeaveError(t("workspaceTeam.errors.generic"));
      return;
    }
    const membership = leaveWorkspace.currentMembership;
    setLeavingWorkspaceId(leaveWorkspace.id);
    setLeaveError("");
    try {
      await dispatch(
        removeWorkspaceMember({
          workspaceId: leaveWorkspace.id,
          membershipId: membership.id,
          version: membership.version,
        }),
      ).unwrap();
      setLeaveWorkspaceId(null);
    } catch (requestError) {
      if (requestError?.code === "WORKSPACE_MEMBERSHIP_VERSION_CONFLICT")
        await dispatch(fetchWorkspaces(includeDeleted));
      setLeaveError(
        requestError?.message ?? t("workspaceTeam.errors.generic"),
      );
    } finally {
      setLeavingWorkspaceId(null);
    }
  }

  async function bootstrapWorkspace(workspace, { restored = false } = {}) {
    if (isBootstrapping) return;
    const route = `/studio/workspaces/${workspace.id}/applications`;
    if (restored) {
      navigate(route, { state: { restored: true } });
      return;
    }
    setBootstrapName(workspace.name);
    const action = await dispatch(
      createApplication({
        workspaceId: workspace.id,
        input: {
          name: workspace.name,
          defaultLanguage: ["az", "en", "ru"].includes(language)
            ? language
            : "az",
          panelName: "Admin panel",
          layoutType: "SIDEBAR",
          registrationMode: "CLOSED",
          visibility: "PRIVATE",
        },
      }),
    );
    setBootstrapName("");

    if (createApplication.fulfilled.match(action)) {
      navigate(route, { state: { bootstrapped: true } });
      return;
    }

    navigate(route, {
      state: {
        bootstrapError:
          action.payload?.message ??
          "İş sahəsi yaradıldı, amma əsas sistem avtomatik qurulmadı.",
      },
    });
  }

  return (
    <div className="dashboard-page">
      <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p
            className={`text-sm font-semibold ${
              adminMode ? "text-indigo-600" : "text-cyan-700"
            }`}
          >
            {adminMode ? "Platforma reyestri" : "Layihə studiyası"}
          </p>
          <h1 className="mt-2 text-3xl font-black text-slate-950">
            {adminMode ? "Bütün iş sahələri" : "İş sahələrim"}
          </h1>
          <p className="mt-2 text-slate-500">
            {adminMode
              ? "SmartWeb daxilində yaradılmış iş sahələrini sistem səviyyəsində izləyin."
              : "İş sahəsi bir layihənin sistemini, panellərini və açıq saytını birlikdə saxlayır."}
          </p>
        </div>
        {!adminMode && (
          <Button disabled={isBootstrapping} onClick={() => setEditor(null)}>
            <Plus className="size-4" />
            Yeni iş sahəsi
          </Button>
        )}
      </header>

      {bootstrapName && (
        <div
          aria-live="polite"
          className="mb-4 flex items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-800"
        >
          <LoaderCircle className="size-5 animate-spin" />
          <span>
            <strong>{bootstrapName}</strong> üçün əsas sistem və Admin panel
            qurulur...
          </span>
        </div>
      )}

      <div className="dashboard-toolbar mb-4 flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-slate-500">{items.length} nəticə</span>
        <div className="flex flex-wrap items-center gap-4">
          <p className="text-xs text-slate-400">
            Əsas bərpa: yuxarıdakı zibil qutusu
          </p>
          <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-600">
            <input
              checked={includeDeleted}
              className="size-4 accent-indigo-600"
              disabled={isBootstrapping}
              onChange={(event) =>
                dispatch(setIncludeDeleted(event.target.checked))
              }
              type="checkbox"
            />
            Silinənləri göstər
          </label>
        </div>
      </div>

      {error && items.length > 0 && (
        <p
          className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          role="alert"
        >
          <AlertCircle className="size-4 shrink-0" />
          {error.message}
        </p>
      )}

      {status === "loading" && items.length === 0 ? (
        <PageState type="loading" title="İş sahələri yüklənir" />
      ) : status === "failed" && items.length === 0 ? (
        <PageState
          actionLabel="Yenidən yoxla"
          description={error?.message}
          onAction={() => dispatch(fetchWorkspaces(includeDeleted))}
          title="İş sahələri alınmadı"
          type="error"
        />
      ) : items.length === 0 ? (
        <PageState
          actionLabel={
            adminMode || isBootstrapping ? undefined : "İlk iş sahəsini yarat"
          }
          description={
            adminMode
              ? "Sistemdə workspace tapılmadı."
              : "Panel quruluşu workspace yaradılarkən bir dəfə seçiləcək."
          }
          onAction={
            adminMode || isBootstrapping ? undefined : () => setEditor(null)
          }
          title="Hələ iş sahəsi yoxdur"
          type="empty"
        />
      ) : (
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((workspace) => (
            <article
              className={`dashboard-card p-5 ${
                workspace.deletedAt ? "border-red-200 opacity-70" : ""
              }`}
              key={workspace.id}
            >
              <div className="flex items-start gap-4">
                <span
                  className={`grid size-11 place-items-center rounded-xl ${
                    adminMode
                      ? "bg-indigo-50 text-indigo-600"
                      : "bg-cyan-50 text-cyan-700"
                  }`}
                >
                  <Boxes className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-semibold text-slate-900">
                    {workspace.name}
                  </h2>
                  <p className="mt-1 truncate text-sm text-slate-500">
                    Sayt kodu: {workspace.slug}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <WorkspaceBadge>
                  {workspace.type === "COMPANY" ? "Şirkət" : "Şəxsi"}
                </WorkspaceBadge>
                <WorkspaceBadge accent>
                  {workspace.panelMode === "MULTIPLE"
                    ? "Bir neçə panel"
                    : "Tək panel"}
                </WorkspaceBadge>
              </div>

              <p className="mt-4 text-sm leading-6 text-slate-500">
                {workspace.panelMode === "MULTIPLE"
                  ? "Admin, müştəri və ya başqa auditoriyalar üçün ayrı panellər; məlumat və giriş sistemi ortaqdır."
                  : "Bir idarəetmə paneli və həmin sistemə bağlı bir açıq sayt."}
              </p>

              <div className="mt-5 border-t border-slate-100 pt-4">
                <span className="text-xs font-semibold text-emerald-700">
                  {workspace.membershipRole === "OWNER"
                    ? "Bu iş sahəsinin sahibisiniz"
                    : workspace.membershipRole}
                </span>
                {adminMode ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {workspace.deletedAt ? (
                      ["ROOT", "OWNER"].includes(workspace.membershipRole) && (
                        <Button
                          className="w-full"
                          disabled={mutationStatus === "loading"}
                          onClick={() =>
                            dispatch(restoreWorkspace(workspace.id))
                          }
                          variant="ghost"
                        >
                          <ArchiveRestore className="size-4" />
                          İş sahəsini bərpa et
                        </Button>
                      )
                    ) : canOpenStudio(user, workspace) ? (
                      <>
                        <Button
                          className="min-w-44 flex-1"
                          onClick={() =>
                            navigate(
                              `/studio/workspaces/${workspace.id}/applications`,
                            )
                          }
                        >
                          Studiyaya keç
                          <ArrowRight className="size-4" />
                        </Button>
                        {["ROOT", "OWNER", "ADMIN"].includes(
                          workspace.membershipRole,
                        ) && (
                          <>
                            <Button
                              onClick={() => openTeam(workspace)}
                              variant="secondary"
                            >
                              <UsersRound className="size-4" />
                              {t("workspaceTeam.manageAction")}
                            </Button>
                            <Button
                              onClick={() => setEditor(workspace)}
                              variant="secondary"
                            >
                              <Pencil className="size-4" />
                              Redaktə et
                            </Button>
                          </>
                        )}
                      </>
                    ) : (
                      <span className="flex min-h-10 flex-1 items-center rounded-xl bg-slate-100 px-3 text-xs font-semibold text-slate-500">
                        Bu iş sahəsi üçün yalnız reyestr baxışı var
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {workspace.deletedAt ? (
                      ["ROOT", "OWNER"].includes(
                        workspace.membershipRole,
                      ) ? (
                        <Button
                          aria-label="Bərpa et"
                          className="w-full"
                          disabled={
                            mutationStatus === "loading" || isBootstrapping
                          }
                          onClick={() =>
                            dispatch(restoreWorkspace(workspace.id))
                          }
                          variant="ghost"
                        >
                          <ArchiveRestore className="size-4" />
                          İş sahəsini bərpa et
                        </Button>
                      ) : (
                        <span className="flex min-h-10 flex-1 items-center rounded-xl bg-slate-100 px-3 text-xs font-semibold text-slate-500">
                          Bu iş sahəsi silinib
                        </span>
                      )
                    ) : (
                      <>
                        <Button
                          className="min-w-44 flex-1"
                          disabled={isBootstrapping}
                          onClick={() =>
                            navigate(
                              `/studio/workspaces/${workspace.id}/applications`,
                            )
                          }
                        >
                          Aç və davam et
                          <ArrowRight className="size-4" />
                        </Button>
                        {workspace.membershipRole === "OWNER" && (
                          <Button
                            aria-label={`${workspace.name} plan və ödəniş`}
                            disabled={isBootstrapping}
                            onClick={() => navigate("/studio/plans")}
                            variant="secondary"
                          >
                            <CreditCard className="size-4" />
                            Plan
                          </Button>
                        )}
                        {canManageTeam(workspace.membershipRole) && (
                          <Button
                            disabled={isBootstrapping}
                            onClick={() => openTeam(workspace)}
                            variant="secondary"
                          >
                            <UsersRound className="size-4" />
                            {t("workspaceTeam.manageAction")}
                          </Button>
                        )}
                        {["ROOT", "OWNER", "ADMIN"].includes(
                          workspace.membershipRole,
                        ) && (
                          <Button
                            disabled={isBootstrapping}
                            onClick={() => setEditor(workspace)}
                            variant="secondary"
                          >
                            <Pencil className="size-4" />
                            Redaktə et
                          </Button>
                        )}
                        {["ROOT", "OWNER"].includes(
                          workspace.membershipRole,
                        ) && (
                          <Button
                            aria-label={`${workspace.name} iş sahəsini sil`}
                            className="px-3 text-red-600"
                            disabled={
                              mutationStatus === "loading" || isBootstrapping
                            }
                            onClick={() => setConfirmDelete(workspace)}
                            variant="ghost"
                          >
                            <Trash2 className="size-4" />
                            <span className="sr-only sm:not-sr-only">Sil</span>
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                )}
                {!workspace.deletedAt && canLeaveWorkspace(workspace) && (
                  <Button
                    aria-label={t("workspaceTeam.leave.ariaLabel", {
                      name: workspace.name,
                    })}
                    className="mt-2 w-full text-red-600"
                    disabled={
                      Boolean(leavingWorkspaceId) ||
                      isBootstrapping ||
                      status === "loading"
                    }
                    onClick={() => {
                      setLeaveError("");
                      setLeaveWorkspaceId(workspace.id);
                    }}
                    variant="ghost"
                  >
                    <LogOut className="size-4" />
                    {t("workspaceTeam.leave.action")}
                  </Button>
                )}
              </div>
            </article>
          ))}
        </section>
      )}

      {editor !== undefined && (
        <WorkspaceFormModal
          initialDraft={pendingDraft}
          onClose={() => setEditor(undefined)}
          onCreated={bootstrapWorkspace}
          workspace={editor}
        />
      )}
      {activeTeamWorkspace && (
        <WorkspaceTeamModal
          onClose={closeTeam}
          onPlanUpgrade={() => {
            closeTeam();
            navigate("/studio/plans");
          }}
          onReauthenticate={reauthenticateForTeam}
          workspace={activeTeamWorkspace}
        />
      )}
      {confirmDelete && (
        <ConfirmDialog
          busy={mutationStatus === "loading"}
          confirmLabel="Sil"
          description={`“${confirmDelete.name}” iş sahəsi silinsin?`}
          onClose={() => setConfirmDelete(null)}
          onConfirm={confirmRemove}
          title="İş sahəsini sil"
        />
      )}
      {leaveWorkspace && (
        <ConfirmDialog
          busy={leavingWorkspaceId === leaveWorkspace.id}
          confirmLabel={t("workspaceTeam.leave.confirmAction")}
          description={t("workspaceTeam.leave.description", {
            name: leaveWorkspace.name,
          })}
          error={leaveError}
          onClose={() => {
            setLeaveError("");
            setLeaveWorkspaceId(null);
          }}
          onConfirm={confirmLeaveWorkspace}
          title={t("workspaceTeam.leave.title")}
        />
      )}
    </div>
  );
}

function canOpenStudio(user, workspace) {
  if (workspace.deletedAt) return false;
  if (isRootUser(user)) return true;
  if (workspace.membershipRole === "PLATFORM_ADMIN") return false;
  return (
    ["OWNER", "ADMIN", "MEMBER"].includes(workspace.membershipRole) &&
    hasPermission(user, ["Applications.View"])
  );
}

function readPendingWorkspaceDraft(adminMode, searchParams) {
  if (adminMode || searchParams.get("resumeWorkspace") !== "1") return null;
  try {
    const stored = window.sessionStorage.getItem(
      "smartweb.pending-workspace-upgrade",
    );
    return stored ? JSON.parse(stored) : null;
  } catch {
    window.sessionStorage.removeItem("smartweb.pending-workspace-upgrade");
    return null;
  }
}

function WorkspaceBadge({ accent = false, children }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
        accent ? "bg-indigo-50 text-indigo-700" : "bg-slate-100 text-slate-600"
      }`}
    >
      {children}
    </span>
  );
}

export default WorkspacesPage;
