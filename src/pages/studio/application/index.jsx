import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";
import { PageState } from "@/components/ui/PageState";
import { fetchApplication } from "@/store/slices/applicationsSlice";
import { bootstrapBuilder, publishApplication } from "@/store/slices/builderSlice";
import { FilesSection, SettingsSection } from "./components/ResourceSections";
import { CreateResourceDialog } from "./components/CreateResourceDialog";
import { DesignSection } from "./components/DesignSection";
import { OverviewSection, PagesSection, PanelsSection, PublishSection } from "./components/StudioSections";
import { SchemaDesigner } from "./components/SchemaDesigner";
import { StudioChrome } from "./components/StudioChrome";
import { SchemaDeletionDialog } from "./components/SchemaDeletionDialog";
import { studioNavigation } from "./studioNavigation";

export function ApplicationStudioPage() {
  const { applicationId, section = "overview" } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const language = useSelector((state) => state.ui.language);
  const applications = useSelector((state) => state.applications);
  const builder = useSelector((state) => state.builder);
  const [dialog, setDialog] = useState(null);
  const [deleting, setDeleting] = useState(null);

  useEffect(() => { dispatch(fetchApplication(applicationId)); dispatch(bootstrapBuilder(applicationId)); }, [applicationId, dispatch, language]);
  useEffect(() => {
    if (!studioNavigation.some(([key]) => key === section)) navigate(`/studio/applications/${applicationId}/overview`, { replace: true });
  }, [applicationId, navigate, section]);
  useEffect(() => {
    let timer;
    const refresh = (event) => {
      const payload = event.detail;
      if (payload?.applicationId !== applicationId && payload?.aggregateId !== applicationId) return;
      clearTimeout(timer);
      timer = setTimeout(() => dispatch(bootstrapBuilder(applicationId)), 250);
    };
    window.addEventListener("smartweb:domain-event", refresh);
    return () => { clearTimeout(timer); window.removeEventListener("smartweb:domain-event", refresh); };
  }, [applicationId, dispatch]);

  const applicationScoped =
    applications.currentApplicationId === applicationId;
  const builderScoped = builder.applicationId === applicationId;
  if (
    (applicationScoped && applications.status === "failed") ||
    (builderScoped && builder.status === "failed")
  )
    return <PageState type="error" title="Studio açıla bilmədi" description={applications.error?.message ?? builder.error?.message} onAction={() => { dispatch(fetchApplication(applicationId)); dispatch(bootstrapBuilder(applicationId)); }} actionLabel="Yenidən yoxla" />;
  if (
    applications.current?.id !== applicationId ||
    builder.loadedApplicationId !== applicationId
  )
    return <PageState type="loading" title="Studio hazırlanır" />;
  const application = applications.current;
  if (!application) return null;

  async function quickPublish() {
    const result = await dispatch(publishApplication({ applicationId }));
    if (!result.type.endsWith("/rejected")) await Promise.all([dispatch(fetchApplication(applicationId)), dispatch(bootstrapBuilder(applicationId))]);
    navigate(`/studio/applications/${applicationId}/publish`);
  }

  return <StudioChrome application={application} builder={builder} section={section} onPublish={quickPublish}>
    <StudioContent
      application={application}
      applicationId={applicationId}
      builder={builder}
      dispatch={dispatch}
      onCreate={setDialog}
      onDelete={setDeleting}
      onOpenPanelPages={(panelId) => navigate(`/studio/applications/${applicationId}/pages?panel=${panelId}`)}
      section={section}
    />
    {dialog && <CreateResourceDialog applicationId={applicationId} builder={builder} dialog={dialog} dispatch={dispatch} onClose={() => setDialog(null)} />}
    {deleting && <SchemaDeletionDialog applicationId={applicationId} dispatch={dispatch} resource={deleting} onClose={() => setDeleting(null)} />}
  </StudioChrome>;
}

function StudioContent({ section, application, applicationId, builder, dispatch, onCreate, onDelete, onOpenPanelPages }) {
  if (section === "overview") return <OverviewSection application={application} builder={builder} onCreate={onCreate} />;
  if (section === "panels") return <PanelsSection application={application} applicationId={applicationId} builder={builder} onCreate={onCreate} onOpenPages={onOpenPanelPages} />;
  if (section === "design") return <DesignSection application={application} />;
  if (section === "schema") return <SchemaDesigner builder={builder} onCreateModel={() => onCreate("model")} onCreateField={(modelId) => onCreate({ type: "field", modelId })} onCreateRelation={(modelId) => onCreate({ type: "relation", modelId })} onDelete={onDelete} />;
  if (section === "pages") return <PagesSection applicationId={applicationId} builder={builder} dispatch={dispatch} onCreate={onCreate} />;
  if (section === "files") return <FilesSection applicationId={applicationId} />;
  if (section === "publish") return <PublishSection applicationId={applicationId} builder={builder} dispatch={dispatch} onPreview={() => window.dispatchEvent(new Event("smartweb:open-preview"))} />;
  if (section === "settings") return <SettingsSection application={application} />;
  return null;
}

export default ApplicationStudioPage;
