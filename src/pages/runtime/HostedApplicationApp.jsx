import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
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
import { classifyApplicationLifecycleError } from "@/features/applicationLifecycle/applicationLifecyclePolicy";

function redirectToPrimaryHost(domain) {
  const target = domain?.redirect?.hostname;
  if (!target) return false;
  const current = window.location.hostname.trim().toLowerCase().replace(/\.$/, "");
  const next = String(target).trim().toLowerCase().replace(/\.$/, "");
  if (!next || next === current) return false;
  const url = new URL(window.location.href);
  url.hostname = next;
  window.location.replace(url.toString());
  return true;
}

export default function HostedApplicationApp() {
  const { t } = useTranslation();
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
        if (!active) return;
        if (redirectToPrimaryHost(response.data?.domain)) return;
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
            error,
          });
      });
    return () => {
      active = false;
    };
  }, [language]);

  if (context.status === "loading")
    return <PageState type="loading" title="Sayt hazırlanır" />;
  if (context.status === "failed") {
    const lifecycle = classifyApplicationLifecycleError(context.error);
    return (
      <main className="grid min-h-screen place-items-center bg-slate-50 p-6">
        <PageState
          description={
            lifecycle.terminal
              ? t(lifecycle.publicMessageKey)
              : t("applicationLifecycle.public.unavailable")
          }
          title={t("applicationLifecycle.public.title")}
          type={lifecycle.terminal ? "empty" : "error"}
        />
      </main>
    );
  }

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
