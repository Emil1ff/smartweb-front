import { RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import { TablePagination } from "@/components/ui/TablePagination";
import { platformApi } from "@/services/api";

const EMPTY_FILTERS = {
  search: "",
  action: "",
  resource: "",
  resourceId: "",
  status: "",
  from: "",
  to: "",
  sortBy: "createdAt",
  sortDir: "desc",
};

export default function AdminAuditPage() {
  const { tokens } = useSelector((state) => state.auth);
  const language = useSelector((state) => state.ui.language);
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [state, setState] = useState({
    loading: true,
    events: [],
    pagination: { page: 1, pageSize: 20, pages: 1, total: 0 },
    error: null,
  });

  const load = useCallback(async () => {
    setState((current) => ({ ...current, loading: true, error: null }));
    try {
      const response = await platformApi.audit(language, tokens.accessToken, {
        page,
        limit: pageSize,
        search: filters.search || undefined,
        action: filters.action || undefined,
        resource: filters.resource || undefined,
        resourceId: filters.resourceId || undefined,
        status: filters.status || undefined,
        from: filters.from || undefined,
        to: filters.to || undefined,
        sortBy: filters.sortBy,
        sortDir: filters.sortDir,
      });
      setState({
        loading: false,
        events: response.data.events,
        pagination: response.data.pagination,
        error: null,
      });
    } catch (error) {
      setState((current) => ({
        ...current,
        loading: false,
        error: error.message,
      }));
    }
  }, [filters, language, page, pageSize, tokens.accessToken]);

  useEffect(() => {
    load();
  }, [load]);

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

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    setFilters({ ...draft });
  }

  function resetFilters() {
    setDraft(EMPTY_FILTERS);
    setPage(1);
    setFilters(EMPTY_FILTERS);
  }

  function changePageSize(value) {
    setPageSize(Number(value));
    setPage(1);
  }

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

      <form
        className="dashboard-toolbar mb-5 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 xl:grid-cols-4"
        onSubmit={applyFilters}
      >
        <label className="block text-sm xl:col-span-2">
          <span className="mb-1.5 block font-semibold text-slate-600">
            Axtarış
          </span>
          <input
            className="field w-full"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                search: event.target.value,
              }))
            }
            placeholder="istifadəçi, əməliyyat, resurs və ya təsvir"
            value={draft.search}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold text-slate-600">
            Əməliyyat
          </span>
          <input
            className="field w-full"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                action: event.target.value,
              }))
            }
            placeholder="məs. USER_DELETED"
            value={draft.action}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold text-slate-600">
            Status
          </span>
          <select
            className="field w-full"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                status: event.target.value,
              }))
            }
            value={draft.status}
          >
            <option value="">Hamısı</option>
            <option value="SUCCESS">SUCCESS</option>
            <option value="FAILED">FAILED</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold text-slate-600">
            Resurs / cədvəl
          </span>
          <input
            className="field w-full"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                resource: event.target.value,
              }))
            }
            placeholder="məs. Workspace"
            value={draft.resource}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold text-slate-600">
            Resurs ID
          </span>
          <input
            className="field w-full"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                resourceId: event.target.value,
              }))
            }
            placeholder="ID ilə dəqiq filtr"
            value={draft.resourceId}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold text-slate-600">
            Başlanğıc
          </span>
          <input
            className="field w-full"
            onChange={(event) =>
              setDraft((current) => ({ ...current, from: event.target.value }))
            }
            type="date"
            value={draft.from}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold text-slate-600">Son</span>
          <input
            className="field w-full"
            onChange={(event) =>
              setDraft((current) => ({ ...current, to: event.target.value }))
            }
            type="date"
            value={draft.to}
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold text-slate-600">
            Sırala
          </span>
          <select
            className="field w-full"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                sortBy: event.target.value,
              }))
            }
            value={draft.sortBy}
          >
            <option value="createdAt">Tarix</option>
            <option value="action">Əməliyyat</option>
            <option value="resource">Resurs</option>
            <option value="status">Status</option>
          </select>
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-semibold text-slate-600">
            İstiqamət
          </span>
          <select
            className="field w-full"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                sortDir: event.target.value,
              }))
            }
            value={draft.sortDir}
          >
            <option value="desc">Yenidən köhnəyə</option>
            <option value="asc">Köhnədən yeniyə</option>
          </select>
        </label>
        <div className="flex items-end gap-2">
          <Button className="flex-1" type="submit">
            Filterlə
          </Button>
          <Button
            className="flex-1"
            onClick={resetFilters}
            type="button"
            variant="secondary"
          >
            Sıfırla
          </Button>
        </div>
      </form>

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
              {state.events.map((event) => (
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
          <TablePagination
            page={state.pagination.page}
            pageSize={state.pagination.pageSize}
            pages={state.pagination.pages}
            total={state.pagination.total}
            setPage={setPage}
            setPageSize={changePageSize}
          />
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
