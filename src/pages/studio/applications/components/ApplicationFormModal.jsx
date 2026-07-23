import { LayoutDashboard, PanelsTopLeft } from "lucide-react";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { createApplication } from "@/store/slices/applicationsSlice";

function initialForm(workspace) {
  return {
    name: workspace?.name ?? "",
    slug: "",
    defaultLanguage: "az",
    templateKey: "blank",
    themeKey: "smart-light",
    visibility: "PRIVATE",
    registrationMode: "CLOSED",
    layoutType: "SIDEBAR",
    panelName: "Admin panel",
  };
}

export function ApplicationFormModal({
  workspace,
  workspaceId,
  onClose,
  onCreated,
}) {
  const dispatch = useDispatch();
  const pending = useSelector(
    (state) => state.applications.mutationStatus === "loading",
  );
  const error = useSelector((state) => state.applications.error);
  const [form, setForm] = useState(() => initialForm(workspace));
  const set = (name, value) =>
    setForm((current) => ({ ...current, [name]: value }));

  async function submit(event) {
    event.preventDefault();
    const input = { ...form, name: form.name.trim() };
    if (!input.slug.trim()) delete input.slug;
    const action = await dispatch(
      createApplication({ workspaceId, input }),
    );
    if (createApplication.fulfilled.match(action)) onCreated(action.payload);
  }

  const isMultiple = workspace?.panelMode === "MULTIPLE";
  const TopologyIcon = isMultiple ? PanelsTopLeft : LayoutDashboard;

  return (
    <Modal
      description="Workspace yaradılıb, amma əsas sistem qurulmayıb. Bu addım onu təhlükəsiz şəkildə bərpa edir."
      onClose={onClose}
      title="Əsas sistemi qur"
    >
      <form className="space-y-5 p-6" onSubmit={submit}>
        <div className="flex gap-3 rounded-2xl border border-indigo-100 bg-indigo-50 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white">
            <TopologyIcon className="size-5" />
          </span>
          <div>
            <p className="font-bold text-slate-900">
              {isMultiple ? "Çoxpanelli sistem" : "Təkpanelli sistem"}
            </p>
            <p className="mt-1 text-sm leading-5 text-slate-600">
              {isMultiple
                ? "Admin və sonradan yaradılan digər panellər eyni məlumat modelini, auth sistemini və domeni paylaşacaq."
                : "Bir Admin dashboard-u yaradılacaq; landing səthi bu sistemə bağlı olacaq."}
            </p>
          </div>
        </div>

        <Field
          label="Sistemin adı"
          onChange={(value) => set("name", value)}
          required
          value={form.name}
        />
        <Field
          label="Slug (boş saxlasanız avtomatik yaranır)"
          onChange={(value) => set("slug", value)}
          value={form.slug}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Menyu quruluşu"
            onChange={(value) => set("layoutType", value)}
            options={[
              ["SIDEBAR", "Yan menyu"],
              ["TOPBAR", "Üst menyu"],
              ["HYBRID", "Hibrid"],
            ]}
            value={form.layoutType}
          />
          <Select
            label="Qeydiyyat"
            onChange={(value) => set("registrationMode", value)}
            options={[
              ["CLOSED", "Bağlı"],
              ["INVITE_ONLY", "Yalnız dəvət"],
              ["PUBLIC", "Açıq qeydiyyat"],
            ]}
            value={form.registrationMode}
          />
        </div>
        <Field
          label="İdarəetmə panelinin adı"
          onChange={(value) => set("panelName", value)}
          required
          value={form.panelName}
        />

        {error?.message && (
          <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error.message}
          </p>
        )}

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
          <Button onClick={onClose} variant="secondary">
            Ləğv et
          </Button>
          <Button disabled={pending || !form.name.trim()} type="submit">
            {pending ? "Qurulur..." : "Sistemi qur"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function Field({ label, onChange, ...props }) {
  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </label>
  );
}

function Select({ label, options, onChange, ...props }) {
  return (
    <label className="block text-sm font-semibold text-slate-700">
      {label}
      <select
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none focus:border-indigo-500"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      >
        {options.map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
