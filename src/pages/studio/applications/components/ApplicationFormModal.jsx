import { Check, LayoutDashboard, PanelsTopLeft, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { applicationsApi } from "@/services/api";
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
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [form, setForm] = useState(() => initialForm(workspace));
  const [catalog, setCatalog] = useState({
    status: "loading",
    templates: [],
    themes: [],
    error: "",
  });
  const set = (name, value) =>
    setForm((current) => ({ ...current, [name]: value }));

  useEffect(() => {
    const controller = new AbortController();
    applicationsApi
      .catalog(language, token, controller.signal)
      .then((response) => {
        const templates = response.data.templates ?? [];
        const themes = response.data.themes ?? [];
        setCatalog({ status: "ready", templates, themes, error: "" });
        setForm((current) => ({
          ...current,
          templateKey:
            templates.some((item) => item.key === current.templateKey)
              ? current.templateKey
              : templates[0]?.key ?? "blank",
          themeKey:
            themes.some((item) => item.key === current.themeKey)
              ? current.themeKey
              : themes[0]?.key ?? "smart-light",
        }));
      })
      .catch((catalogError) => {
        if (catalogError.name === "AbortError") return;
        setCatalog({
          status: "failed",
          templates: [],
          themes: [],
          error: catalogError.message,
        });
      });
    return () => controller.abort();
  }, [language, token]);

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

        <fieldset>
          <legend className="flex items-center gap-2 text-sm font-black text-slate-900">
            <Sparkles className="size-4 text-indigo-600" />
            Hazır dashboard şablonu
          </legend>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Şablon ilk paneli, səhifələri və uyğun komponentləri birlikdə qurur;
            sonradan hamısını ayrıca dəyişə bilərsiniz.
          </p>
          {catalog.status === "loading" ? (
            <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
              Şablon kataloqu hazırlanır...
            </p>
          ) : catalog.templates.length ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {catalog.templates.map((template) => {
                const selected = form.templateKey === template.key;
                const copy = dashboardTemplateCopy(template);
                return (
                  <label
                    className={`cursor-pointer rounded-2xl border p-4 transition ${
                      selected
                        ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100"
                        : "border-slate-200 hover:border-slate-300"
                    }`}
                    key={template.key}
                  >
                    <input
                      checked={selected}
                      className="sr-only"
                      name="dashboardTemplate"
                      onChange={() => set("templateKey", template.key)}
                      type="radio"
                    />
                    <DashboardTemplatePreview template={template} />
                    <span className="flex items-start justify-between gap-3">
                      <span>
                        <span className="block font-black text-slate-900">
                          {copy.name}
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-slate-500">
                          {copy.description}
                        </span>
                      </span>
                      {selected && (
                        <span className="grid size-6 shrink-0 place-items-center rounded-full bg-indigo-600 text-white">
                          <Check className="size-3.5" />
                        </span>
                      )}
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 rounded-xl bg-amber-50 p-4 text-xs text-amber-800">
              {catalog.error || "Aktiv dashboard şablonu tapılmadı."}
            </p>
          )}
        </fieldset>

        {catalog.themes.length > 0 && (
          <Select
            label="Başlanğıc dizaynı"
            onChange={(value) => set("themeKey", value)}
            options={catalog.themes.map((theme) => [theme.key, theme.name])}
            value={form.themeKey}
          />
        )}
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

function DashboardTemplatePreview({ template }) {
  const definition = template.definition ?? {};
  const panels = Array.isArray(definition.panels) ? definition.panels.length : 1;
  const pages = Array.isArray(definition.pages) ? definition.pages.length : 1;
  const blank = template.key === "blank";
  return (
    <span
      aria-hidden="true"
      className="mb-4 grid aspect-[16/8] grid-cols-[26%_1fr] overflow-hidden rounded-xl border border-slate-200 bg-slate-100"
    >
      <span className="bg-slate-950 p-2">
        <span className="block size-5 rounded-md bg-indigo-500" />
        <span className="mt-3 space-y-1.5">
          {[1, 2, 3].map((item) => (
            <span className="block h-1.5 rounded bg-white/15" key={item} />
          ))}
        </span>
      </span>
      {blank ? (
        <span className="grid place-items-center bg-white text-[10px] font-black uppercase tracking-wider text-slate-300">
          Boş dashboard
        </span>
      ) : (
        <span className="p-2.5">
          <span className="flex justify-between">
            <span className="h-2 w-16 rounded bg-slate-300" />
            <span className="size-4 rounded-full bg-indigo-500" />
          </span>
          <span className="mt-2 grid grid-cols-3 gap-1.5">
            {[1, 2, 3].map((item) => (
              <span className="h-7 rounded bg-white shadow-sm" key={item} />
            ))}
          </span>
          <span className="mt-2 block h-8 rounded bg-white shadow-sm" />
        </span>
      )}
      <span className="sr-only">
        {panels} panel, {pages} səhifə
      </span>
    </span>
  );
}

function dashboardTemplateCopy(template) {
  if (template.key === "blank")
    return {
      name: "Boş dashboard",
      description:
        "Paneli, səhifələri və məlumat görünüşlərini tamamilə özünüz qurun.",
    };
  if (template.key === "operations-dashboard")
    return {
      name: "Əməliyyat idarəetməsi",
      description:
        "Göstəricilər, gündəlik əməliyyatlar və idarəetmə səhifələri ilə hazır başlanğıc.",
    };
  return {
    name: template.name,
    description: template.description || "Hazır dashboard strukturu.",
  };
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
