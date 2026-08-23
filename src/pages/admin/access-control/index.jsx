import {
  KeyRound,
  Pencil,
  PlusCircle,
  PowerOff,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { PageState } from "@/components/ui/PageState";
import {
  deleteRole,
  fetchModules,
  fetchPermissions,
  fetchRolePermissions,
  fetchRoles,
  replaceRolePermissions,
  setIamStatus,
} from "@/store/slices/iamSlice";
import { RoleFormModal } from "./RoleFormModal";

export default function AccessControlPage() {
  const dispatch = useDispatch();
  const language = useSelector((state) => state.ui.language);
  const { roles, modules, permissions, status, mutationStatus, error } =
    useSelector((state) => state.iam);
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [permissionSearch, setPermissionSearch] = useState("");
  const [formRole, setFormRole] = useState(undefined);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [rowError, setRowError] = useState("");
  const selectedRole = roles.find((role) => role.id === selectedRoleId);
  const platformRoles = useMemo(
    () => roles.filter((role) => role.normalizedName !== "CUSTOMER"),
    [roles],
  );
  const customerRoles = useMemo(
    () => roles.filter((role) => role.normalizedName === "CUSTOMER"),
    [roles],
  );

  function load() {
    dispatch(fetchRoles());
    dispatch(fetchModules());
    dispatch(fetchPermissions());
  }
  useEffect(() => {
    dispatch(fetchRoles());
    dispatch(fetchModules());
    dispatch(fetchPermissions());
  }, [dispatch, language]);

  async function selectRole(role) {
    setSelectedRoleId(role.id);
    setRowError("");
    if (role.isRoot) {
      setSelectedIds([]);
      return;
    }
    const rolePermissions = await dispatch(
      fetchRolePermissions(role.id),
    ).unwrap();
    setSelectedIds(rolePermissions.map((permission) => permission.id));
  }

  const grouped = useMemo(() => {
    const query = permissionSearch.trim().toLowerCase();
    return modules
      .map((module) => ({
        ...module,
        permissions: permissions.filter(
          (permission) =>
            permission.moduleId === module.id ||
            permission.module?.id === module.id,
        ),
      }))
      .map((module) => ({
        ...module,
        permissions: query
          ? module.permissions.filter(
              (permission) =>
                permission.name.toLowerCase().includes(query) ||
                permission.code.toLowerCase().includes(query) ||
                module.name.toLowerCase().includes(query),
            )
          : module.permissions,
      }))
      .filter((module) => module.permissions.length > 0 || !query);
  }, [modules, permissions, permissionSearch]);

  const allPermissionIds = useMemo(
    () => permissions.map((permission) => permission.id),
    [permissions],
  );

  async function save() {
    if (!selectedRole || selectedRole.isRoot) return;
    setRowError("");
    try {
      await dispatch(
        replaceRolePermissions({
          id: selectedRole.id,
          version: selectedRole.version,
          permissionIds: selectedIds,
          reason: "Admin panel permission update",
        }),
      ).unwrap();
      dispatch(fetchRoles());
      dispatch(fetchRolePermissions(selectedRole.id));
    } catch (requestError) {
      setRowError(requestError?.message ?? "İcazələr yadda saxlanmadı.");
    }
  }

  async function toggleStatus() {
    if (!selectedRole) return;
    setRowError("");
    try {
      await dispatch(
        setIamStatus({
          resource: "roles",
          id: selectedRole.id,
          active: !selectedRole.isActive,
        }),
      ).unwrap();
      dispatch(fetchRoles());
    } catch (requestError) {
      setRowError(requestError?.message ?? "Rolun statusu dəyişdirilmədi.");
    }
  }

  async function removeRole() {
    if (!selectedRole) return;
    setRowError("");
    try {
      await dispatch(deleteRole(selectedRole.id)).unwrap();
      setConfirmRemove(false);
      setSelectedRoleId(null);
      setSelectedIds([]);
      dispatch(fetchRoles());
    } catch (requestError) {
      setConfirmRemove(false);
      setRowError(requestError?.message ?? "Rol silinmədi.");
    }
  }

  function toggleModulePermissions(modulePermissionIds, checked) {
    setSelectedIds((current) =>
      checked
        ? [...new Set([...current, ...modulePermissionIds])]
        : current.filter((id) => !modulePermissionIds.includes(id)),
    );
  }

  return (
    <div className="dashboard-page">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold text-indigo-600">
            Identity & Access Management
          </p>
          <h1 className="mt-2 text-3xl font-black text-slate-950">
            Rol və icazələr
          </h1>
          <p className="mt-2 text-slate-500">
            Platform adminlərinin edə biləcəyi əməliyyatları modul səviyyəsində
            idarə edin.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button onClick={load} variant="secondary">
            <RefreshCw className="size-4" />
            Yenilə
          </Button>
          <Button onClick={() => setFormRole(null)}>
            <PlusCircle className="size-4" />
            Yeni rol
          </Button>
        </div>
      </header>
      {status === "loading" && roles.length === 0 ? (
        <PageState title="IAM kataloqu yüklənir" type="loading" />
      ) : status === "failed" && roles.length === 0 ? (
        <PageState
          actionLabel="Yenidən yoxla"
          description={error?.message}
          onAction={load}
          title="IAM məlumatı alınmadı"
          type="error"
        />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[360px_1fr]">
          <aside className="dashboard-surface space-y-6 p-4">
            <div>
              <div className="mb-3 flex items-center gap-2 px-2">
                <ShieldCheck className="size-5 text-indigo-600" />
                <h2 className="font-bold text-slate-950">Platform rolları</h2>
              </div>
              <p className="mb-3 px-2 text-xs text-slate-400">
                Root panelinə giriş verən rollar. Aşağıdakı Owner Studio rolu
                ilə qarışdırmayın — onlar fərqli panellərə aiddir.
              </p>
              <div className="space-y-2">
                {platformRoles.map((role) => (
                  <RoleListItem
                    key={role.id}
                    onSelect={selectRole}
                    role={role}
                    selected={selectedRoleId === role.id}
                  />
                ))}
              </div>
            </div>
            {customerRoles.length > 0 && (
              <div className="border-t border-slate-100 pt-5">
                <div className="mb-3 flex items-center gap-2 px-2">
                  <Users className="size-5 text-cyan-600" />
                  <h2 className="font-bold text-slate-950">
                    Owner Studio rolu
                  </h2>
                </div>
                <p className="mb-3 px-2 text-xs text-slate-400">
                  Bu, Root paneli deyil — layihə sahiblərinin öz Studio-sunu
                  açan ayrıca roldur.
                </p>
                <div className="space-y-2">
                  {customerRoles.map((role) => (
                    <RoleListItem
                      accent="cyan"
                      key={role.id}
                      onSelect={selectRole}
                      role={role}
                      selected={selectedRoleId === role.id}
                    />
                  ))}
                </div>
              </div>
            )}
          </aside>
          <section className="dashboard-surface p-5">
            {!selectedRole ? (
              <div className="grid min-h-80 place-items-center text-center">
                <div>
                  <KeyRound className="mx-auto size-9 text-slate-300" />
                  <h2 className="mt-3 font-bold text-slate-800">
                    Redaktə etmək üçün rol seçin
                  </h2>
                </div>
              </div>
            ) : selectedRole.isRoot ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
                <h2 className="font-bold text-amber-900">Root rolu qorunur</h2>
                <p className="mt-2 text-sm text-amber-700">
                  Bu rol dəyişdirilə, silinə və icazələri məhdudlaşdırıla
                  bilməz. Effektiv icazə: <strong>*</strong>
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="font-bold text-slate-950">
                      {selectedRole.name} icazələri
                    </h2>
                    <p className="text-sm text-slate-400">
                      {selectedIds.length} icazə seçilib ·{" "}
                      {selectedRole.userCount ?? 0} istifadəçi
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      onClick={() => setFormRole(selectedRole)}
                      variant="secondary"
                    >
                      <Pencil className="size-4" />
                      Redaktə et
                    </Button>
                    <Button
                      disabled={
                        mutationStatus === "loading" ||
                        (selectedRole.isActive && selectedRole.isDefault)
                      }
                      onClick={toggleStatus}
                      title={
                        selectedRole.isActive && selectedRole.isDefault
                          ? "Default rol deaktiv edilə bilməz"
                          : undefined
                      }
                      variant="secondary"
                    >
                      {selectedRole.isActive ? (
                        <PowerOff className="size-4" />
                      ) : (
                        <Power className="size-4" />
                      )}
                      {selectedRole.isActive ? "Deaktiv et" : "Aktiv et"}
                    </Button>
                    <Button
                      disabled={
                        mutationStatus === "loading" || selectedRole.isDefault
                      }
                      onClick={() => setConfirmRemove(true)}
                      title={
                        selectedRole.isDefault
                          ? "Default rol silinə bilməz"
                          : undefined
                      }
                      variant="danger"
                    >
                      <Trash2 className="size-4" />
                      Sil
                    </Button>
                    <Button disabled={mutationStatus === "loading"} onClick={save}>
                      Yadda saxla
                    </Button>
                  </div>
                </div>
                {(error || rowError) && (
                  <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                    {rowError || error.message}
                  </p>
                )}
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <span className="relative min-w-55 flex-1">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                    <input
                      className="h-10 w-full rounded-xl border border-slate-200 pl-10 pr-4 text-sm outline-none focus:border-indigo-500"
                      onChange={(event) =>
                        setPermissionSearch(event.target.value)
                      }
                      placeholder="İcazə və ya modul axtar"
                      value={permissionSearch}
                    />
                  </span>
                  <button
                    className="text-sm font-bold text-indigo-600 hover:underline"
                    onClick={() => setSelectedIds(allPermissionIds)}
                    type="button"
                  >
                    Bütün icazələr
                  </button>
                  <button
                    className="text-sm font-bold text-slate-500 hover:underline"
                    onClick={() => setSelectedIds([])}
                    type="button"
                  >
                    Heç biri
                  </button>
                </div>
                <div className="mt-5 space-y-5">
                  {grouped.map((module) => {
                    const moduleIds = module.permissions.map((p) => p.id);
                    const allSelected =
                      moduleIds.length > 0 &&
                      moduleIds.every((id) => selectedIds.includes(id));
                    return (
                      <fieldset key={module.id}>
                        <legend className="mb-2 flex w-full items-center justify-between gap-3 text-sm font-bold text-slate-800">
                          <span>{module.name}</span>
                          {moduleIds.length > 0 && (
                            <button
                              className="text-xs font-bold text-indigo-600 hover:underline"
                              onClick={() =>
                                toggleModulePermissions(
                                  moduleIds,
                                  !allSelected,
                                )
                              }
                              type="button"
                            >
                              {allSelected ? "Hamısını sil" : "Hamısını seç"}
                            </button>
                          )}
                        </legend>
                        <div className="grid gap-2 md:grid-cols-2">
                          {module.permissions.map((permission) => (
                            <label
                              className="flex items-start gap-3 rounded-xl border border-slate-100 p-3 hover:bg-slate-50"
                              key={permission.id}
                            >
                              <input
                                checked={selectedIds.includes(permission.id)}
                                className="mt-1 size-4 accent-indigo-600"
                                onChange={() =>
                                  setSelectedIds((current) =>
                                    current.includes(permission.id)
                                      ? current.filter(
                                          (id) => id !== permission.id,
                                        )
                                      : [...current, permission.id],
                                  )
                                }
                                type="checkbox"
                              />
                              <span>
                                <strong className="block text-sm text-slate-800">
                                  {permission.name}
                                </strong>
                                <small className="text-slate-400">
                                  {permission.code}
                                </small>
                              </span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </div>
      )}
      {formRole !== undefined && (
        <RoleFormModal
          onClose={() => setFormRole(undefined)}
          onSaved={load}
          role={formRole}
        />
      )}
      {confirmRemove && selectedRole && (
        <ConfirmDialog
          busy={mutationStatus === "loading"}
          confirmLabel="Sil"
          description={`"${selectedRole.name}" rolunu silmək istədiyinizə əminsiniz?`}
          onClose={() => setConfirmRemove(false)}
          onConfirm={removeRole}
          title="Rolu sil"
        />
      )}
    </div>
  );
}

function RoleListItem({ accent = "indigo", onSelect, role, selected }) {
  const cyan = accent === "cyan";
  return (
    <button
      className={`w-full rounded-xl border p-4 text-left transition ${selected ? (cyan ? "border-cyan-300 bg-cyan-50" : "border-indigo-300 bg-indigo-50") : cyan ? "border-cyan-100 bg-cyan-50/40 hover:border-cyan-300" : "border-slate-100 hover:border-slate-300"}`}
      onClick={() => onSelect(role)}
      type="button"
    >
      <span className="flex items-center justify-between">
        <strong className="text-sm text-slate-900">{role.name}</strong>
        <span
          className={`size-2 rounded-full ${role.isActive ? "bg-emerald-500" : "bg-slate-300"}`}
        />
      </span>
      <small className="mt-1 block text-slate-400">
        {role.normalizedName} · prioritet {role.priority}
      </small>
      {cyan && (
        <span className="mt-2 inline-flex rounded-full bg-cyan-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-cyan-800">
          Owner Studio paneli
        </span>
      )}
      <small
        className={`mt-2 block font-semibold ${cyan ? "text-cyan-700" : "text-indigo-600"}`}
      >
        {role.isRoot ? "Bütün icazələr (*)" : `${role.permissionCount ?? 0} icazə`}
      </small>
    </button>
  );
}
