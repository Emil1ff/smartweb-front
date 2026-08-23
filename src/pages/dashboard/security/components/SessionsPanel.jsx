import { useCallback, useEffect, useState } from "react";
import { Laptop, RefreshCw, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageState } from "@/components/ui/PageState";
import { authApi } from "@/services/api";
import {
  clearAuthenticatedSession,
  useAppDispatch,
  useAppSelector,
} from "@/store/exports";
import { InlineFeedback, SecurityCard } from "./SecurityCard";

export function SessionsPanel() {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { tokens } = useAppSelector((state) => state.auth);
  const language = useAppSelector((state) => state.ui.language);
  const [state, setState] = useState({
    loading: true,
    sessions: [],
    error: null,
  });
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [logoutAllBusy, setLogoutAllBusy] = useState(false);
  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const response = await authApi.sessions(language, tokens.accessToken);
      setState({
        loading: false,
        sessions: response.data.sessions,
        error: null,
      });
    } catch (error) {
      setState((current) => ({
        ...current,
        loading: false,
        error: error.message,
      }));
    }
  }, [language, tokens.accessToken]);
  useEffect(() => {
    load();
  }, [load]);
  async function revoke(session) {
    try {
      await authApi.revokeSession(language, tokens.accessToken, session.id);
      if (session.isCurrent) {
        dispatch(clearAuthenticatedSession());
        navigate("/auth/sign-in", { replace: true });
        return;
      }
      load();
    } catch (error) {
      setState((current) => ({ ...current, error: error.message }));
    }
  }
  async function logoutAll() {
    setLogoutAllBusy(true);
    try {
      await authApi.logoutAll(language, tokens.accessToken);
      dispatch(clearAuthenticatedSession());
      navigate("/auth/sign-in", { replace: true });
    } catch (error) {
      setState((current) => ({ ...current, error: error.message }));
    } finally {
      setLogoutAllBusy(false);
      setConfirmLogoutAll(false);
    }
  }
  return (
    <SecurityCard
      action={
        <div className="flex gap-2">
          <Button onClick={load} variant="secondary">
            <RefreshCw className="size-4" />
          </Button>
          <Button onClick={() => setConfirmLogoutAll(true)} variant="danger">
            {t("security.sessions.logoutAll")}
          </Button>
        </div>
      }
      description={t("security.sessions.description")}
      title={t("security.sessions.title")}
    >
      <InlineFeedback error={state.error} />
      {state.loading ? (
        <PageState title={t("security.sessions.loading")} type="loading" />
      ) : state.sessions.length === 0 ? (
        <p className="text-sm text-slate-500">{t("security.sessions.empty")}</p>
      ) : (
        <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
          {state.sessions.map((session) => (
            <article className="flex items-center gap-4 py-4" key={session.id}>
              <span className="grid size-11 place-items-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950">
                <Laptop className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <strong className="block truncate text-sm text-slate-900 dark:text-white">
                  {session.browser ||
                    session.device?.model ||
                    session.platform ||
                    t("security.sessions.unknown")}{" "}
                  {session.isCurrent && (
                    <span className="ml-2 rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-700">
                      {t("security.sessions.current")}
                    </span>
                  )}
                </strong>
                <small className="text-slate-500">
                  {session.ipAddress || "—"} ·{" "}
                  {session.os || session.platform || "—"} ·{" "}
                  {new Date(session.lastActivity).toLocaleString()}
                </small>
              </div>
              <button
                aria-label={t("security.sessions.revoke")}
                className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                onClick={() => revoke(session)}
                title={t("security.sessions.revoke")}
                type="button"
              >
                <Trash2 className="size-4" />
              </button>
            </article>
          ))}
        </div>
      )}
      {confirmLogoutAll && (
        <ConfirmDialog
          busy={logoutAllBusy}
          confirmLabel={t("security.sessions.logoutAll")}
          description={t("security.sessions.confirmAll")}
          onClose={() => setConfirmLogoutAll(false)}
          onConfirm={logoutAll}
          title={t("security.sessions.logoutAll")}
        />
      )}
    </SecurityCard>
  );
}
