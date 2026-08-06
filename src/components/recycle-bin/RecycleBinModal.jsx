import {
  AppWindow,
  Boxes,
  Loader2,
  RefreshCw,
  RotateCcw,
  Trash2,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { applicationsApi } from "@/services/api/applications";
import { http } from "@/services/api";
import {
  fetchWorkspaces,
  restoreWorkspace,
} from "@/store/slices/workspacesSlice";
import { fetchUsers, runUserAction } from "@/store/slices/usersSlice";
import { hasPermission } from "@/utils/accessControl";
import { liveTypeStartsWith } from "@/utils/liveEvents";

const TABS = [
  { id: "workspaces", label: "İş sahələri", icon: Boxes },
  { id: "users", label: "İstifadəçilər", icon: Users, permission: "Users.View" },
  { id: "applications", label: "Tətbiqlər", icon: AppWindow },
];

function formatDeletedAt(value) {
  if (!value) return "—";
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

export function RecycleBinModal({ open, onClose }) {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const includeDeleted = useSelector(
    (state) => state.workspaces.includeDeleted,
  );
  const userFilters = useSelector((state) => state.users.filters);

  const tabs = useMemo(
    () =>
      TABS.filter(
        (entry) => !entry.permission || hasPermission(user, [entry.permission]),
      ),
    [user],
  );
  const [tab, setTab] = useState(tabs[0]?.id ?? "workspaces");
  const [state, setState] = useState({
    loading: false,
    items: [],
    error: null,
  });
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!tabs.some((entry) => entry.id === tab)) {
      setTab(tabs[0]?.id ?? "workspaces");
    }
  }, [tab, tabs]);

  const load = useCallback(async () => {
    if (!open || !token) return;
    setState({ loading: true, items: [], error: null });
    try {
      if (tab === "workspaces") {
        const response = await http(
          `/${language}/workspaces?deletedOnly=true`,
          { token },
        );
        setState({
          loading: false,
          items: (response.data.workspaces ?? []).map((workspace) => ({
            id: workspace.id,
            title: workspace.name,
            subtitle: workspace.slug,
            deletedAt: workspace.deletedAt,
          })),
          error: null,
        });
        return;
      }

      if (tab === "users") {
        const query = new URLSearchParams({
          deletedOnly: "true",
          limit: "50",
          sortBy: "createdAt",
          sortOrder: "desc",
        });
        const response = await http(`/${language}/users?${query}`, { token });
        setState({
          loading: false,
          items: (response.data.users ?? []).map((entry) => ({
            id: entry.id,
            title: entry.username || entry.email,
            subtitle: entry.email,
            deletedAt: entry.deletedAt,
          })),
          error: null,
        });
        return;
      }

      const workspacesResponse = await http(
        `/${language}/workspaces?includeDeleted=false`,
        { token },
      );
      const workspaces = workspacesResponse.data.workspaces ?? [];
      const lists = await Promise.all(
        workspaces.map(async (workspace) => {
          try {
            const response = await applicationsApi.list(
              language,
              token,
              workspace.id,
              undefined,
              { deletedOnly: true },
            );
            return (response.data.applications ?? []).map((application) => ({
              id: application.id,
              title: application.name,
              subtitle: `${workspace.name} · ${application.slug || application.status || ""}`,
              deletedAt: application.deletedAt,
              workspaceId: workspace.id,
            }));
          } catch {
            return [];
          }
        }),
      );
      setState({
        loading: false,
        items: lists.flat().sort((a, b) => {
          const left = a.deletedAt ? new Date(a.deletedAt).getTime() : 0;
          const right = b.deletedAt ? new Date(b.deletedAt).getTime() : 0;
          return right - left;
        }),
        error: null,
      });
    } catch (error) {
      setState({
        loading: false,
        items: [],
        error: error.message || "Silinmiş elementlər yüklənmədi.",
      });
    }
  }, [language, open, tab, token]);

  useEffect(() => {
    void load();
  }, [load]);

  useLiveDomainEvent(
    (event) =>
      open &&
      liveTypeStartsWith(
        event,
        "platform.workspace.",
        "iam.user.",
        "builder.application.",
      ),
    () => {
      void load();
    },
    280,
  );

  async function restoreItem(item) {
    setBusyId(item.id);
    setState((current) => ({ ...current, error: null }));
    try {
      if (tab === "workspaces") {
        await dispatch(restoreWorkspace(item.id)).unwrap();
        dispatch(fetchWorkspaces(includeDeleted));
      } else if (tab === "users") {
        await dispatch(
          runUserAction({ id: item.id, action: "restore" }),
        ).unwrap();
        if (userFilters) dispatch(fetchUsers(userFilters));
      } else {
        await applicationsApi.restore(language, token, item.id);
      }
      setState((current) => ({
        ...current,
        items: current.items.filter((entry) => entry.id !== item.id),
      }));
    } catch (error) {
      setState((current) => ({
        ...current,
        error: error.message || "Bərpa uğursuz oldu.",
      }));
    } finally {
      setBusyId(null);
    }
  }

  if (!open) return null;

  return (
    <Modal
      description="Silinmiş iş sahələri, istifadəçilər və tətbiqləri bərpa edin."
      onClose={onClose}
      size="wide"
      title="Zibil qutusu"
    >
      <div className="flex min-h-[22rem] flex-col sm:flex-row">
        <aside className="shrink-0 border-b border-slate-200 bg-slate-50 p-3 sm:w-52 sm:border-b-0 sm:border-r dark:border-slate-800 dark:bg-slate-950/60">
          <nav className="flex gap-2 sm:flex-col">
            {tabs.map((entry) => {
              const Icon = entry.icon;
              const active = tab === entry.id;
              return (
                <button
                  className={`flex flex-1 items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition sm:flex-none ${
                    active
                      ? "bg-white text-slate-950 shadow-sm dark:bg-slate-800 dark:text-white"
                      : "text-slate-500 hover:bg-white/70 hover:text-slate-800 dark:hover:bg-slate-800/70 dark:hover:text-slate-200"
                  }`}
                  key={entry.id}
                  onClick={() => setTab(entry.id)}
                  type="button"
                >
                  <Icon className="size-4 shrink-0" />
                  {entry.label}
                </button>
              );
            })}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <p className="text-sm text-slate-500">
              Yalnız silinmiş elementlər göstərilir.
            </p>
            <Button
              className="min-h-9 px-3"
              disabled={state.loading}
              onClick={() => void load()}
              type="button"
              variant="secondary"
            >
              <RefreshCw
                className={`size-3.5 ${state.loading ? "animate-spin" : ""}`}
              />
              Yenilə
            </Button>
          </div>

          {state.error && (
            <p
              className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              role="alert"
            >
              {state.error}
            </p>
          )}

          {state.loading ? (
            <div className="flex flex-1 items-center justify-center gap-2 py-16 text-sm text-slate-500">
              <Loader2 className="size-4 animate-spin" />
              Yüklənir…
            </div>
          ) : state.items.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center">
              <Trash2 className="size-8 text-slate-300" />
              <p className="text-sm font-semibold text-slate-600">
                Silinmiş element yoxdur
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {state.items.map((item) => (
                <li
                  className="flex items-center justify-between gap-3 px-4 py-3"
                  key={item.id}
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {item.subtitle || "—"}
                      {" · "}
                      {formatDeletedAt(item.deletedAt)}
                    </p>
                  </div>
                  <Button
                    className="min-h-9 shrink-0 px-3"
                    disabled={busyId === item.id}
                    onClick={() => void restoreItem(item)}
                    type="button"
                    variant="secondary"
                  >
                    {busyId === item.id ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="size-3.5" />
                    )}
                    Bərpa et
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function RecycleBinButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        aria-label="Zibil qutusu"
        className="relative grid size-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:-translate-y-0.5 hover:border-slate-300 hover:text-slate-950 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-white"
        onClick={() => setOpen(true)}
        title="Zibil qutusu"
        type="button"
      >
        <Trash2 className="size-4" />
      </button>
      <RecycleBinModal onClose={() => setOpen(false)} open={open} />
    </>
  );
}
