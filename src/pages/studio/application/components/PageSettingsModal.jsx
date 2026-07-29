import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function PageSettingsModal({
  error,
  page,
  saving,
  onClose,
  onSave,
}) {
  const initial = useMemo(() => pageForm(page), [page]);
  const [form, setForm] = useState(initial);
  const [validationError, setValidationError] = useState("");
  const set = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));

  function submit(event) {
    event.preventDefault();
    const name = form.name.trim();
    const slug = form.slug.trim();
    if (!name) return setValidationError("Səhifənin adı boş ola bilməz.");
    if (!SLUG_PATTERN.test(slug))
      return setValidationError(
        "URL yalnız kiçik hərf, rəqəm və aralarında defis saxlamalıdır.",
      );

    const permissionCodes = form.permissionCodes
      .split(",")
      .map((code) => code.trim())
      .filter(Boolean);
    if (form.visibility === "PERMISSIONS" && !permissionCodes.length)
      return setValidationError(
        "İcazəli görünüş üçün ən azı bir permission kodu yazın.",
      );

    const presentation = { ...(page.presentation ?? {}) };
    if (form.description.trim())
      presentation.description = form.description.trim();
    else delete presentation.description;

    setValidationError("");
    onSave({
      name,
      slug,
      icon: form.icon.trim(),
      status: form.status,
      isHome: form.isHome,
      accessPolicy: accessPolicy(form.visibility, permissionCodes),
      presentation,
      version: page.version,
    });
  }

  return (
    <Modal
      description="Menyuda görünən adı, URL-i, giriş qaydasını və ana səhifə davranışını idarə edin."
      title="Səhifə parametrləri"
      onClose={onClose}
    >
      <form className="space-y-5 p-6" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            autoFocus
            label="Səhifənin adı"
            maxLength={120}
            value={form.name}
            onChange={(value) => set("name", value)}
          />
          <Field
            hint="Məsələn: randevular"
            label="URL adı"
            maxLength={80}
            value={form.slug}
            onChange={(value) => set("slug", normalizeSlug(value))}
          />
          <Field
            hint="İstəyə bağlı ikon açarı"
            label="İkon"
            maxLength={80}
            placeholder="calendar"
            value={form.icon}
            onChange={(value) => set("icon", value)}
          />
          <Select
            label="Yayım vəziyyəti"
            options={[
              ["ACTIVE", "Aktiv — menyuda göstər"],
              ["DRAFT", "Qaralama — hələ hazır deyil"],
              ["HIDDEN", "Gizli — menyuda göstərmə"],
            ]}
            value={form.status}
            onChange={(value) => set("status", value)}
          />
        </div>

        <Field
          hint="Studio daxilində səhifənin məqsədini xatırlamaq üçün qısa qeyd."
          label="Qısa təsvir"
          maxLength={240}
          value={form.description}
          onChange={(value) => set("description", value)}
        />

        <Select
          label="Səhifəni kim görə bilər?"
          options={[
            ["EVERYONE", "Panelə daxil olan hər kəs"],
            ["OWNER", "Yalnız sistemi yaradan şəxs"],
            ["PERMISSIONS", "Seçilmiş permission-ları olanlar"],
          ]}
          value={form.visibility}
          onChange={(value) => set("visibility", value)}
        />
        {form.visibility === "PERMISSIONS" && (
          <Field
            hint="Kodları vergüllə ayırın. Məsələn: appointment.View, patient.View"
            label="Permission kodları"
            value={form.permissionCodes}
            onChange={(value) => set("permissionCodes", value)}
          />
        )}

        <label className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <input
            checked={form.isHome}
            className="mt-0.5 size-4 accent-indigo-600"
            type="checkbox"
            onChange={(event) => set("isHome", event.target.checked)}
          />
          <span>
            <span className="block text-sm font-black text-slate-800">
              Bu panelin ana səhifəsi olsun
            </span>
            <span className="mt-1 block text-xs leading-5 text-slate-500">
              İstifadəçi panelə daxil olanda ilk olaraq bu səhifə açılacaq.
            </span>
          </span>
        </label>

        {(validationError || error) && (
          <div
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700"
            role="alert"
          >
            {validationError || error}
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
          <Button
            className="w-full sm:w-auto"
            disabled={saving}
            variant="secondary"
            onClick={onClose}
          >
            Ləğv et
          </Button>
          <Button
            className="w-full sm:w-auto"
            disabled={saving}
            type="submit"
          >
            {saving ? "Saxlanılır..." : "Parametrləri saxla"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function pageForm(page) {
  const policy = page.accessPolicy ?? {};
  const permissionCodes = Array.isArray(policy.permissionCodes)
    ? policy.permissionCodes
    : [];
  const visibility = policy.ownerOnly
    ? "OWNER"
    : permissionCodes.length
      ? "PERMISSIONS"
      : "EVERYONE";

  return {
    name: page.name ?? "",
    slug: page.slug ?? "",
    icon: page.icon ?? "",
    status: page.status ?? "DRAFT",
    description: page.presentation?.description ?? "",
    isHome: Boolean(page.isHome),
    visibility,
    permissionCodes: permissionCodes.join(", "),
  };
}

function accessPolicy(visibility, permissionCodes) {
  if (visibility === "OWNER")
    return { ownerOnly: true, permissionCodes: [], match: "ALL" };
  if (visibility === "PERMISSIONS")
    return { ownerOnly: false, permissionCodes, match: "ALL" };
  return { ownerOnly: false, permissionCodes: [], match: "ALL" };
}

function normalizeSlug(value) {
  return value
    .toLocaleLowerCase("az-AZ")
    .replace(/[əƏ]/g, "e")
    .replace(/[ıİ]/g, "i")
    .replace(/[öÖ]/g, "o")
    .replace(/[üÜ]/g, "u")
    .replace(/[şŞ]/g, "s")
    .replace(/[çÇ]/g, "c")
    .replace(/[ğĞ]/g, "g")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function Field({ hint, label, onChange, ...props }) {
  return (
    <label className="block text-sm font-bold text-slate-700">
      {label}
      {hint && (
        <span className="mt-1 block text-xs font-normal leading-5 text-slate-400">
          {hint}
        </span>
      )}
      <input
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </label>
  );
}

function Select({ label, options, onChange, ...props }) {
  return (
    <label className="block text-sm font-bold text-slate-700">
      {label}
      <select
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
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
