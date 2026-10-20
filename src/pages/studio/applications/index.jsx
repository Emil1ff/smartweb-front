import { ArrowLeft, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { Link, useLocation, useParams } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  deleteApplication,
  fetchApplications,
} from "@/store/slices/applicationsSlice";
import { ApplicationsContent } from "./components/ApplicationsContent";
import {
  BootstrapFailureNotice,
  LegacySplitNotice,
} from "./components/ApplicationsNotices";
import { ApplicationFormModal } from "./components/ApplicationFormModal";
import { WorkspaceTopologySummary } from "./components/WorkspaceTopologySummary";
import {
  applicationLifecycle,
  applicationLifecycleMutationMessageKey,
} from "@/features/applicationLifecycle/applicationLifecyclePolicy";

export function ApplicationsPage() {
  const { t } = useTranslation();
  const { workspaceId } = useParams();
  const dispatch = useDispatch();
  const location = useLocation();
  const language = useSelector((state) => state.ui.language);
  const {
    workspace,
    canonicalApplicationId,
    legacyApplicationCount,
    items,
    status,
    mutationStatus,
    error,
  } = useSelector((state) => state.applications);
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    const request = dispatch(fetchApplications(workspaceId));
    return () => request.abort();
  }, [dispatch, language, workspaceId]);

  const openStudio = (application) =>
    window.open(
      `/studio/applications/${application.slug}/overview`,
      "_blank",
      "noopener,noreferrer",
    );

  async function remove(application) {
    setDeleteError("");
    const action = await dispatch(
      deleteApplication({
        applicationId: application.id,
        version: applicationLifecycle(application).version,
      }),
    );
    if (deleteApplication.fulfilled.match(action)) {
      setConfirmDelete(null);
      dispatch(fetchApplications(workspaceId));
      return;
    }
    if (action.payload?.code === "APPLICATION_VERSION_CONFLICT") {
      const refreshed = await dispatch(fetchApplications(workspaceId));
      if (fetchApplications.fulfilled.match(refreshed)) {
        const latest = refreshed.payload.applications.find(
          (item) => item.id === application.id,
        );
        if (latest) setConfirmDelete(latest);
      }
    }
    setDeleteError(
      t(
        applicationLifecycleMutationMessageKey(
          action.payload,
          "applicationLifecycle.errors.deleteFailed",
        ),
      ),
    );
  }

  const bootstrapError = location.state?.bootstrapError;
  const isLegacySplit =
    legacyApplicationCount > 0 ||
    items.some((application) => application.isCanonical === false);
  const orderedItems = [...items].sort((left, right) => {
    if (left.id === canonicalApplicationId) return -1;
    if (right.id === canonicalApplicationId) return 1;
    return Number(right.isCanonical) - Number(left.isCanonical);
  });
  const canCreate =
    status === "succeeded" && Boolean(workspace) && items.length === 0;

  return (
    <div className="dashboard-page">
      <Link
        className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-indigo-600"
        to="/studio/workspaces"
      >
        <ArrowLeft className="size-4" />
        İş sahələrinə qayıt
      </Link>

      <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-bold uppercase tracking-[.18em] text-indigo-600">
            Sistem mərkəzi
          </p>
          <h1 className="mt-2 text-3xl font-black text-slate-950">
            {workspace?.name ?? "Workspace sistemi"}
          </h1>
          <p className="mt-2 max-w-3xl text-slate-500">
            Bu iş sahəsindəki panellər eyni məlumat modelini, istifadəçiləri və
            giriş qaydalarını paylaşır. Hər panel fərqli auditoriyaya ayrıca
            səhifələr göstərə bilər.
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" />
            Əsas sistemi qur
          </Button>
        )}
      </header>

      <WorkspaceTopologySummary workspace={workspace} />

      {bootstrapError && canCreate && (
        <BootstrapFailureNotice
          message={bootstrapError}
          onRetry={() => setCreating(true)}
        />
      )}
      {isLegacySplit && (
        <LegacySplitNotice count={legacyApplicationCount || items.length - 1} />
      )}

      <ApplicationsContent
        canonicalApplicationId={canonicalApplicationId}
        canCreate={canCreate}
        error={error}
        items={orderedItems}
        mutationStatus={mutationStatus}
        onCreate={() => setCreating(true)}
        onOpen={openStudio}
        onReload={() => dispatch(fetchApplications(workspaceId))}
        onRemove={(application) => {
          setDeleteError("");
          setConfirmDelete(application);
        }}
        status={status}
      />

      {creating && workspace && (
        <ApplicationFormModal
          onClose={() => setCreating(false)}
          onCreated={(application) => {
            setCreating(false);
            openStudio(application);
            dispatch(fetchApplications(workspaceId));
          }}
          workspace={workspace}
          workspaceId={workspaceId}
        />
      )}
      {confirmDelete && (
        <ConfirmDialog
          busy={mutationStatus === "loading"}
          confirmLabel="Sil"
          description={`“${confirmDelete.name}” sistemi yumşaq silinəcək. Konfiqurasiya bərpa müddəti bitənədək saxlanacaq; tətbiqin runtime routing-i dərhal bağlanacaq, domenlərin öz lifecycle statusu isə qorunacaq.`}
          error={deleteError}
          onClose={() => setConfirmDelete(null)}
          onConfirm={() => remove(confirmDelete)}
          title="Sistemi sil"
        />
      )}
    </div>
  );
}

export default ApplicationsPage;
