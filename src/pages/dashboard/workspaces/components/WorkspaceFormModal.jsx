import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import {
  createWorkspace,
  updateWorkspace,
} from "@/store/slices/workspacesSlice";

export function WorkspaceFormModal({ workspace, onClose, onCreated }) {
  const dispatch = useDispatch();
  const mutationStatus = useSelector(
    (state) => state.workspaces.mutationStatus,
  );
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    name: workspace?.name ?? "",
    slug: workspace?.slug ?? "",
    type: workspace?.type ?? "PERSONAL",
  });

  async function submit(event) {
    event.preventDefault();
    setError("");
    const name = form.name.trim();
    if (!name) return setError("Ad boş ola bilməz.");
    try {
      if (workspace) {
        await dispatch(
          updateWorkspace({
            id: workspace.id,
            name,
            version: workspace.version,
          }),
        ).unwrap();
      } else {
        const input = { name, type: form.type };
        if (form.slug.trim()) input.slug = form.slug.trim().toLowerCase();
        const created = await dispatch(createWorkspace(input)).unwrap();
        onClose();
        onCreated?.(created);
        return;
      }
      onClose();
    } catch (requestError) {
      setError(requestError?.message ?? "Əməliyyat tamamlanmadı.");
    }
  }

  return (
    <Modal
      description={
        workspace
          ? "Adı dəyişin; versiya server tərəfindən yoxlanacaq."
          : "Yeni sistem üçün əsas iş sahəsini yaradın."
      }
      onClose={onClose}
      title={workspace ? "İş sahəsini redaktə et" : "Yeni iş sahəsi"}
    >
      <form className="space-y-5 p-6" onSubmit={submit}>
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Ad
          <input
            autoFocus
            className="field mt-2 w-full"
            maxLength={120}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
            value={form.name}
          />
        </label>
        {!workspace && (
          <>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Slug{" "}
              <span className="font-normal text-slate-400">
                (boş olsa avtomatik yaranır)
              </span>
              <input
                className="field mt-2 w-full"
                maxLength={80}
                onChange={(e) =>
                  setForm({
                    ...form,
                    slug: e.target.value.replace(/[^a-z0-9-]/g, ""),
                  })
                }
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                placeholder="meselen-acme-studio"
                value={form.slug}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Növ
              <select
                className="field mt-2 w-full"
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                value={form.type}
              >
                <option value="PERSONAL">Şəxsi</option>
                <option value="COMPANY">Şirkət</option>
              </select>
            </label>
          </>
        )}
        {error && (
          <p
            className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            role="alert"
          >
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-5 dark:border-slate-800">
          <Button onClick={onClose} variant="secondary">
            Ləğv et
          </Button>
          <Button disabled={mutationStatus === "loading"} type="submit">
            {mutationStatus === "loading" ? "Saxlanılır..." : "Saxla"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
