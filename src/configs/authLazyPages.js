import { lazy } from "react";

export const SignInPage = lazy(() => import("@/pages/auth/sign-in"));
export const RegisterPage = lazy(() => import("@/pages/auth/register"));
export const ForgotPasswordPage = lazy(
  () => import("@/pages/auth/forgot-password"),
);
export const ResetPasswordPage = lazy(
  () => import("@/pages/auth/reset-password"),
);
export const VerifyEmailPage = lazy(() => import("@/pages/auth/verify-email"));
export const TwoFactorLoginPage = lazy(() => import("@/pages/auth/two-factor"));
export const GoogleCallbackPage = lazy(
  () => import("@/pages/auth/google-callback"),
);
export const ApplicationInvitationPage = lazy(
  () => import("@/pages/auth/application-invitation"),
);
export const WorkspaceInvitationPage = lazy(
  () => import("@/pages/auth/workspace-invitation"),
);
