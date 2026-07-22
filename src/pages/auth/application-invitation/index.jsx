import { useEffect, useRef, useState } from "react";
import { CheckCircle2, LogIn, UserRound } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AuthFormPage, Feedback } from "@/pages/auth/components/AuthForm";
import { applicationAccessApi } from "@/services/api";
import { useAppDispatch, useAppSelector, useAuth } from "@/store/exports";
import { initializeAuth } from "@/store/slices/authSlice";
import {
  clearAuthReturnPath,
  rememberAuthReturnPath,
} from "@/utils/authReturnPath";
import { isHostedApplicationHost } from "@/configs";

const invitationTokenPattern = /^[A-Za-z0-9_-]{43}$/;

export function ApplicationInvitation() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const returnPath = `${location.pathname}${location.search}`;
  const language = useAppSelector((state) => state.ui.language);
  const accessToken = useAppSelector((state) => state.auth.tokens?.accessToken);
  const { user, isInitialized, loading, logout } = useAuth();
  const started = useRef(false);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const invalidToken = !invitationTokenPattern.test(token);

  useEffect(() => {
    rememberAuthReturnPath(returnPath);
  }, [returnPath]);

  useEffect(() => {
    if (!isInitialized && !loading) dispatch(initializeAuth());
  }, [dispatch, isInitialized, loading]);

  useEffect(() => {
    if (!isInitialized || !user || !accessToken || invalidToken || started.current)
      return;
    started.current = true;
    setStatus("accepting");
    applicationAccessApi
      .acceptInvitation(language, accessToken, { token })
      .then((response) => {
        const applicationId = response.data.membership.applicationId;
        setStatus("accepted");
        clearAuthReturnPath();
        navigate(
          isHostedApplicationHost() ? "/" : `/app/${applicationId}`,
          { replace: true },
        );
      })
      .catch((requestError) => {
        setError(requestError.message);
        setStatus("failed");
      });
  }, [accessToken, invalidToken, isInitialized, language, navigate, token, user]);

  async function switchAccount() {
    await logout();
    rememberAuthReturnPath(returnPath);
    navigate("/auth/sign-in", { replace: true, state: { from: returnPath } });
  }

  const waitingForAuth = isInitialized && !user;

  return (
    <AuthFormPage
      eyebrow={t("auth.applicationInvitation.eyebrow")}
      footer={
        waitingForAuth ? (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              className="font-bold text-blue-600"
              state={{ from: returnPath }}
              to="/auth/sign-in"
            >
              {t("auth.applicationInvitation.signIn")}
            </Link>
            <span>·</span>
            <Link
              className="font-bold text-blue-600"
              state={{ from: returnPath }}
              to="/auth/register"
            >
              {t("auth.applicationInvitation.register")}
            </Link>
          </div>
        ) : null
      }
      subtitle={t("auth.applicationInvitation.subtitle")}
      title={t("auth.applicationInvitation.title")}
    >
      <div className="space-y-5">
        {!isInitialized || loading ? (
          <InvitationState title={t("auth.applicationInvitation.session")} />
        ) : invalidToken ? (
          <Feedback error={t("auth.applicationInvitation.invalid")} />
        ) : waitingForAuth ? (
          <InvitationState
            icon={LogIn}
            title={t("auth.applicationInvitation.authRequired")}
            description={t("auth.applicationInvitation.authDescription")}
          />
        ) : status === "failed" ? (
          <>
            <Feedback error={error} />
            <button
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
              onClick={switchAccount}
              type="button"
            >
              <UserRound className="size-4" />
              {t("auth.applicationInvitation.switchAccount")}
            </button>
          </>
        ) : (
          <InvitationState
            icon={status === "accepted" ? CheckCircle2 : undefined}
            title={
              status === "accepted"
                ? t("auth.applicationInvitation.accepted")
                : t("auth.applicationInvitation.accepting")
            }
            description={user?.email}
          />
        )}
      </div>
    </AuthFormPage>
  );
}

function InvitationState({ icon: Icon, title, description }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white">
          {Icon ? <Icon className="size-5" /> : <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-b-white" />}
        </span>
        <div>
          <p className="font-bold text-slate-900">{title}</p>
          {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
        </div>
      </div>
    </div>
  );
}

export default ApplicationInvitation;
