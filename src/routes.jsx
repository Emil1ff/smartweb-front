import {
  BellRing,
  Boxes,
  CreditCard,
  FileClock,
  Globe2,
  KeyRound,
  LayoutDashboard,
  PlugZap,
  Puzzle,
  QrCode,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  AdminAuditPage,
  AdminHomePage,
  AdminNotificationsPage,
  ApplicationsPage,
  HomePage,
  IamPage,
  NotificationsInboxPage,
  ProfilePage,
  QrLoginApprovalPage,
  SecurityPage,
  SitesPage,
  UsersPage,
  WorkspacesPage,
  CommercialCenterPage,
  IntegrationsCenterPage,
  CapabilitiesGovernancePage,
  WorkspaceBillingPage,
  AccountBillingPage,
} from "@/configs/dashboardLazyPages";
import {
  ApplicationInvitationPage,
  ForgotPasswordPage,
  GoogleCallbackPage,
  RegisterPage,
  ResetPasswordPage,
  SignInPage,
  TwoFactorLoginPage,
  VerifyEmailPage,
} from "@/configs/authLazyPages";

const icon = { className: "size-5" };

export const routes = [
  {
    layout: "admin",
    basePath: "/admin",
    pages: [
      {
        icon: <LayoutDashboard {...icon} />,
        name: "İcmal",
        path: "/home",
        element: <AdminHomePage />,
      },
      {
        icon: <FileClock {...icon} />,
        name: "Audit jurnalı",
        path: "/audit",
        element: <AdminAuditPage />,
        permissions: ["Audit.View"],
      },
      {
        icon: <KeyRound {...icon} />,
        name: "Rol və icazələr",
        path: "/access-control",
        element: <IamPage />,
        permissions: ["Roles.View", "Permissions.View"],
      },
      {
        icon: <Users {...icon} />,
        name: "İstifadəçilər",
        path: "/users",
        element: <UsersPage />,
        permissions: ["Users.View"],
      },
      {
        icon: <BellRing {...icon} />,
        name: "Bildirişlər",
        path: "/notifications",
        element: <AdminNotificationsPage />,
        permissions: ["Notifications.ViewSent", "Notifications.Send"],
      },
      {
        icon: <Boxes {...icon} />,
        name: "Bütün iş sahələri",
        path: "/workspaces",
        element: <WorkspacesPage adminMode />,
      },
      {
        icon: <Globe2 {...icon} />,
        name: "Saytlar",
        path: "/sites",
        element: <SitesPage />,
      },
      {
        icon: <CreditCard {...icon} />,
        name: "Plan vÉ™ Ã¶dÉ™niÅŸ",
        path: "/plans",
        element: <AccountBillingPage />,
      },
      {
        icon: <CreditCard {...icon} />,
        name: "Ödəniş və domenlər",
        path: "/commercial",
        element: <CommercialCenterPage />,
        rootOnly: true,
      },
      {
        icon: <Puzzle {...icon} />,
        name: "Funksiya siyasəti",
        path: "/capabilities",
        element: <CapabilitiesGovernancePage />,
        rootOnly: true,
      },
      {
        icon: <PlugZap {...icon} />,
        name: "Sistem inteqrasiyaları",
        path: "/integrations",
        element: <IntegrationsCenterPage />,
        rootOnly: true,
      },
      {
        name: "Profil",
        path: "/profile",
        element: <ProfilePage />,
        hidden: true,
      },
      {
        name: "Bildiriş mərkəzi",
        path: "/notification-center",
        element: <NotificationsInboxPage />,
        hidden: true,
      },
    ],
  },
  {
    layout: "studio",
    basePath: "/studio",
    pages: [
      {
        icon: <LayoutDashboard {...icon} />,
        name: "Ana səhifə",
        path: "/home",
        element: <HomePage />,
      },
      {
        icon: <Boxes {...icon} />,
        name: "İş sahələrim",
        path: "/workspaces",
        element: <WorkspacesPage />,
      },
      {
        icon: <Globe2 {...icon} />,
        name: "Saytlar",
        path: "/sites",
        element: <SitesPage />,
      },
      {
        icon: <ShieldCheck {...icon} />,
        name: "Hesab və təhlükəsizlik",
        path: "/security",
        element: <SecurityPage />,
      },
      {
        icon: <QrCode {...icon} />,
        name: "QR giriş təsdiqi",
        path: "/qr-login",
        element: <QrLoginApprovalPage />,
      },
      {
        name: "Profil",
        path: "/profile",
        element: <ProfilePage />,
        hidden: true,
      },
      {
        name: "Bildiriş mərkəzi",
        path: "/notifications",
        element: <NotificationsInboxPage />,
        hidden: true,
      },
      {
        name: "İş sahəsinin sistemləri",
        path: "/workspaces/:workspaceId/applications",
        element: <ApplicationsPage />,
        hidden: true,
      },
      {
        name: "Plan və ödəniş",
        path: "/workspaces/:workspaceId/billing",
        element: <WorkspaceBillingPage />,
        hidden: true,
      },
    ],
  },
  {
    layout: "auth",
    pages: [
      { name: "Giriş", path: "/sign-in", element: <SignInPage /> },
      { name: "Qeydiyyat", path: "/register", element: <RegisterPage /> },
      {
        name: "Şifrəni unutdum",
        path: "/forgot-password",
        element: <ForgotPasswordPage />,
      },
      {
        name: "Şifrəni yenilə",
        path: "/reset-password",
        element: <ResetPasswordPage />,
      },
      {
        name: "E-poçtu təsdiqlə",
        path: "/verify-email",
        element: <VerifyEmailPage />,
      },
      {
        name: "2FA təsdiqi",
        path: "/two-factor",
        element: <TwoFactorLoginPage />,
      },
      {
        name: "Google callback",
        path: "/google/callback",
        element: <GoogleCallbackPage />,
      },
      {
        name: "Tətbiq dəvəti",
        path: "/application-invitation",
        element: <ApplicationInvitationPage />,
      },
    ],
  },
];

export default routes;
