import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { PageState } from "@/components/ui/PageState";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { isUuid } from "@/utils/isUuid";
import {
  fetchApplication,
  fetchApplicationBySlug,
} from "@/store/slices/applicationsSlice";
import { bootstrapBuilder } from "@/store/slices/builderSlice";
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

  useEffect(() => {
    if (isUuid(routeRef)) dispatch(fetchApplication(routeRef));
    else dispatch(fetchApplicationBySlug(routeRef));
  }, [routeRef, dispatch, language]);
  useEffect(() => {
    if (!applicationId) return;
    dispatch(bootstrapBuilder(applicationId));
  }, [applicationId, dispatch, language]);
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
    (event) => isStudioApplicationEvent(event, applicationId),
    (event) => {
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
        dispatch(fetchApplication(applicationId));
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
      if (liveTypeStartsWith(event, "application.domain."))
        setDomainsTick((value) => value + 1);
      if (
        liveTypeStartsWith(
          event,
          "application.access-mode.",
          "application.registration-mode.",
          "application.system-settings.",
          "builder.application.updated.",
        )
      )
        dispatch(fetchApplication(applicationId));
    },
    250,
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
          if (isUuid(routeRef)) dispatch(fetchApplication(routeRef));
          else dispatch(fetchApplicationBySlug(routeRef));
          if (applicationId) dispatch(bootstrapBuilder(applicationId));
        }}
        actionLabel="Yenidən yoxla"
      />
    );
  if (!applicationId || builder.loadedApplicationId !== applicationId)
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
    return <DomainsSection application={application} liveTick={domainsTick} />;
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
