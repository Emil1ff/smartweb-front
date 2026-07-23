import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { createApplication } from "@/store/slices/applicationsSlice";

const initial = { name: "", slug: "", defaultLanguage: "az", templateKey: "blank", themeKey: "smart-light", visibility: "PRIVATE", accessMode: "SIMPLE", panelMode: "SINGLE", registrationMode: "CLOSED", layoutType: "SIDEBAR", panelName: "Əsas panel" };

export function ApplicationFormModal({ workspaceId, onClose, onCreated }) {
  const dispatch = useDispatch();
  const pending = useSelector((state) => state.applications.mutationStatus === "loading");
  const error = useSelector((state) => state.applications.error);
  const [form, setForm] = useState(initial);
  const set = (name, value) =>
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === "panelMode" && value === "MULTIPLE"
        ? { accessMode: "RBAC" }
        : {}),
    }));

  async function submit(event) {
    event.preventDefault();
    const input = { ...form };
    if (!input.slug.trim()) delete input.slug;
    const action = await dispatch(createApplication({ workspaceId, input }));
    if (createApplication.fulfilled.match(action)) onCreated(action.payload);
  }

  return <Modal description="Dashboard-un giriş, panel və görünüş qaydalarını seçin. Sonra Studio-da səhifələri quracaqsınız." onClose={onClose} title="Yeni dashboard sistemi"><form className="space-y-5 p-6" onSubmit={submit}>
    <Field label="Sistemin adı" required value={form.name} onChange={(value) => set("name", value)} />
    <Field label="Slug (boş saxlasanız avtomatik yaranır)" value={form.slug} onChange={(value) => set("slug", value)} />
    <div className="grid gap-4 sm:grid-cols-2">
      <Select label="Panel quruluşu" value={form.panelMode} onChange={(value) => set("panelMode", value)} options={[["SINGLE", "Tək panel"], ["MULTIPLE", "Çox panel"]]} />
      <Select label="Menyu quruluşu" value={form.layoutType} onChange={(value) => set("layoutType", value)} options={[["SIDEBAR", "Yan menyu"], ["TOPBAR", "Üst menyu"], ["HYBRID", "Hibrid"]]} />
      <Select disabled={form.panelMode === "MULTIPLE"} label="İcazə sistemi" value={form.accessMode} onChange={(value) => set("accessMode", value)} options={[["SIMPLE", "Sadə üzvlük"], ["RBAC", "Rol və icazələr"]]} />
      <Select label="Qeydiyyat" value={form.registrationMode} onChange={(value) => set("registrationMode", value)} options={[["CLOSED", "Bağlı"], ["INVITE_ONLY", "Yalnız dəvət"], ["PUBLIC", "Açıq qeydiyyat"]]} />
    </div>
    {form.panelMode === "MULTIPLE" && <p className="rounded-xl border border-indigo-100 bg-indigo-50 p-3 text-sm text-indigo-700">Hər panel üçün ayrıca auditoriya rolu avtomatik yaranacaq. İstifadəçi yalnız ona verilən rolların panellərinə daxil olacaq.</p>}
    <Field label="İlk panelin adı" required value={form.panelName} onChange={(value) => set("panelName", value)} />
    {error?.message && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error.message}</p>}
    <div className="flex justify-end gap-3 border-t border-slate-100 pt-5"><Button onClick={onClose} variant="secondary">Ləğv et</Button><Button disabled={pending || !form.name.trim()} type="submit">{pending ? "Yaradılır..." : "Dashboard yarat"}</Button></div>
  </form></Modal>;
}

function Field({ label, onChange, ...props }) { return <label className="block text-sm font-semibold text-slate-700">{label}<input className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100" onChange={(event) => onChange(event.target.value)} {...props} /></label>; }
function Select({ label, options, onChange, ...props }) { return <label className="block text-sm font-semibold text-slate-700">{label}<select className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none focus:border-indigo-500" onChange={(event) => onChange(event.target.value)} {...props}>{options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>; }
