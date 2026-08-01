import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Navigate, Route, Routes } from "react-router-dom";
import { Auth } from "@/layouts";
import { NotFound } from "@/pages/404";
import PrivacyPolicyPage from "@/pages/privacy-policy";
import { PageState } from "@/components/ui/PageState";
import { publishingApi } from "@/services/api";
import { PublishedRuntimePage } from "@/pages/runtime";
import ApplicationAuthGate from "@/pages/runtime/components/ApplicationAuthGate";
import { LandingHostedRuntimePage } from "@/pages/landing-runtime";

export default function HostedApplicationApp() {
  const language = useSelector((state) => state.ui.language);
  const [context, setContext] = useState({
    status: "loading",
    application: null,
    landing: null,
    error: "",
  });

  useEffect(() => {
    let active = true;
    publishingApi
      .hostedContext(language)
      .then((response) => {
        if (active)
          setContext({
            status: "ready",
            application: response.data.application,
            landing: response.data.landing ?? null,
            error: "",
          });
      })
      .catch((error) => {
        if (active)
          setContext({
            status: "failed",
            application: null,
            landing: null,
            error: error.message,
          });
      });
    return () => {
      active = false;
    };
  }, [language]);

  if (context.status === "loading")
    return <PageState type="loading" title="Sayt hazırlanır" />;
  if (context.status === "failed")
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
        <PageState
          description={context.error}
          title="Bu ünvanda yayımlanmış sayt tapılmadı"
          type="error"
        />
      </main>
    );

  const application = context.application;
  const landing = context.landing;
  const landingRoute = !landing?.enabled ? (
    <Navigate replace to="/portal" />
  ) : landing.visibility === "PRIVATE" ? (
    <ApplicationAuthGate
      application={application}
      applicationId={application.id}
    >
      <LandingHostedRuntimePage />
    </ApplicationAuthGate>
  ) : (
    <LandingHostedRuntimePage />
  );

  return (
    <Routes>
      <Route element={<Auth />} path="/auth/*" />
      <Route element={<PrivacyPolicyPage />} path="/privacy-policy" />
      <Route element={landingRoute} path="/:pageSlug?" />
      <Route
        element={
          <ApplicationAuthGate
            application={application}
            applicationId={application.id}
          >
            <PublishedRuntimePage
              applicationId={application.id}
              hosted
              hostedBasePath="/portal"
            />
          </ApplicationAuthGate>
        }
        path="/portal/:panelSlug?/:pageSlug?"
      />
      <Route element={<NotFound />} path="*" />
    </Routes>
  );
}
