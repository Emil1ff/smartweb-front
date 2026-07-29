import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function LandingPageModal({
  page,
  onClose,
  onSave,
  saving,
}) {
  const [form, setForm] = useState(() => ({
    name: page?.name ?? "",
    slug: page?.slug ?? "",
    icon: page?.icon ?? "",
    status: page?.status ?? "ACTIVE",
    isHome: page?.isHome ?? false,
    presentation: {
      title: page?.presentation?.title ?? "",
      description: page?.presentation?.description ?? "",
      noIndex: page?.presentation?.noIndex ?? false,
    },
  }));
  const [error, setError] = useState("");
  const set = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const setPresentation = (key, value) =>
    setForm((current) => ({
      ...current,
      presentation: { ...current.presentation, [key]: value },
    }));

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!form.name.trim()) {
      setError("Səhifə adı boş ola bilməz.");
      return;
    }
    const input = {
      name: form.name.trim(),
      slug: optional(form.slug),
      icon: optional(form.icon),
      isHome: form.isHome,
      presentation: {
        title: optional(form.presentation.title),
        description: optional(form.presentation.description),
        noIndex: form.presentation.noIndex,
      },
      ...(page ? { status: form.status, version: page.version } : {}),
    };
    const result = await onSave(input);
    if (result?.error) setError(result.error);
  }

  return (
    <Modal
      description="URL, menyu adı və səhifəyə məxsus SEO məlumatlarını idarə edin."
      onClose={onClose}
      title={page ? "Landing səhifəsini redaktə et" : "Yeni landing səhifəsi"}
    >
      <form className="space-y-4 p-6" onSubmit={submit}>
        <Field
          autoFocus
          label="Səhifənin adı"
          maxLength={120}
          onChange={(value) => set("name", value)}
          required
          value={form.name}
        />
        <Field
          help="Boş saxlasanız server avtomatik yaradacaq."
          label="URL slug"
          maxLength={80}
          onChange={(value) =>
            set(
              "slug",
              value
                .toLowerCase()
                .replace(/[^a-z0-9-]/g, "-")
                .replace(/-{2,}/g, "-"),
            )
          }
          placeholder="about"
          value={form.slug}
        />
        <Field
          help="Məsələn: home, info, mail."
          label="İkon açarı"
          maxLength={80}
          onChange={(value) => set("icon", value)}
          value={form.icon}
        />
        {page && (
          <label className="block text-sm font-bold text-slate-700">
            Status
            <select
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal"
              onChange={(event) => set("status", event.target.value)}
              value={form.status}
            >
              <option value="ACTIVE">Aktiv</option>
              <option value="DRAFT">Draft</option>
              <option value="HIDDEN">Gizli</option>
            </select>
          </label>
        )}
        <label className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 p-4">
          <input
            checked={form.isHome}
            className="mt-0.5 size-4 accent-indigo-600"
            onChange={(event) => set("isHome", event.target.checked)}
            type="checkbox"
          />
          <span>
            <span className="block text-sm font-black">Ana səhifə et</span>
            <span className="mt-1 block text-xs text-slate-500">
              Saytın kök ünvanı bu səhifəni açacaq.
            </span>
          </span>
        </label>

        <div className="border-t border-slate-200 pt-5">
          <h3 className="font-black">Səhifə SEO-su</h3>
          <div className="mt-4 space-y-4">
            <Field
              label="Meta title"
              maxLength={60}
              onChange={(value) => setPresentation("title", value)}
              value={form.presentation.title}
            />
            <label className="block text-sm font-bold text-slate-700">
              Meta description
              <textarea
                className="mt-2 min-h-24 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-indigo-500"
                maxLength={160}
                onChange={(event) =>
                  setPresentation("description", event.target.value)
                }
                value={form.presentation.description}
              />
            </label>
            <label className="flex items-center gap-3 text-sm font-bold text-slate-700">
              <input
                checked={form.presentation.noIndex}
                className="size-4 accent-indigo-600"
                onChange={(event) =>
                  setPresentation("noIndex", event.target.checked)
                }
                type="checkbox"
              />
              Bu səhifəni indeksləmə
            </label>
          </div>
        </div>

        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">
            {error}
          </p>
        )}
        <footer className="flex justify-end gap-3 border-t border-slate-200 pt-5">
          <Button onClick={onClose} variant="secondary">
            Ləğv et
          </Button>
          <Button disabled={saving} type="submit">
            {saving ? "Saxlanılır..." : page ? "Saxla" : "Səhifə yarat"}
          </Button>
        </footer>
      </form>
    </Modal>
  );
}

function Field({ help, label, onChange, ...props }) {
  return (
    <label className="block text-sm font-bold text-slate-700">
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
      {help && (
        <span className="mt-1 block text-xs font-normal text-slate-400">
          {help}
        </span>
      )}
    </label>
  );
}

function optional(value) {
  const normalized = String(value ?? "").trim();
  return normalized || undefined;
}
