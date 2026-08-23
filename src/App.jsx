import { lazy, Suspense } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import {
  AreaRoute,
  AuthenticatedEntry,
  ProtectedRoute,
  RouteErrorBoundary,
} from "@/components/common";
import { Admin, Auth, Studio } from "@/layouts";
import { NotFound } from "@/pages/404";
import PrivacyPolicyPage from "@/pages/privacy-policy";
import MarketingPage from "@/pages/marketing";
import { PanelTransitionProvider } from "@/components/transitions/PanelTransitionProvider";
import { isHostedApplicationHost } from "@/configs";

const ApplicationStudioPage = lazy(() => import("@/pages/studio/application"));
const PreviewRuntimePage = lazy(() => import("@/pages/runtime").then((module) => ({ default: module.PreviewRuntimePage })));
const PublishedRuntimePage = lazy(() => import("@/pages/runtime"));
const ApplicationAuthGate = lazy(() => import("@/pages/runtime/components/ApplicationAuthGate"));
const HostedApplicationApp = lazy(() => import("@/pages/runtime/HostedApplicationApp"));
const LandingPreviewRuntimePage = lazy(() =>
  import("@/pages/landing-runtime").then((module) => ({
    default: module.LandingPreviewRuntimePage,
  })),
);
const LandingPublishedAccessGate = lazy(() =>
  import("@/pages/landing-runtime").then((module) => ({
    default: module.LandingPublishedAccessGate,
  })),
);
const PublicSiteEntry = lazy(() =>
  import("@/pages/landing-runtime").then((module) => ({
    default: module.PublicSiteEntry,
  })),
);
const PublicSiteAdminEntry = lazy(() =>
  import("@/pages/landing-runtime").then((module) => ({
    default: module.PublicSiteAdminEntry,
  })),
);
const LegacyPublicSiteEntry = lazy(() =>
  import("@/pages/landing-runtime").then((module) => ({
    default: module.LegacyPublicSiteEntry,
  })),
);

function SafePage({ children }) {
  return <RouteErrorBoundary>{children}</RouteErrorBoundary>;
}

function PageLoader() {
  return (
    <div className="grid min-h-screen place-items-center bg-slate-50">
      <div className="size-9 animate-spin rounded-full border-2 border-slate-200 border-b-blue-600" />
    </div>
  );
}

function ApplicationEntry() {
  const { applicationId } = useParams();
  const location = useLocation();
  const authRequested = new URLSearchParams(location.search).has("auth");
  if (!authRequested)
    return <Navigate replace to={`/app/${applicationId}/site`} />;
  return (
    <ApplicationAuthGate applicationId={applicationId}>
      <PublishedRuntimePage />
    </ApplicationAuthGate>
  );
}

export default function App() {
  if (isHostedApplicationHost())
    return (
      <Suspense fallback={<PageLoader />}>
        <SafePage>
          <HostedApplicationApp />
        </SafePage>
      </Suspense>
    );

  return (
    <PanelTransitionProvider>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route element={<MarketingPage />} path="/" />
          <Route
            element={
              <ProtectedRoute>
                <AuthenticatedEntry />
              </ProtectedRoute>
            }
            path="/account"
          />
          <Route
            element={
              <ProtectedRoute>
                <AreaRoute area="admin">
                  <Admin />
                </AreaRoute>
              </ProtectedRoute>
            }
            path="/admin/*"
          />
          <Route
            element={
              <ProtectedRoute>
                <AreaRoute area="studio">
                  <Studio />
                </AreaRoute>
              </ProtectedRoute>
            }
            path="/studio/*"
          />
          <Route
            element={
              <ProtectedRoute>
                <AreaRoute area="studio">
                  <SafePage>
                    <ApplicationStudioPage />
                  </SafePage>
                </AreaRoute>
              </ProtectedRoute>
            }
            path="/studio/applications/:applicationId/:section?"
          />
          <Route
            element={
              <SafePage>
                <LandingPreviewRuntimePage />
              </SafePage>
            }
            path="/:lang/preview/:previewToken/site/:pageSlug?"
          />
          <Route
            element={
              <SafePage>
                <PreviewRuntimePage />
              </SafePage>
            }
            path="/:lang/preview/:previewToken/:panelSlug?/:pageSlug?"
          />
          <Route
            element={
              <SafePage>
                <LegacyPublicSiteEntry />
              </SafePage>
            }
            path="/app/:applicationId/site/:pageSlug?"
          />
          <Route
            element={
              <SafePage>
                <PublicSiteAdminEntry />
              </SafePage>
            }
            path="/sites/:siteSlug/admin"
          />
          <Route
            element={
              <SafePage>
                <PublicSiteEntry />
              </SafePage>
            }
            path="/sites/:siteSlug/:pageSlug?"
          />
          <Route
            element={
              <SafePage>
                <ApplicationEntry />
              </SafePage>
            }
            path="/app/:applicationId"
          />
          <Route
            element={
              <SafePage>
                <ApplicationAuthGate>
                  <PublishedRuntimePage />
                </ApplicationAuthGate>
              </SafePage>
            }
            path="/app/:applicationId/:panelSlug/:pageSlug?"
          />
          <Route element={<Navigate replace to="/" />} path="/dashboard/*" />
          <Route element={<Auth />} path="/auth/*" />
          <Route element={<PrivacyPolicyPage />} path="/privacy-policy" />
          <Route element={<NotFound />} path="*" />
        </Routes>
      </Suspense>
    </PanelTransitionProvider>
  );
}
