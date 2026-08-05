import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import { TablePagination } from "@/components/ui/TablePagination";
import { useTablePagination } from "@/hooks/useTablePagination";
import { platformApi } from "@/services/api";

export default function AdminAuditPage() {
  const { tokens } = useSelector((state) => state.auth);
  const language = useSelector((state) => state.ui.language);
  const [state, setState] = useState({
    loading: true,
    events: [],
    error: null,
  });
  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const response = await platformApi.audit(
        language,
        tokens.accessToken,
        100,
      );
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
  const pagination = useTablePagination(state.events, 20);
  useEffect(() => {
    let timer;
    const refreshFromLiveEvent = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void load(), 220);
    };
    window.addEventListener("smartweb:domain-event", refreshFromLiveEvent);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("smartweb:domain-event", refreshFromLiveEvent);
    };
  }, [load]);

  return (
    <div className="dashboard-page">
      <header className="mb-7 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-indigo-600">Təhlükəsizlik izi</p>
          <h1 className="mt-2 text-3xl font-black text-slate-950">
            Audit jurnalı
          </h1>
          <p className="mt-2 text-slate-500">
            Cari admin hesabı ilə icra edilmiş təhlükəsizlik və idarəetmə
            hadisələri.
          </p>
        </div>
        <Button onClick={load} variant="secondary">
          <RefreshCw className="size-4" />
          Yenilə
        </Button>
      </header>
      {state.loading ? (
        <PageState title="Audit hadisələri yüklənir" type="loading" />
      ) : state.error ? (
        <PageState
          actionLabel="Yenidən yoxla"
          description={state.error}
          onAction={load}
          title="Audit məlumatı alınmadı"
          type="error"
        />
      ) : (
        <div className="dashboard-table overflow-x-auto">
          <table className="w-full min-w-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-400">
              <tr>
                <th className="p-4">Hadisə</th>
                <th>Resurs</th>
                <th>Status</th>
                <th>IP</th>
                <th className="p-4">Tarix</th>
              </tr>
            </thead>
            <tbody>
              {pagination.rows.map((event) => (
                <tr className="border-t border-slate-100" key={event.id}>
                  <td className="p-4 font-semibold text-slate-800">
                    {event.action}
                  </td>
                  <td className="text-slate-500">
                    {event.resource || "—"}
                    {event.resourceId ? ` · ${event.resourceId}` : ""}
                  </td>
                  <td>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${event.status === "SUCCESS" ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
                    >
                      {event.status || "INFO"}
                    </span>
                  </td>
                  <td className="text-slate-500">{event.ipAddress || "—"}</td>
                  <td className="p-4 text-slate-500">
                    {new Date(event.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <TablePagination {...pagination} />
          {state.events.length === 0 && (
            <p className="p-8 text-center text-sm text-slate-400">
              Audit hadisəsi yoxdur.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
