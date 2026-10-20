import { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { PageState } from "@/components/ui/PageState";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { isUuid } from "@/utils/isUuid";
import {
  fetchApplication,
  fetchApplicationBySlug,
  fetchApplicationDomains,
} from "@/store/slices/applicationsSlice";
import { bootstrapBuilder, resetBuilder } from "@/store/slices/builderSlice";
import { bootstrapLanding } from "@/store/slices/landingSlice";
import { bootstrapCapabilities } from "@/store/slices/capabilitiesSlice";
import {
  fetchAssets,
  fetchApplicationAccess,
  resetApplicationResources,
} from "@/store/slices/applicationResourcesSlice";
import {
  isStudioApplicationEvent,
  liveTypeStartsWith,
} from "@/utils/liveEvents";
import { FilesSection, SettingsSection } from "./components/ResourceSections";
import { CreateResourceDialog } from "./components/CreateResourceDialog";
import { DesignSection } from "./components/DesignSection";
import { LandingSection } from "./components/LandingSection";
import {
  OverviewSection,
  PagesSection,
  PanelsSection,
  PublishSection,
} from "./components/StudioSections";
import { SchemaDesigner } from "./components/SchemaDesigner";
import { SchemaSqlDialog } from "./components/SchemaSqlDialog";
import { StudioChrome } from "./components/StudioChrome";
import { SchemaDeletionDialog } from "./components/SchemaDeletionDialog";
import { CapabilitiesSection } from "./components/CapabilitiesSection";
import { studioNavigation } from "./studioNavigation";
import { DomainsSection } from "./components/DomainsSection";
import { AiBuilderSection } from "./components/AiBuilderSection";
import {
  APPLICATION_ACTIONS,
  canLoadBuilderForLifecycle,
  effectiveApplicationStatus,
  hasApplicationAction,
  lifecycleEventMatchesApplication,
  suspensionDetails,
} from "@/features/applicationLifecycle/applicationLifecyclePolicy";

export function ApplicationStudioPage() {
  const { applicationId: routeRef, section = "overview" } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const language = useSelector((state) => state.ui.language);
  const applications = useSelector((state) => state.applications);
  const builder = useSelector((state) => state.builder);
  const [dialog, setDialog] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [sqlExportRelationId, setSqlExportRelationId] = useState(undefined);
  const [sqlExportOpen, setSqlExportOpen] = useState(false);
  const [domainsTick, setDomainsTick] = useState(0);

  useEffect(() => {
    dispatch(resetApplicationResources());
  }, [dispatch, routeRef]);

  const applicationRefScoped = applications.currentApplicationRef === routeRef;
  const applicationId = applicationRefScoped
    ? applications.currentApplicationId
    : null;
  const resolvedApplication = applicationRefScoped ? applications.current : null;

  const refreshApplication = useCallback(() => {
    if (isUuid(routeRef)) return dispatch(fetchApplication(routeRef));
    return dispatch(fetchApplicationBySlug(routeRef));
  }, [dispatch, routeRef]);

  useEffect(() => {
    const request = refreshApplication();
    return () => request.abort();
  }, [language, refreshApplication]);
  useEffect(() => {
    if (!applicationId || !resolvedApplication) return undefined;
    if (!canLoadBuilderForLifecycle(resolvedApplication)) {
      dispatch(resetBuilder());
      dispatch(resetApplicationResources());
      return undefined;
    }
    const request = dispatch(bootstrapBuilder(applicationId));
    return () => request.abort();
  }, [applicationId, dispatch, language, resolvedApplication]);
  useEffect(() => {
    if (
      !applicationId ||
      !hasApplicationAction(
        resolvedApplication,
        APPLICATION_ACTIONS.MANAGE_DOMAINS,
      )
    )
      return undefined;
    const request = dispatch(fetchApplicationDomains(applicationId));
    return () => request.abort();
  }, [applicationId, dispatch, resolvedApplication]);
  useEffect(() => {
    if (!studioNavigation.some(([key]) => key === section))
      navigate(`/studio/applications/${routeRef}/overview`, {
        replace: true,
      });
  }, [routeRef, navigate, section]);
  // Legacy `/studio/applications/<uuid>/...` links resolve fine above, but
  // once the application (and its slug) is known, canonicalize the address
  // bar to the clean `/studio/applications/<slug>/...` form.
  useEffect(() => {
    if (!resolvedApplication || resolvedApplication.slug === routeRef) return;
    navigate(`/studio/applications/${resolvedApplication.slug}/${section}`, {
      replace: true,
    });
  }, [navigate, resolvedApplication, routeRef, section]);

  useLiveDomainEvent(
    (event) =>
      isStudioApplicationEvent(event, applicationId) ||
      lifecycleEventMatchesApplication(event, applicationId),
    (event) => {
      if (lifecycleEventMatchesApplication(event, applicationId)) {
        dispatch(resetBuilder());
        dispatch(resetApplicationResources());
        refreshApplication()
          .unwrap()
          .then((payload) => {
            if (!canLoadBuilderForLifecycle(payload.application))
              dispatch(resetBuilder());
          })
          .catch(() => undefined);
        return;
      }
      if (
        liveTypeStartsWith(
          event,
          "builder.page.",
          "builder.component.",
          "builder.panel.",
          "builder.data_model.",
          "builder.field.",
          "builder.relation.",
          "builder.application.",
          "builder.preview-token.",
          "ai-builder.",
        )
      ) {
        dispatch(bootstrapBuilder(applicationId));
        refreshApplication();
      }
      if (liveTypeStartsWith(event, "builder.landing."))
        dispatch(bootstrapLanding(applicationId));
      if (liveTypeStartsWith(event, "application.capability."))
        dispatch(bootstrapCapabilities(applicationId));
      if (
        liveTypeStartsWith(
          event,
          "application.membership.",
          "application.rbac.",
          "application.invitation.",
          "application.access-mode.",
        )
      )
        dispatch(
          fetchApplicationAccess({
            applicationId,
            includeRbac: resolvedApplication?.accessMode === "RBAC",
          }),
        );
      if (liveTypeStartsWith(event, "application.file."))
        dispatch(fetchAssets(applicationId));
      if (
        liveTypeStartsWith(
          event,
          "application.domain.",
          "platform.domain.",
        )
      ) {
        setDomainsTick((value) => value + 1);
        dispatch(fetchApplicationDomains(applicationId));
      }
      if (
        liveTypeStartsWith(
          event,
          "application.access-mode.",
          "application.registration-mode.",
          "application.system-settings.",
          "builder.application.updated.",
        )
      )
        refreshApplication();
    },
    250,
  );

  const lifecycleStatus = effectiveApplicationStatus(resolvedApplication);
  const lifecycleBlocked = ["SUSPENDED", "DELETED"].includes(lifecycleStatus);
  if (applicationId && resolvedApplication && lifecycleBlocked)
    return (
      <PageState
        description={
          lifecycleStatus === "SUSPENDED"
            ? `Tətbiq dayandırılıb${suspensionDetails(resolvedApplication).source ? ` (${suspensionDetails(resolvedApplication).source})` : ""}. Platform suspension yalnız Root nəzarət səthindən açıla bilər.`
            : "Tətbiq silinib. Bərpa əməliyyatı Zibil qutusundan və serverin RESTORE səlahiyyəti ilə aparılır."
        }
        title={
          lifecycleStatus === "SUSPENDED"
            ? "Studio təhlükəsizlik üçün bloklanıb"
            : "Tətbiq silinib"
        }
        type="empty"
      />
    );

  const builderScoped = Boolean(applicationId) && builder.applicationId === applicationId;
  if (
    (applicationRefScoped && applications.status === "failed") ||
    (builderScoped && builder.status === "failed")
  )
    return (
      <PageState
        type="error"
        title="Studio açıla bilmədi"
        description={applications.error?.message ?? builder.error?.message}
        onAction={() => {
          dispatch(resetBuilder());
          refreshApplication();
        }}
        actionLabel="Yenidən yoxla"
      />
    );
  if (
    !applicationId ||
    applications.status !== "succeeded" ||
    builder.loadedApplicationId !== applicationId
  )
    return <PageState type="loading" title="Studio hazırlanır" />;
  const application = applications.current;
  if (!application) return null;

  return (
    <StudioChrome application={application} builder={builder} section={section}>
      <StudioContent
        application={application}
        applicationId={applicationId}
        builder={builder}
        dispatch={dispatch}
        onCreate={setDialog}
        onDelete={setDeleting}
        onExportSql={(relationId) => {
          setSqlExportRelationId(relationId);
          setSqlExportOpen(true);
        }}
        onNavigateSection={(target) =>
          navigate(`/studio/applications/${application.slug}/${target}`)
        }
        onOpenPanelPages={(panelId) =>
          navigate(
            `/studio/applications/${application.slug}/pages?panel=${panelId}`,
          )
        }
        section={section}
        domainsTick={domainsTick}
        workspaceMembershipRole={applications.currentMembershipRole}
      />
      {dialog && (
        <CreateResourceDialog
          applicationId={applicationId}
          builder={builder}
          dialog={dialog}
          dispatch={dispatch}
          onClose={() => setDialog(null)}
          workspaceId={application.workspaceId}
        />
      )}
      {deleting && (
        <SchemaDeletionDialog
          applicationId={applicationId}
          dispatch={dispatch}
          resource={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
      {sqlExportOpen && (
        <SchemaSqlDialog
          applicationId={applicationId}
          initialRelationId={sqlExportRelationId}
          models={builder.models}
          relations={builder.relations}
          onClose={() => {
            setSqlExportOpen(false);
            setSqlExportRelationId(undefined);
          }}
        />
      )}
    </StudioChrome>
  );
}

function StudioContent({
  section,
  application,
  applicationId,
  builder,
  dispatch,
  onCreate,
  onDelete,
  onExportSql,
  onNavigateSection,
  onOpenPanelPages,
  domainsTick,
  workspaceMembershipRole,
}) {
  if (section === "overview")
    return (
      <OverviewSection
        application={application}
        builder={builder}
        onCreate={onCreate}
        onNavigate={onNavigateSection}
      />
    );
  if (section === "panels")
    return (
      <PanelsSection
        application={application}
        builder={builder}
        onCreate={onCreate}
        onOpenPages={onOpenPanelPages}
      />
    );
  if (section === "ai-builder")
    return (
      <AiBuilderSection
        applicationId={applicationId}
        builder={builder}
        dispatch={dispatch}
      />
    );
  if (section === "design") return <DesignSection application={application} />;
  if (section === "landing")
    return (
      <LandingSection application={application} applicationId={applicationId} />
    );
  if (section === "schema")
    return (
      <SchemaDesigner
        application={application}
        applicationId={applicationId}
        builder={builder}
        onCreateModel={() => onCreate("model")}
        onCreateField={(modelId) => onCreate({ type: "field", modelId })}
        onCreateRelation={(modelId, blockedModelIds = []) =>
          onCreate({ type: "relation", modelId, blockedModelIds })
        }
        onDelete={onDelete}
        onExportSql={onExportSql}
        onRefresh={() => dispatch(bootstrapBuilder(applicationId))}
      />
    );
  if (section === "pages")
    return (
      <PagesSection
        applicationId={applicationId}
        builder={builder}
        dispatch={dispatch}
        onCreate={onCreate}
        onNavigateSection={onNavigateSection}
      />
    );
  if (section === "files")
    return <FilesSection applicationId={applicationId} />;
  if (section === "capabilities")
    return (
      <CapabilitiesSection
        application={application}
        applicationId={applicationId}
        builder={builder}
        key={applicationId}
        workspaceMembershipRole={workspaceMembershipRole}
      />
    );
  if (section === "publish")
    return (
      <PublishSection
        application={application}
        applicationId={applicationId}
        builder={builder}
        dispatch={dispatch}
        onNavigateSchema={() => onNavigateSection("schema")}
        onPreview={() =>
          window.dispatchEvent(new Event("smartweb:open-preview"))
        }
      />
    );
  if (section === "domains")
    return hasApplicationAction(
      application,
      APPLICATION_ACTIONS.MANAGE_DOMAINS,
    ) ? (
      <DomainsSection application={application} liveTick={domainsTick} />
    ) : (
      <PageState
        description="Server bu tətbiq üçün domen idarəetmə səlahiyyəti verməyib."
        title="Domen idarəetməsi bağlıdır"
        type="empty"
      />
    );
  if (section === "settings")
    return (
      <SettingsSection
        application={application}
        onNavigateSection={onNavigateSection}
      />
    );
  return null;
}

export default ApplicationStudioPage;
