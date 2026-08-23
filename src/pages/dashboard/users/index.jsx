import {
  KeyRound,
  Lock,
  LockOpen,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserX,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageState } from "@/components/ui/PageState";
import { CursorTablePagination } from "@/components/ui/TablePagination";
import { fetchRoles } from "@/store/slices/iamSlice";
import {
  deleteUser,
  fetchUsers,
  runUserAction,
} from "@/store/slices/usersSlice";
import { UserCreateModal } from "./components/UserCreateModal";
import { UserRolesModal } from "./components/UserRolesModal";

export function UsersPage() {
  const dispatch = useDispatch();
  const language = useSelector((state) => state.ui.language);
  const { items, pagination, status, mutationStatus, error } = useSelector(
    (state) => state.users,
  );
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    includeDeleted: false,
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [rolesUser, setRolesUser] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [cursors, setCursors] = useState([null]);

  useEffect(() => {
    dispatch(fetchUsers({ search: "", status: "", includeDeleted: false, limit: 20 }));
    dispatch(fetchRoles());
  }, [dispatch, language]);
  function reload() {
    dispatch(fetchUsers({ ...filters, limit: pageSize, cursor: cursors[page - 1] }));
  }
  async function changePage(nextPage) {
    const cursor = nextPage === page + 1 ? pagination?.nextCursor : cursors[nextPage - 1];
    if (nextPage > 1 && !cursor) return;
    await dispatch(fetchUsers({ ...filters, limit: pageSize, cursor })).unwrap();
    setCursors((current) => {
      const next = [...current];
      next[nextPage - 1] = cursor ?? null;
      return next;
    });
    setPage(nextPage);
  }
  function resetAndLoad(nextFilters = filters, nextPageSize = pageSize) {
    setPage(1);
    setCursors([null]);
    dispatch(fetchUsers({ ...nextFilters, limit: nextPageSize }));
  }
  async function action(user, name, body) {
    try {
      await dispatch(
        runUserAction({ id: user.id, action: name, body }),
      ).unwrap();
      reload();
    } catch {
      /* rendered by slice */
    }
  }
  async function confirmRemove() {
    if (!confirmDelete) return;
    try {
      await dispatch(deleteUser(confirmDelete.id)).unwrap();
      setConfirmDelete(null);
      reload();
    } catch {
      /* rendered by slice */
    }
  }

  return (
    <div className="dashboard-page">
      <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-blue-600">
            Identity management
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
            İstifadəçilər
          </h1>
          <p className="mt-2 text-slate-500">
            Hesabları, statusları və rol təyinatlarını real vaxtda idarə edin.
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="size-4" />
          Yeni istifadəçi
        </Button>
      </header>
      <form
        className="dashboard-toolbar mb-4 grid gap-3 sm:grid-cols-[1fr_180px_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          resetAndLoad();
        }}
      >
        <label className="relative">
          <Search className="absolute left-3 top-3 size-4 text-slate-400" />
          <input
            className="field w-full pl-10"
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
            placeholder="Username, e-poçt və ya telefon"
            value={filters.search}
          />
        </label>
        <select
          className="field"
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          value={filters.status}
        >
          <option value="">Bütün statuslar</option>
          <option value="active">Aktiv</option>
          <option value="inactive">Deaktiv</option>
          <option value="locked">Kilidli</option>
        </select>
        <Button type="submit" variant="secondary">
          Axtar
        </Button>
        <label className="flex items-center gap-2 text-sm text-slate-500 sm:col-span-3">
          <input
            checked={filters.includeDeleted}
            onChange={(e) => {
              const next = { ...filters, includeDeleted: e.target.checked };
              setFilters(next);
              resetAndLoad(next);
            }}
            type="checkbox"
          />
          Silinənləri göstər
          <span className="text-xs text-slate-400">
            (əsas: zibil qutusu)
          </span>
        </label>
      </form>
      {error && items.length > 0 && (
        <p
          className="mb-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          role="alert"
        >
          {error.message}
        </p>
      )}
      {status === "loading" && items.length === 0 ? (
        <PageState type="loading" title="İstifadəçilər yüklənir" />
      ) : status === "failed" && items.length === 0 ? (
        <PageState
          actionLabel="Yenidən yoxla"
          description={error?.message}
          onAction={reload}
          title="İstifadəçilər alınmadı"
          type="error"
        />
      ) : (
        <div className="dashboard-table overflow-x-auto">
          <table className="w-full min-w-225 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500 dark:bg-slate-800/50">
              <tr>
                <th className="p-4">İstifadəçi</th>
                <th>Rollar</th>
                <th>Status</th>
                <th>Təsdiq</th>
                <th className="p-4 text-right">Əməliyyat</th>
              </tr>
            </thead>
            <tbody>
              {items.map((user) => {
                const isRoot = user.roles.some((role) => role.isRoot);
                return (
                  <tr
                    className="border-t border-slate-100 dark:border-slate-800"
                    key={user.id}
                  >
                    <td className="p-4">
                      <strong className="block text-slate-900 dark:text-white">
                        {[user.profile?.firstName, user.profile?.lastName]
                          .filter(Boolean)
                          .join(" ") || user.username}
                      </strong>
                      <small className="text-slate-500">
                        {user.email} · @{user.username}
                      </small>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {user.roles.map((role) => (
                          <span
                            className={`rounded-full px-2 py-1 text-xs font-semibold ${role.code === "CUSTOMER" ? "bg-cyan-50 text-cyan-800 ring-1 ring-cyan-200" : role.isRoot ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200" : "bg-indigo-50 text-indigo-700"}`}
                            key={role.id}
                            title={
                              role.code === "CUSTOMER"
                                ? "Owner Studio panelinə giriş verir"
                                : undefined
                            }
                          >
                            {role.code}
                            {role.code === "CUSTOMER" ? " · Studio" : ""}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`rounded-full px-2 py-1 text-xs font-semibold ${user.deletedAt ? "bg-red-50 text-red-700" : user.isLocked ? "bg-amber-50 text-amber-700" : user.isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}
                      >
                        {user.deletedAt
                          ? "Silinib"
                          : user.isLocked
                            ? "Kilidli"
                            : user.isActive
                              ? "Aktiv"
                              : "Deaktiv"}
                      </span>
                    </td>
                    <td className="text-slate-500">
                      {user.emailVerified ? "E-poçt ✓" : "Gözləyir"}
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end gap-1">
                        <IconButton
                          label="Rollar"
                          onClick={() => setRolesUser(user)}
                        >
                          <KeyRound />
                        </IconButton>
                        {user.deletedAt ? (
                          <IconButton
                            label="Bərpa et"
                            onClick={() => action(user, "restore")}
                          >
                            <RefreshCw />
                          </IconButton>
                        ) : (
                          !isRoot && (
                            <>
                              {user.isActive ? (
                                <IconButton
                                  label="Deaktiv et"
                                  onClick={() => action(user, "deactivate")}
                                >
                                  <UserX />
                                </IconButton>
                              ) : (
                                <IconButton
                                  label="Aktiv et"
                                  onClick={() => action(user, "activate")}
                                >
                                  <UserCheck />
                                </IconButton>
                              )}
                              {user.isLocked ? (
                                <IconButton
                                  label="Kilidi aç"
                                  onClick={() => action(user, "unlock")}
                                >
                                  <LockOpen />
                                </IconButton>
                              ) : (
                                <IconButton
                                  label="Kilidlə"
                                  onClick={() =>
                                    action(user, "lock", {
                                      reason: "Root panel action",
                                    })
                                  }
                                >
                                  <Lock />
                                </IconButton>
                              )}
                              <IconButton
                                label="Sil"
                                onClick={() => setConfirmDelete(user)}
                                tone="danger"
                              >
                                <Trash2 />
                              </IconButton>
                            </>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <CursorTablePagination
            hasMore={Boolean(pagination?.hasMore)}
            onPageChange={(nextPage) => void changePage(nextPage)}
            onPageSizeChange={(value) => {
              setPageSize(value);
              resetAndLoad(filters, value);
            }}
            page={page}
            pageSize={pageSize}
            rowCount={items.length}
          />
        </div>
      )}
      {mutationStatus === "loading" && (
        <p className="mt-3 text-sm text-slate-500">Əməliyyat icra olunur...</p>
      )}
      {createOpen && (
        <UserCreateModal
          onClose={() => setCreateOpen(false)}
          onCreated={() => {
            setCreateOpen(false);
            reload();
          }}
        />
      )}
      {rolesUser && (
        <UserRolesModal
          onClose={() => setRolesUser(null)}
          onSaved={() => {
            setRolesUser(null);
            reload();
          }}
          user={rolesUser}
        />
      )}
      {confirmDelete && (
        <ConfirmDialog
          busy={mutationStatus === "loading"}
          confirmLabel="Sil"
          description={`“${confirmDelete.username}” istifadəçisi silinsin?`}
          onClose={() => setConfirmDelete(null)}
          onConfirm={confirmRemove}
          title="İstifadəçini sil"
        />
      )}
    </div>
  );
}

export default UsersPage;

function IconButton({ children, label, onClick, tone }) {
  return (
    <button
      aria-label={label}
      className={`rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 [&>svg]:size-4 ${tone === "danger" ? "text-red-600" : "text-slate-500"}`}
      onClick={onClick}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}
