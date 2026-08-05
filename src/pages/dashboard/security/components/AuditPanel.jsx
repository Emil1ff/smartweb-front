import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import { TablePagination } from "@/components/ui/TablePagination";
import { useTablePagination } from "@/hooks/useTablePagination";
import { authApi } from "@/services/api";
import { useAppSelector } from "@/store/exports";
import { InlineFeedback, SecurityCard } from "./SecurityCard";

export function AuditPanel() {
  const { t } = useTranslation();
  const { tokens } = useAppSelector((state) => state.auth);
  const language = useAppSelector((state) => state.ui.language);
  const [state, setState] = useState({
    loading: true,
    events: [],
    error: null,
  });
  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const response = await authApi.audit(language, tokens.accessToken, 50);
      setState({ loading: false, events: response.data.events, error: null });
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
  const pagination = useTablePagination(state.events, 10);
  return (
    <SecurityCard
      action={
        <Button onClick={load} variant="secondary">
          {t("security.audit.refresh")}
        </Button>
      }
      description={t("security.audit.description")}
      title={t("security.audit.title")}
    >
      <InlineFeedback error={state.error} />
      {state.loading ? (
        <PageState title={t("security.audit.loading")} type="loading" />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-175 text-left text-sm">
            <thead className="text-xs uppercase text-slate-400">
              <tr>
                <th className="py-3">{t("security.audit.action")}</th>
                <th>{t("security.audit.resource")}</th>
                <th>{t("security.audit.status")}</th>
                <th>{t("security.audit.ip")}</th>
                <th>{t("security.audit.date")}</th>
              </tr>
            </thead>
            <tbody>
              {pagination.rows.map((event) => (
                <tr
                  className="border-t border-slate-100 dark:border-slate-800"
                  key={event.id}
                >
                  <td className="py-3 font-medium text-slate-800 dark:text-slate-200">
                    {event.action}
                  </td>
                  <td className="text-slate-500">{event.resource}</td>
                  <td>
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-semibold ${event.status === "SUCCESS" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
                    >
                      {event.status}
                    </span>
                  </td>
                  <td className="text-slate-500">{event.ipAddress || "—"}</td>
                  <td className="text-slate-500">
                    {new Date(event.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <TablePagination {...pagination} />
          {state.events.length === 0 && (
            <p className="py-4 text-sm text-slate-500">
              {t("security.audit.empty")}
            </p>
          )}
        </div>
      )}
    </SecurityCard>
  );
}
