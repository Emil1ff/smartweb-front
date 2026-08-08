import { lazy } from "react";

export const HomePage = lazy(() => import("@/pages/dashboard/home"));
export const AdminHomePage = lazy(() => import("@/pages/admin/home"));
export const AdminAuditPage = lazy(() => import("@/pages/admin/audit"));
export const IamPage = lazy(() => import("@/pages/admin/access-control"));
export const WorkspacesPage = lazy(
  () => import("@/pages/dashboard/workspaces"),
);
export const UsersPage = lazy(() => import("@/pages/dashboard/users"));
export const SecurityPage = lazy(() => import("@/pages/dashboard/security"));
export const QrLoginApprovalPage = lazy(
  () => import("@/pages/dashboard/qr-login"),
);
export const ProfilePage = lazy(() => import("@/pages/dashboard/profile"));
export const SitesPage = lazy(() => import("@/pages/dashboard/sites"));
export const AdminNotificationsPage = lazy(
  () => import("@/pages/admin/notifications"),
);
export const NotificationsInboxPage = lazy(
  () => import("@/pages/dashboard/notifications"),
);
export const ApplicationsPage = lazy(
  () => import("@/pages/studio/applications"),
);
export const CommercialCenterPage = lazy(
  () => import("@/pages/admin/commercial"),
);
export const IntegrationsCenterPage = lazy(
  () => import("@/pages/admin/integrations"),
);
export const CapabilitiesGovernancePage = lazy(
  () => import("@/pages/admin/capabilities"),
);
export const WorkspaceBillingPage = lazy(
  () => import("@/pages/studio/billing"),
);
export const AccountBillingPage = lazy(
  () => import("@/pages/studio/account-billing"),
);
export const PlatformMarketingEditorPage = lazy(
  () => import("@/pages/admin/marketing"),
);
