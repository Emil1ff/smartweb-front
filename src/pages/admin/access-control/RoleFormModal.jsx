import { useState } from "react";
import { useDispatch } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { createRole, updateRole } from "@/store/slices/iamSlice";

export function RoleFormModal({ role = null, onClose, onSaved }) {
  const dispatch = useDispatch();
  const isEdit = Boolean(role);
  const [form, setForm] = useState({
    name: role?.name ?? "",
    description: role?.description ?? "",
    color: role?.color ?? "#4f46e5",
    priority: role?.priority ?? 0,
  });
  const [state, setState] = useState({ loading: false, error: "" });

  function update(key) {
    return (event) =>
      setForm((current) => ({ ...current, [key]: event.target.value }));
  }

  async function submit(event) {
    event.preventDefault();
    setState({ loading: true, error: "" });
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || undefined,
      color: form.color || undefined,
      priority: Number(form.priority),
    };
    try {
      if (isEdit)
        await dispatch(
          updateRole({ id: role.id, version: role.version, ...payload }),
        ).unwrap();
      else await dispatch(createRole(payload)).unwrap();
      onSaved();
      onClose();
    } catch (error) {
      setState({
        loading: false,
        error: error?.message ?? "Rol yadda saxlanmadı.",
      });
      return;
    }
    setState({ loading: false, error: "" });
  }

  return (
    <Modal
      description={
        isEdit
          ? "Rol adını, rəngini və prioritetini yeniləyin."
          : "Platform üçün yeni rol yaradın."
      }
      onClose={onClose}
      title={isEdit ? `${role.name} rolunu redaktə et` : "Yeni rol"}
    >
      <form className="space-y-5 p-6" onSubmit={submit}>
        <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
          <span>Rol adı</span>
          <input
            className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-4 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
            maxLength={120}
            onChange={update("name")}
            required
            value={form.name}
          />
        </label>
        <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
          <span>Təsvir</span>
          <textarea
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
            maxLength={500}
            onChange={update("description")}
            rows={2}
            value={form.description}
          />
        </label>
        <div className="grid grid-cols-2 gap-4">
          <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
            <span>Rəng</span>
            <input
              className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-2 outline-none dark:border-slate-700 dark:bg-slate-900"
              onChange={update("color")}
              type="color"
              value={form.color}
            />
          </label>
          <label className="block text-sm font-bold text-slate-700 dark:text-slate-200">
            <span>Prioritet</span>
            <input
              className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-4 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900"
              min={0}
              onChange={update("priority")}
              required
              type="number"
              value={form.priority}
            />
          </label>
        </div>
        <p className="text-xs text-slate-400">
          Prioritet öz maksimum rolunuzdan aşağı olmalıdır, əks halda backend
          xəta qaytarır.
        </p>
        {state.error && (
          <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {state.error}
          </p>
        )}
        <div className="flex justify-end gap-3">
          <Button onClick={onClose} type="button" variant="secondary">
            Ləğv et
          </Button>
          <Button disabled={state.loading} type="submit">
            {state.loading ? "Saxlanılır..." : isEdit ? "Yadda saxla" : "Yarat"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
