import { KeyRound, RefreshCw, ShieldCheck } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { PageState } from "@/components/ui/PageState";
import {
  fetchModules,
  fetchPermissions,
  fetchRolePermissions,
  fetchRoles,
  replaceRolePermissions,
} from "@/store/slices/iamSlice";

export default function AccessControlPage() {
  const dispatch = useDispatch();
  const language = useSelector((state) => state.ui.language);
  const { roles, modules, permissions, status, mutationStatus, error } =
    useSelector((state) => state.iam);
  const [selectedRoleId, setSelectedRoleId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const selectedRole = roles.find((role) => role.id === selectedRoleId);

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
    if (role.isRoot) {
      setSelectedIds([]);
      return;
    }
    const rolePermissions = await dispatch(
      fetchRolePermissions(role.id),
    ).unwrap();
    setSelectedIds(rolePermissions.map((permission) => permission.id));
  }

  const grouped = useMemo(
    () =>
      modules.map((module) => ({
        ...module,
        permissions: permissions.filter(
          (permission) =>
            permission.moduleId === module.id ||
            permission.module?.id === module.id,
        ),
      })),
    [modules, permissions],
  );

  async function save() {
    if (!selectedRole || selectedRole.isRoot) return;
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
  }

  return (
    <div className="dashboard-page">
      <header className="mb-7 flex items-end justify-between gap-4">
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
        <Button onClick={load} variant="secondary">
          <RefreshCw className="size-4" />
          Yenilə
        </Button>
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
          <aside className="dashboard-surface p-4">
            <div className="mb-3 flex items-center gap-2 px-2">
              <ShieldCheck className="size-5 text-indigo-600" />
              <h2 className="font-bold text-slate-950">Sistem rolları</h2>
            </div>
            <div className="space-y-2">
              {roles.map((role) => {
                const customer = role.normalizedName === "CUSTOMER";
                return (
                  <button
                    className={`w-full rounded-xl border p-4 text-left transition ${selectedRoleId === role.id ? (customer ? "border-cyan-300 bg-cyan-50" : "border-indigo-300 bg-indigo-50") : customer ? "border-cyan-100 bg-cyan-50/40 hover:border-cyan-300" : "border-slate-100 hover:border-slate-300"}`}
                    key={role.id}
                    onClick={() => selectRole(role)}
                    type="button"
                  >
                    <span className="flex items-center justify-between">
                      <strong className="text-sm text-slate-900">
                        {role.name}
                      </strong>
                      <span
                        className={`size-2 rounded-full ${role.isActive ? "bg-emerald-500" : "bg-slate-300"}`}
                      />
                    </span>
                    <small className="mt-1 block text-slate-400">
                      {role.normalizedName} · prioritet {role.priority}
                    </small>
                    {customer && (
                      <span className="mt-2 inline-flex rounded-full bg-cyan-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-cyan-800">
                        Owner Studio paneli
                      </span>
                    )}
                    <small
                      className={`mt-2 block font-semibold ${customer ? "text-cyan-700" : "text-indigo-600"}`}
                    >
                      {role.isRoot
                        ? "Bütün icazələr (*)"
                        : `${role.permissionCount ?? 0} icazə`}
                    </small>
                  </button>
                );
              })}
            </div>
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
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <div>
                    <h2 className="font-bold text-slate-950">
                      {selectedRole.name} icazələri
                    </h2>
                    <p className="text-sm text-slate-400">
                      {selectedIds.length} icazə seçilib
                    </p>
                  </div>
                  <Button
                    disabled={mutationStatus === "loading"}
                    onClick={save}
                  >
                    Yadda saxla
                  </Button>
                </div>
                {error && (
                  <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
                    {error.message}
                  </p>
                )}
                <div className="mt-5 space-y-5">
                  {grouped.map((module) => (
                    <fieldset key={module.id}>
                      <legend className="mb-2 text-sm font-bold text-slate-800">
                        {module.name}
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
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
