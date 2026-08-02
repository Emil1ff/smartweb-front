import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

export function LandingSiteSettingsModal({
  landing,
  onClose,
  onSave,
  saving,
}) {
  const [form, setForm] = useState(() => ({
    title: landing.title ?? "",
    description: landing.description ?? "",
    visibility: landing.visibility ?? "PUBLIC",
    enabled: landing.enabled ?? false,
    structureMode: landing.structureMode ?? "SINGLE_PAGE",
    seo: {
      title: landing.seo?.title ?? "",
      description: landing.seo?.description ?? "",
      keywords: landing.seo?.keywords?.join(", ") ?? "",
      canonicalPath: landing.seo?.canonicalPath ?? "",
      noIndex: landing.seo?.noIndex ?? false,
      ogTitle: landing.seo?.ogTitle ?? "",
      ogDescription: landing.seo?.ogDescription ?? "",
    },
    settings: {
      showPoweredBy: landing.settings?.showPoweredBy ?? true,
      cookieBanner: landing.settings?.cookieBanner ?? false,
      navigationBehavior:
        landing.settings?.navigationBehavior ?? "STATIC",
      theme: {
        primaryColor: landing.settings?.theme?.primaryColor ?? "#4f46e5",
        accentColor: landing.settings?.theme?.accentColor ?? "#06b6d4",
        backgroundColor:
          landing.settings?.theme?.backgroundColor ?? "#f8fafc",
        surfaceColor: landing.settings?.theme?.surfaceColor ?? "#ffffff",
        fontFamily: landing.settings?.theme?.fontFamily ?? "MODERN",
      },
    },
  }));
  const [error, setError] = useState("");
  const set = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const setNested = (group, key, value) =>
    setForm((current) => ({
      ...current,
      [group]: { ...current[group], [key]: value },
    }));

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (!form.title.trim()) {
      setError("Sayt adı boş ola bilməz.");
      return;
    }
    const keywords = form.seo.keywords
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => item.slice(0, 50))
      .slice(0, 20);
    const result = await onSave({
      title: form.title.trim(),
      description: optional(form.description),
      visibility: form.visibility,
      enabled: form.enabled,
      structureMode: form.structureMode,
      seo: {
        title: optional(form.seo.title),
        description: optional(form.seo.description),
        keywords,
        canonicalPath: optional(form.seo.canonicalPath),
        noIndex: form.seo.noIndex,
        ogTitle: optional(form.seo.ogTitle),
        ogDescription: optional(form.seo.ogDescription),
      },
      settings: form.settings,
      version: landing.version,
    });
    if (result?.error) setError(result.error);
  }

  return (
    <Modal
      description="Görünürlük, SEO və naviqasiya davranışını təhlükəsiz server konfiqurasiyası kimi saxlayın."
      onClose={onClose}
      size="wide"
      title="Landing sayt tənzimləmələri"
    >
      <form className="space-y-6 p-6" onSubmit={submit}>
        <section>
          <SectionTitle title="Əsas məlumatlar" />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field
              label="Saytın adı"
              maxLength={120}
              onChange={(value) => set("title", value)}
              required
              value={form.title}
            />
            <Select
              label="Görünürlük"
              onChange={(value) => set("visibility", value)}
              options={[
                ["PUBLIC", "İctimai"],
                ["PRIVATE", "Yalnız sistem üzvləri"],
              ]}
              value={form.visibility}
            />
            <Select
              label="Sayt quruluşu"
              onChange={(value) => set("structureMode", value)}
              options={[
                ["SINGLE_PAGE", "Tək səhifə — bölmələrə sürüşmə"],
                ["MULTI_PAGE", "Çox səhifə — ayrıca URL-lər"],
              ]}
              value={form.structureMode}
            />
          </div>
          <Textarea
            label="Qısa təsvir"
            maxLength={500}
            onChange={(value) => set("description", value)}
            value={form.description}
          />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Check
              checked={form.enabled}
              description="Aktiv olduqda yayımlanmış landing runtime-dan açıla bilər."
              label="Landing aktivdir"
              onChange={(value) => set("enabled", value)}
            />
            <Check
              checked={form.settings.showPoweredBy}
              description="Footer-də SmartWeb imzasını göstərir."
              label="Powered by SmartWeb"
              onChange={(value) =>
                setNested("settings", "showPoweredBy", value)
              }
            />
            <Check
              checked={form.settings.cookieBanner}
              description="Cookie bildirişi üçün runtime konfiqurasiyasını aktiv edir."
              label="Cookie bildirişi"
              onChange={(value) =>
                setNested("settings", "cookieBanner", value)
              }
            />
            <Select
              label="Naviqasiya davranışı"
              onChange={(value) =>
                setNested("settings", "navigationBehavior", value)
              }
              options={[
                ["STATIC", "Səhifə ilə hərəkət edir"],
                ["FIXED", "Yuxarıda sabit qalır"],
              ]}
              value={form.settings.navigationBehavior}
            />
          </div>
          <p className="mt-4 rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs font-semibold leading-5 text-blue-800">
            Aktivlik və görünürlük dəyişiklikləri canlı sayta yalnız növbəti
            yayım uğurla tamamlandıqdan sonra tətbiq olunur.
          </p>
        </section>

        <section className="border-t border-slate-200 pt-6">
          <SectionTitle
            description="Hazır palitra seçin və ya brend rənglərini ayrıca dəyişin. Dəyişiklik preview və canlı landing-də eyni görünür."
            title="Rənglər və şrift"
          />
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {COLOR_PRESETS.map((preset) => {
              const active =
                form.settings.theme.primaryColor === preset.primary &&
                form.settings.theme.accentColor === preset.accent;
              return (
                <button
                  aria-pressed={active}
                  className={`rounded-2xl border p-3 text-left transition ${
                    active
                      ? "border-indigo-500 ring-2 ring-indigo-100"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                  key={preset.name}
                  onClick={() =>
                    setNested("settings", "theme", {
                      ...form.settings.theme,
                      primaryColor: preset.primary,
                      accentColor: preset.accent,
                      backgroundColor: preset.background,
                      surfaceColor: preset.surface,
                    })
                  }
                  type="button"
                >
                  <span className="flex gap-1.5">
                    {[preset.primary, preset.accent, preset.background].map(
                      (color) => (
                        <span
                          className="size-7 rounded-full border border-black/10"
                          key={color}
                          style={{ backgroundColor: color }}
                        />
                      ),
                    )}
                  </span>
                  <span className="mt-3 block text-sm font-black">
                    {preset.name}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <ColorField
              label="Əsas rəng"
              onChange={(value) =>
                setNested("settings", "theme", {
                  ...form.settings.theme,
                  primaryColor: value,
                })
              }
              value={form.settings.theme.primaryColor}
            />
            <ColorField
              label="Vurğu rəngi"
              onChange={(value) =>
                setNested("settings", "theme", {
                  ...form.settings.theme,
                  accentColor: value,
                })
              }
              value={form.settings.theme.accentColor}
            />
            <ColorField
              label="Fon rəngi"
              onChange={(value) =>
                setNested("settings", "theme", {
                  ...form.settings.theme,
                  backgroundColor: value,
                })
              }
              value={form.settings.theme.backgroundColor}
            />
            <ColorField
              label="Kart rəngi"
              onChange={(value) =>
                setNested("settings", "theme", {
                  ...form.settings.theme,
                  surfaceColor: value,
                })
              }
              value={form.settings.theme.surfaceColor}
            />
          </div>
          <div className="mt-4 max-w-sm">
            <Select
              label="Şrift xarakteri"
              onChange={(value) =>
                setNested("settings", "theme", {
                  ...form.settings.theme,
                  fontFamily: value,
                })
              }
              options={[
                ["MODERN", "Modern və neytral"],
                ["CLASSIC", "Klassik və ciddi"],
                ["ROUNDED", "Yumşaq və dostcanlı"],
              ]}
              value={form.settings.theme.fontFamily}
            />
          </div>
        </section>

        <section className="border-t border-slate-200 pt-6">
          <SectionTitle
            description="Axtarış sistemi və sosial paylaşım məlumatları."
            title="SEO"
          />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field
              label="Meta title"
              maxLength={60}
              onChange={(value) => setNested("seo", "title", value)}
              value={form.seo.title}
            />
            <Field
              label="Canonical path"
              maxLength={200}
              onChange={(value) =>
                setNested("seo", "canonicalPath", value)
              }
              placeholder="/"
              value={form.seo.canonicalPath}
            />
          </div>
          <Textarea
            label="Meta description"
            maxLength={160}
            onChange={(value) =>
              setNested("seo", "description", value)
            }
            value={form.seo.description}
          />
          <Field
            help="Vergüllə ayırın. Ən çox 20 açar söz saxlanılır."
            label="Açar sözlər"
            onChange={(value) => setNested("seo", "keywords", value)}
            value={form.seo.keywords}
          />
          <div className="mt-4">
            <Field
              label="Open Graph title"
              maxLength={70}
              onChange={(value) => setNested("seo", "ogTitle", value)}
              value={form.seo.ogTitle}
            />
          </div>
          <Textarea
            label="Open Graph description"
            maxLength={200}
            onChange={(value) =>
              setNested("seo", "ogDescription", value)
            }
            value={form.seo.ogDescription}
          />
          <Check
            checked={form.seo.noIndex}
            description="Saytı axtarış sistemlərinin indeksinə daxil etməməyi tələb edir."
            label="No index"
            onChange={(value) => setNested("seo", "noIndex", value)}
          />
        </section>

        {error && <ErrorMessage>{error}</ErrorMessage>}
        <footer className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
          <Button onClick={onClose} variant="secondary">
            Ləğv et
          </Button>
          <Button disabled={saving} type="submit">
            {saving ? "Saxlanılır..." : "Dəyişiklikləri saxla"}
          </Button>
        </footer>
      </form>
    </Modal>
  );
}

const COLOR_PRESETS = [
  {
    name: "Texno enerji",
    primary: "#f97316",
    accent: "#ef4444",
    background: "#fff7ed",
    surface: "#ffffff",
  },
  {
    name: "Smart indigo",
    primary: "#4f46e5",
    accent: "#06b6d4",
    background: "#f8fafc",
    surface: "#ffffff",
  },
  {
    name: "Emerald biznes",
    primary: "#059669",
    accent: "#14b8a6",
    background: "#f0fdf4",
    surface: "#ffffff",
  },
];

function ColorField({ label, onChange, value }) {
  return (
    <label className="block text-sm font-bold text-slate-700">
      {label}
      <span className="mt-2 flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2">
        <input
          className="size-9 cursor-pointer rounded-lg border-0 bg-transparent p-0"
          onChange={(event) => onChange(event.target.value)}
          type="color"
          value={value}
        />
        <span className="text-xs font-semibold uppercase text-slate-500">
          {value}
        </span>
      </span>
    </label>
  );
}

function SectionTitle({ title, description }) {
  return (
    <div>
      <h3 className="font-black text-slate-900">{title}</h3>
      {description && (
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      )}
    </div>
  );
}

function Field({ label, help, onChange, ...props }) {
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

function Textarea({ label, onChange, ...props }) {
  return (
    <label className="mt-4 block text-sm font-bold text-slate-700">
      {label}
      <textarea
        className="mt-2 min-h-24 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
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

function Check({ checked, description, label, onChange }) {
  return (
    <label className="flex cursor-pointer gap-3 rounded-xl border border-slate-200 bg-white p-4">
      <input
        checked={checked}
        className="mt-0.5 size-4 accent-indigo-600"
        onChange={(event) => onChange(event.target.checked)}
        type="checkbox"
      />
      <span>
        <span className="block text-sm font-bold text-slate-800">{label}</span>
        <span className="mt-1 block text-xs leading-5 text-slate-500">
          {description}
        </span>
      </span>
    </label>
  );
}

function ErrorMessage({ children }) {
  return (
    <p className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-700">
      {children}
    </p>
  );
}

function optional(value) {
  const normalized = String(value ?? "").trim();
  return normalized || undefined;
}
