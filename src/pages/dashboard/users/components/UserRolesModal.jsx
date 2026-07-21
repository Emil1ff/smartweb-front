import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { replaceUserRoles } from "@/store/slices/usersSlice";

export function UserRolesModal({ user, onSaved, onClose }) {
  const dispatch = useDispatch();
  const roles = useSelector((state) => state.iam.roles).filter(
    (role) => role.isActive,
  );
  const busy = useSelector((state) => state.users.mutationStatus) === "loading";
  const [selected, setSelected] = useState(user.roles.map((role) => role.id));
  const [error, setError] = useState("");

  async function save() {
    try {
      await dispatch(
        replaceUserRoles({ id: user.id, roleIds: selected }),
      ).unwrap();
      onSaved();
    } catch (requestError) {
      setError(requestError?.message ?? "Rollar yenilənmədi.");
    }
  }

  return (
    <Modal
      description={`${user.email} hesabının effektiv rolları`}
      onClose={onClose}
      title="İstifadəçi rolları"
    >
      <div className="space-y-4 p-6">
        {roles.map((role) => {
          const customer = role.normalizedName === "CUSTOMER";
          return (
            <label
              className={`flex items-center gap-3 rounded-xl border p-4 ${role.isRoot ? "border-amber-200 bg-amber-50/50 dark:border-amber-900 dark:bg-amber-950/20" : customer ? "border-cyan-200 bg-cyan-50/60" : "border-slate-200 dark:border-slate-700"}`}
              key={role.id}
            >
              <input
                checked={selected.includes(role.id)}
                className={`size-4 ${customer ? "accent-cyan-600" : "accent-blue-600"}`}
                onChange={() =>
                  setSelected(
                    selected.includes(role.id)
                      ? selected.filter((id) => id !== role.id)
                      : [...selected, role.id],
                  )
                }
                type="checkbox"
              />
              <span>
                <strong className="block text-sm text-slate-900 dark:text-white">
                  {role.name}
                </strong>
                <small
                  className={
                    customer ? "font-semibold text-cyan-700" : "text-slate-500"
                  }
                >
                  Prioritet {role.priority}
                  {role.isRoot
                    ? " · bütün icazələr (*)"
                    : customer
                      ? " · Owner Studio panelinə giriş"
                      : ""}
                </small>
              </span>
            </label>
          );
        })}
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button onClick={onClose} variant="secondary">
            Ləğv et
          </Button>
          <Button disabled={busy} onClick={save}>
            {busy ? "Saxlanılır..." : "Rolları saxla"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
