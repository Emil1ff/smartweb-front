import {
  CheckCircle2,
  LogIn,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { AuthFormPage, Feedback } from "@/pages/auth/components/AuthForm";
import { useAppDispatch, useAppSelector, useAuth } from "@/store/exports";
import { initializeAuth } from "@/store/slices/authSlice";
import { acceptWorkspaceInvitation } from "@/store/slices/workspacesSlice";
import {
  clearAuthReturnPath,
  isAuthInvitationTokenValid,
  rememberAuthReturnPath,
} from "@/utils/authReturnPath";

export function WorkspaceInvitation() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const returnPath = `${location.pathname}${location.search}`;
  const accessToken = useAppSelector((state) => state.auth.tokens?.accessToken);
  const { user, isInitialized, loading, logout } = useAuth();
  const acceptanceRequest = useRef(null);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const invalidToken = !isAuthInvitationTokenValid(token);

  useEffect(() => {
    if (!invalidToken) rememberAuthReturnPath(returnPath);
  }, [invalidToken, returnPath]);

  useEffect(() => {
    if (!isInitialized && !loading) dispatch(initializeAuth());
  }, [dispatch, isInitialized, loading]);

  useEffect(() => {
    if (
      !isInitialized ||
      !user ||
      !accessToken ||
      invalidToken
    )
      return;

    let request = acceptanceRequest.current;
    if (!request || request.token !== token || request.userId !== user.id) {
      request = {
        promise: dispatch(acceptWorkspaceInvitation({ token })).unwrap(),
        token,
        userId: user.id,
      };
      acceptanceRequest.current = request;
      setStatus("accepting");
      setError("");
    }

    let active = true;
    request.promise
      .then(({ membership }) => {
        if (!active || acceptanceRequest.current !== request) return;
        setStatus("accepted");
        clearAuthReturnPath();
        const workspaceId = membership?.workspaceId;
        navigate(
          workspaceId
            ? `/studio/workspaces/${encodeURIComponent(workspaceId)}/applications`
            : "/studio/workspaces",
          { replace: true },
        );
      })
      .catch((requestError) => {
        if (!active || acceptanceRequest.current !== request) return;
        setError(requestError?.message ?? t("workspaceTeam.errors.generic"));
        setStatus("failed");
      });

    return () => {
      active = false;
    };
  }, [accessToken, attempt, dispatch, invalidToken, isInitialized, navigate, t, token, user]);

  async function switchAccount() {
    await logout();
    rememberAuthReturnPath(returnPath);
    navigate("/auth/sign-in", { replace: true, state: { from: returnPath } });
  }

  function retry() {
    if (status === "accepting") return;
    acceptanceRequest.current = null;
    setStatus("idle");
    setError("");
    setAttempt((current) => current + 1);
  }

  const waitingForAuth = isInitialized && !user;

  return (
    <AuthFormPage
      eyebrow={t("auth.workspaceInvitation.eyebrow")}
      footer={
        waitingForAuth && !invalidToken ? (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              className="font-bold text-blue-600"
              state={{ from: returnPath }}
              to="/auth/sign-in"
            >
              {t("auth.workspaceInvitation.signIn")}
            </Link>
            <span>·</span>
            <Link
              className="font-bold text-blue-600"
              state={{ from: returnPath }}
              to="/auth/register"
            >
              {t("auth.workspaceInvitation.register")}
            </Link>
          </div>
        ) : null
      }
      subtitle={t("auth.workspaceInvitation.subtitle")}
      title={t("auth.workspaceInvitation.title")}
    >
      <div className="space-y-5">
        {!isInitialized || loading ? (
          <InvitationState title={t("auth.workspaceInvitation.session")} />
        ) : invalidToken ? (
          <Feedback error={t("auth.workspaceInvitation.invalid")} />
        ) : waitingForAuth ? (
          <InvitationState
            description={t("auth.workspaceInvitation.authDescription")}
            icon={LogIn}
            title={t("auth.workspaceInvitation.authRequired")}
          />
        ) : status === "failed" ? (
          <>
            <Feedback error={error} />
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                onClick={retry}
                type="button"
              >
                <RefreshCw className="size-4" />
                {t("runtime.app.retry")}
              </button>
              <button
                className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
                onClick={switchAccount}
                type="button"
              >
                <UserRound className="size-4" />
                {t("auth.workspaceInvitation.switchAccount")}
              </button>
            </div>
          </>
        ) : (
          <InvitationState
            description={user?.email}
            icon={status === "accepted" ? CheckCircle2 : undefined}
            title={
              status === "accepted"
                ? t("auth.workspaceInvitation.accepted")
                : t("auth.workspaceInvitation.accepting")
            }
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
          {Icon ? (
            <Icon className="size-5" />
          ) : (
            <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-b-white" />
          )}
        </span>
        <div>
          <p className="font-bold text-slate-900">{title}</p>
          {description && (
            <p className="mt-1 text-sm text-slate-500">{description}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export default WorkspaceInvitation;
