import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import routes from "@/routes";
import { NotFound } from "@/pages/404";
import { logoutUser } from "@/store/slices/authSlice";
import { resetWorkspaces } from "@/store/slices/workspacesSlice";
import { canOpenPage } from "@/utils/accessControl";
import { DashboardNavbar, Footer, Sidenav } from "@/widgets/layout";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { LiveUpdates } from "@/components/live/LiveUpdates";
import { NotificationLiveToast } from "@/components/notifications/NotificationLiveToast";
import { RouteErrorBoundary } from "@/components/common";

export function Dashboard({ area = "studio" }) {
  useDocumentTitle();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth.user);
  const [mobileOpen, setMobileOpen] = useState(false);
  const group = routes.find((route) => route.layout === area);
  const pages = group?.pages.filter((page) => canOpenPage(user, page)) ?? [];
  const links = pages.filter((page) => !page.hidden);
  const basePath = group?.basePath ?? `/${area}`;
  const isAdmin = area === "admin";

  async function signOut() {
    await dispatch(logoutUser());
    dispatch(resetWorkspaces());
    navigate("/auth/sign-in", { replace: true });
  }

  return (
    <div
      className={`dashboard-shell ${isAdmin ? "dashboard-shell--admin" : "dashboard-shell--studio"}`}
    >
      <LiveUpdates area={area} />
      <NotificationLiveToast />
      <Sidenav
        area={area}
        basePath={basePath}
        links={links}
        onClose={() => setMobileOpen(false)}
        onLogout={signOut}
        open={mobileOpen}
        user={user}
      />
      <div className="lg:pl-65">
        <DashboardNavbar area={area} onMenuOpen={() => setMobileOpen(true)} />
        <main className="dashboard-main mx-auto min-h-[calc(100vh-7rem)] p-4 sm:p-7 lg:p-8">
          <Routes>
            <Route index element={<Navigate replace to="home" />} />
            {pages.map((page) => (
              <Route
                element={<RouteErrorBoundary>{page.element}</RouteErrorBoundary>}
                key={page.path}
                path={page.path.replace(/^\//, "")}
              />
            ))}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
        <Footer />
      </div>
    </div>
  );
}

export default Dashboard;
