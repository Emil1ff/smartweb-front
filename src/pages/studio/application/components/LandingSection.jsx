import {
  ArrowDown,
  ArrowUp,
  BarChart3,
  Check,
  FilePlus2,
  Globe2,
  Inbox,
  Laptop,
  LayoutTemplate,
  MoreHorizontal,
  Pencil,
  Plus,
  Settings2,
  Smartphone,
  Tablet,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import { PageState } from "@/components/ui/PageState";
import {
  componentDefinition,
  componentLayoutPayload,
  LANDING_COMPONENTS,
  newLandingComponentInput,
} from "@/features/landing/landingComponents";
import { LandingComponent } from "@/features/landing/LandingRenderer";
import { landingApi, publishingApi } from "@/services/api";
import {
  applyLandingTemplate,
  bootstrapLanding,
  createLandingComponent,
  createLandingPage,
  createLandingSite,
  deleteLandingComponent,
  deleteLandingPage,
  reorderLandingComponents,
  selectLandingPage,
  updateLandingComponent,
  updateLandingPage,
  updateLandingSite,
} from "@/store/slices/landingSlice";
import { LandingComponentModal } from "./LandingComponentModal";
import { LandingPageModal } from "./LandingPageModal";
import { LandingSiteSettingsModal } from "./LandingSiteSettingsModal";

export function LandingSection({ application, applicationId }) {
  const dispatch = useDispatch();
  const landing = useSelector((state) => state.landing);
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [dialog, setDialog] = useState(null);
  const [device, setDevice] = useState("desktop");
  const [previewing, setPreviewing] = useState(false);
  const [localError, setLocalError] = useState("");
  const [submissionState, setSubmissionState] = useState({
    status: "idle",
    items: [],
    unread: 0,
    error: "",
  });
  const [analyticsState, setAnalyticsState] = useState({
    status: "idle",
    data: null,
    error: "",
  });

  useEffect(() => {
    dispatch(bootstrapLanding(applicationId));
  }, [applicationId, dispatch, language]);

  const selectedPage =
    landing.pages.find((page) => page.id === landing.selectedPageId) ??
    landing.pages.find((page) => page.isHome) ??
    landing.pages[0] ??
    null;
  const components = selectedPage
    ? landing.componentsByPage[selectedPage.id] ?? []
    : [];
  const saving = landing.mutationStatus === "loading";

  async function mutation(thunk, close = true) {
    setLocalError("");
    const result = await dispatch(thunk);
    if (result.type.endsWith("/rejected")) {
      const message = result.payload?.message ?? "Sorğu tamamlanmadı.";
      setLocalError(message);
      return { error: message };
    }
    if (close) setDialog(null);
    return { data: result.payload };
  }

  async function openPreview() {
    const tab = window.open("about:blank", "_blank");
    setPreviewing(true);
    setLocalError("");
    try {
      const response = await publishingApi.createPreview(
        language,
        token,
        applicationId,
        { ttlSeconds: 300 },
      );
      const runtimePath = response.data.previewToken.runtimePath.replace(
        /\/$/,
        "",
      );
      const url = `${runtimePath}/site${
        selectedPage?.isHome ? "" : `/${selectedPage?.slug ?? ""}`
      }`;
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (error) {
      tab?.close();
      setLocalError(error.message);
    } finally {
      setPreviewing(false);
    }
  }

  async function openSubmissions() {
    setDialog({ type: "submissions" });
    setSubmissionState((current) => ({ ...current, status: "loading", error: "" }));
    try {
      const response = await landingApi.submissions(
        language,
        token,
        applicationId,
      );
      setSubmissionState({
        status: "ready",
        items: response.data.submissions ?? [],
        unread: response.data.unread ?? 0,
        error: "",
      });
    } catch (error) {
      setSubmissionState({
        status: "failed",
        items: [],
        unread: 0,
        error: error.message,
      });
    }
  }

  async function openAnalytics() {
    setDialog({ type: "analytics" });
    setAnalyticsState({ status: "loading", data: null, error: "" });
    try {
      const response = await landingApi.analytics(
        language,
        token,
        applicationId,
      );
      setAnalyticsState({
        status: "ready",
        data: response.data,
        error: "",
      });
    } catch (error) {
      setAnalyticsState({
        status: "failed",
        data: null,
        error: error.message,
      });
    }
  }

  async function changeSubmissionStatus(submission, status) {
    try {
      const response = await landingApi.updateSubmission(
        language,
        token,
        applicationId,
        submission.id,
        { status, version: submission.version },
      );
      const updated = response.data.submission;
      setSubmissionState((current) => ({
        ...current,
        unread: Math.max(
          0,
          current.unread - (submission.status === "NEW" ? 1 : 0) +
            (updated.status === "NEW" ? 1 : 0),
        ),
        items: current.items.map((item) =>
          item.id === updated.id ? updated : item,
        ),
      }));
    } catch (error) {
      setSubmissionState((current) => ({ ...current, error: error.message }));
    }
  }

  if (
    landing.loadedApplicationId !== applicationId ||
    landing.status === "loading"
  )
    return <PageState title="Landing builder hazırlanır" type="loading" />;
  if (landing.status === "failed")
    return (
      <PageState
        actionLabel="Yenidən yoxla"
        description={landing.error?.message}
        onAction={() => dispatch(bootstrapLanding(applicationId))}
        title="Landing builder açıla bilmədi"
        type="error"
      />
    );
  if (!landing.site)
    return (
      <LandingOnboarding
        application={application}
        error={localError || landing.error?.message}
        onCreate={(input) =>
          mutation(createLandingSite({ applicationId, input }))
        }
        saving={saving}
        templates={landing.templates}
      />
    );

  async function addComponent(type, sectionName) {
    if (!selectedPage) {
      setLocalError("Əvvəl landing səhifəsi yaradın.");
      return;
    }
    const input = newLandingComponentInput(
      type,
      components,
      application.name,
      landing.pages,
      sectionName,
    );
    const result = await mutation(
      createLandingComponent({
        applicationId,
        pageId: selectedPage.id,
        input,
      }),
      false,
    );
    if (result.data?.component)
      setDialog({ type: "component", component: result.data.component });
  }

  async function moveComponent(component, direction) {
    const index = components.findIndex((item) => item.id === component.id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= components.length) return;
    const reordered = [...components];
    [reordered[index], reordered[target]] = [
      reordered[target],
      reordered[index],
    ];
    await mutation(
      reorderLandingComponents({
        applicationId,
        pageId: selectedPage.id,
        components: componentLayoutPayload(reordered),
      }),
      false,
    );
  }

  async function removePage(page) {
    await mutation(
      deleteLandingPage({
        applicationId,
        pageId: page.id,
        version: page.version,
      }),
    );
  }

  async function removeComponent(component) {
    await mutation(
      deleteLandingComponent({
        applicationId,
        pageId: selectedPage.id,
        componentId: component.id,
        version: component.version,
      }),
    );
  }

  async function applyTemplate(input) {
    return mutation(
      applyLandingTemplate({
        applicationId,
        templateKey: input.templateKey,
        mode: input.mode,
        version: landing.site.version,
      }),
    );
  }

  return (
    <div className="space-y-5">
      <LandingHeader
        enabled={landing.site.enabled}
        onCreatePage={() => setDialog({ type: "page" })}
        onAnalytics={openAnalytics}
        onPreview={openPreview}
        onSubmissions={openSubmissions}
        onSettings={() => setDialog({ type: "settings" })}
        onTemplates={() => setDialog({ type: "templates" })}
        previewing={previewing}
        title={landing.site.title}
        structureMode={landing.site.structureMode}
      />

      {(localError || landing.error?.message) && (
        <p
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-700"
          role="alert"
        >
          {localError || landing.error.message}
        </p>
      )}

      <div className="grid gap-5 xl:grid-cols-[250px_minmax(0,1fr)_250px]">
        <LandingPagesRail
          onCreate={() => setDialog({ type: "page" })}
          onDelete={(page) => setDialog({ type: "confirm-delete-page", page })}
          onEdit={(page) => setDialog({ type: "page", page })}
          onSelect={(pageId) => dispatch(selectLandingPage(pageId))}
          pages={landing.pages}
          selectedPageId={selectedPage?.id}
          structureMode={landing.site.structureMode}
        />

        <section className="min-w-0">
          <CanvasToolbar
            device={device}
            onChangeDevice={setDevice}
            page={selectedPage}
          />
          <LandingCanvas
            application={application}
            components={components}
            device={device}
            landing={landing.site}
            onDelete={(component) =>
              setDialog({ type: "confirm-delete-component", component })
            }
            onEdit={(component) =>
              setDialog({ type: "component", component })
            }
            onMove={moveComponent}
            page={selectedPage}
            pages={landing.pages}
          />
        </section>

        <LandingPalette
          disabled={!selectedPage || saving}
          onAdd={(type) => setDialog({ type: "add-section", componentType: type })}
        />
      </div>

      {dialog?.type === "settings" && (
        <LandingSiteSettingsModal
          landing={landing.site}
          onClose={() => setDialog(null)}
          onSave={(input) =>
            mutation(updateLandingSite({ applicationId, input }))
          }
          saving={saving}
        />
      )}
      {dialog?.type === "page" && (
        <LandingPageModal
          onClose={() => setDialog(null)}
          onSave={(input) =>
            mutation(
              dialog.page
                ? updateLandingPage({
                    applicationId,
                    pageId: dialog.page.id,
                    input,
                  })
                : createLandingPage({ applicationId, input }),
            )
          }
          page={dialog.page}
          saving={saving}
        />
      )}
      {dialog?.type === "component" && (
        <LandingComponentModal
          applicationId={applicationId}
          component={dialog.component}
          onClose={() => setDialog(null)}
          onSave={(input) =>
            mutation(
              updateLandingComponent({
                applicationId,
                pageId: selectedPage.id,
                componentId: dialog.component.id,
                input,
              }),
            )
          }
          pages={landing.pages}
          sections={components}
          saving={saving}
          structureMode={landing.site.structureMode}
        />
      )}
      {dialog?.type === "templates" && (
        <LandingTemplatesModal
          activeTemplateKey={landing.site.templateKey}
          onApply={applyTemplate}
          onClose={() => setDialog(null)}
          saving={saving}
          templates={landing.templates}
        />
      )}
      {dialog?.type === "add-section" && (
        <LandingAddSectionModal
          componentType={dialog.componentType}
          onClose={() => setDialog(null)}
          onCreate={addComponent}
          saving={saving}
        />
      )}
      {dialog?.type === "submissions" && (
        <LandingSubmissionsModal
          onChangeStatus={changeSubmissionStatus}
          onClose={() => setDialog(null)}
          state={submissionState}
        />
      )}
      {dialog?.type === "analytics" && (
        <LandingAnalyticsModal
          onClose={() => setDialog(null)}
          state={analyticsState}
        />
      )}
      {dialog?.type === "confirm-delete-page" && (
        <ConfirmDialog
          busy={saving}
          confirmLabel="Sil"
          description={`"${dialog.page.name}" səhifəsi və onun bütün bölmələri silinsin?`}
          onClose={() => setDialog(null)}
          onConfirm={() => removePage(dialog.page)}
          title="Səhifəni sil"
        />
      )}
      {dialog?.type === "confirm-delete-component" && (
        <ConfirmDialog
          busy={saving}
          confirmLabel="Sil"
          description="Bu bölmə səhifədən silinsin?"
          onClose={() => setDialog(null)}
          onConfirm={() => removeComponent(dialog.component)}
          title="Bölməni sil"
        />
      )}
    </div>
  );
}

function LandingOnboarding({
  application,
  error,
  onCreate,
  saving,
  templates,
}) {
  const availableTemplates = templates.length
    ? templates
    : [
        {
          key: "blank",
          name: "Boş sayt",
          description: "Təmiz səhifədən başlayın.",
        },
        {
          key: "saas",
          name: "SaaS başlanğıcı",
          description: "Hazır landing strukturu ilə sürətli başlayın.",
        },
      ];
  const [templateKey, setTemplateKey] = useState(
    availableTemplates[0]?.key ?? "blank",
  );
  const [title, setTitle] = useState(application.name ?? "");
  const [description, setDescription] = useState("");
  const [structureMode, setStructureMode] = useState("SINGLE_PAGE");

  async function submit(event) {
    event.preventDefault();
    await onCreate({
      title: title.trim(),
      ...(description.trim() ? { description: description.trim() } : {}),
      templateKey,
      visibility: "PUBLIC",
      enabled: true,
      structureMode,
    });
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="rounded-3xl bg-slate-950 p-7 text-white sm:p-10">
        <p className="text-xs font-black uppercase tracking-[.22em] text-cyan-300">
          Public sayt
        </p>
        <h2 className="mt-3 text-3xl font-black sm:text-4xl">
          Dashboard-a bağlı landing sayt yaradın
        </h2>
        <p className="mt-4 max-w-3xl leading-7 text-slate-300">
          Landing eyni tətbiqin domen, auth və publish lifecycle-ını paylaşır,
          lakin ziyarətçiyə ayrıca public səth kimi görünür. Dashboard
          panelləri, rolları və daxili məlumatları landing cavabına qarışmır.
          Sayt yalnız siz aktiv edib yeni versiyanı yaydıqdan sonra canlı
          görünəcək.
        </p>
      </div>
      <form
        className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        onSubmit={submit}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Saytın adı"
            maxLength={120}
            onChange={setTitle}
            required
            value={title}
          />
          <Field
            label="Qısa təsvir"
            maxLength={500}
            onChange={setDescription}
            value={description}
          />
        </div>
        <fieldset className="mt-7">
          <legend className="font-black">Sayt quruluşu</legend>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {[
              ["SINGLE_PAGE", "Tək səhifə", "Header keçidləri eyni səhifədəki bölmələrə sürüşür."],
              ["MULTI_PAGE", "Çox səhifə", "Header keçidləri ayrıca URL-li səhifələri açır."],
            ].map(([value, label, help]) => (
              <label
                className={`cursor-pointer rounded-2xl border p-5 ${
                  structureMode === value
                    ? "border-indigo-500 bg-indigo-50 ring-4 ring-indigo-100"
                    : "border-slate-200"
                }`}
                key={value}
              >
                <input
                  checked={structureMode === value}
                  className="sr-only"
                  name="structureMode"
                  onChange={() => setStructureMode(value)}
                  type="radio"
                />
                <span className="block font-black">{label}</span>
                <span className="mt-2 block text-sm leading-6 text-slate-500">{help}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="mt-7">
          <legend className="font-black">Başlanğıc şablonunu seçin</legend>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {availableTemplates.map((template) => {
              const key = template.key ?? template.templateKey;
              const selected = templateKey === key;
              return (
                <label
                  className={`relative cursor-pointer rounded-2xl border p-5 transition ${
                    selected
                      ? "border-indigo-500 bg-indigo-50 ring-4 ring-indigo-100"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                  key={key}
                >
                  <input
                    checked={selected}
                    className="sr-only"
                    name="template"
                    onChange={() => setTemplateKey(key)}
                    type="radio"
                    value={key}
                  />
                  <span className="flex items-start justify-between gap-3">
                    <span>
                      <span className="block font-black">
                        {template.name ??
                          (key === "saas" ? "SaaS başlanğıcı" : "Boş sayt")}
                      </span>
                      <span className="mt-2 block text-sm leading-6 text-slate-500">
                        {template.description ??
                          (key === "saas"
                            ? "Ana səhifə və əsas landing bölmələri server tərəfindən atomik yaradılır."
                            : "Təmiz ana səhifə ilə başlayın və bölmələri özünüz əlavə edin.")}
                      </span>
                    </span>
                    {selected && (
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-indigo-600 text-white">
                        <Check className="size-4" />
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
        {error && (
          <p className="mt-5 rounded-xl bg-rose-50 p-4 text-sm font-bold text-rose-700">
            {error}
          </p>
        )}
        <div className="mt-7 flex justify-end">
          <Button disabled={saving || !title.trim()} type="submit">
            <Globe2 className="size-4" />
            {saving ? "Sayt yaradılır..." : "Landing sayt yarat"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function LandingTemplatesModal({
  activeTemplateKey,
  onApply,
  onClose,
  saving,
  templates,
}) {
  const available = Array.isArray(templates) ? templates : [];
  const [templateKey, setTemplateKey] = useState(
    available.find((item) => item.key !== "blank")?.key ?? "saas",
  );
  const [mode, setMode] = useState("REPLACE");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const selected = available.find((item) => item.key === templateKey);

  async function submit(event) {
    event.preventDefault();
    if (mode === "REPLACE") {
      setConfirmReplace(true);
      return;
    }
    await onApply({ templateKey, mode });
  }

  return (
    <>
    <Modal
      description="Hazır strukturu bütöv tətbiq edin; yaranan bölmələr ayrıca redaktə, sıralama və silmə üçün açıq qalacaq."
      onClose={onClose}
      size="wide"
      title="Hazır landing şablonları"
    >
      <form className="space-y-5" onSubmit={submit}>
        <div className="grid gap-3 sm:grid-cols-2">
          {available.map((template) => {
            const copy = landingTemplateCopy(template);
            return (
            <label
              className={`cursor-pointer rounded-2xl border p-4 transition ${
                templateKey === template.key
                  ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-100"
                  : "border-slate-200 hover:border-slate-300"
              }`}
              key={template.key}
            >
              <input
                checked={templateKey === template.key}
                className="sr-only"
                name="landingTemplate"
                onChange={() => setTemplateKey(template.key)}
                type="radio"
              />
              <LandingTemplatePreview templateKey={template.key} />
              <span className="block font-black">{copy.name}</span>
              <span className="mt-2 block text-xs leading-5 text-slate-500">
                {copy.description}
              </span>
              <span className="mt-3 inline-flex rounded-full bg-white/80 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-slate-600">
                {copy.useCase}
              </span>
              <span className="mt-3 block text-[10px] font-black uppercase tracking-wider text-indigo-600">
                {template.sectionCount ?? template.componentTypes?.length ?? 0} bölmə
                {activeTemplateKey === template.key ? " · Hazırda seçilib" : ""}
              </span>
            </label>
            );
          })}
        </div>
        {templateKey !== "blank" && (
          <fieldset>
            <legend className="text-sm font-black">Tətbiq üsulu</legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {[
                ["REPLACE", "Əvəz et", "Mövcud bölmələri arxivlə və təmiz şablon qur."],
                ["APPEND", "Sonuna əlavə et", "Mövcud bölmələri saxla, şablonu onların sonuna əlavə et."],
              ].map(([value, label, help]) => (
                <label className="rounded-xl border border-slate-200 p-3" key={value}>
                  <span className="flex items-start gap-2">
                    <input
                      checked={mode === value}
                      className="mt-1"
                      name="templateMode"
                      onChange={() => setMode(value)}
                      type="radio"
                    />
                    <span>
                      <span className="block text-sm font-black">{label}</span>
                      <span className="mt-1 block text-xs leading-5 text-slate-500">{help}</span>
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {selected?.key === "texnoland" && (
          <p className="rounded-xl bg-cyan-50 p-4 text-xs leading-5 text-cyan-900">
            TexnoLand navbar, hero, haqqımızda, vizual, statistika, xidmətlər,
            imkanlar, portfolio, rəylər, komanda, tərəfdaşlar, əlaqə və footer
            bölmələrini birlikdə yaradır. Şəkillər media kitabxanasından seçilir.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose} type="button" variant="secondary">
            Ləğv et
          </Button>
          <Button disabled={saving || !templateKey} type="submit">
            {saving ? "Tətbiq edilir..." : "Şablonu tətbiq et"}
          </Button>
        </div>
      </form>
    </Modal>
    {confirmReplace && (
      <ConfirmDialog
        busy={saving}
        confirmLabel="Əvəz et"
        description="Ana səhifədəki mövcud bölmələr arxivlənəcək və seçilən şablonla əvəz olunacaq. Davam edilsin?"
        onClose={() => setConfirmReplace(false)}
        onConfirm={async () => {
          setConfirmReplace(false);
          await onApply({ templateKey, mode });
        }}
        title="Şablonla əvəz et"
      />
    )}
    </>
  );
}

function LandingTemplatePreview({ templateKey }) {
  if (templateKey === "blank")
    return (
      <span className="mb-4 grid aspect-[16/9] place-items-center rounded-xl border border-dashed border-slate-300 bg-white text-xs font-bold text-slate-400">
        Boş canvas
      </span>
    );
  const texno = templateKey === "texnoland";
  return (
    <span
      aria-hidden="true"
      className={`mb-4 block aspect-[16/9] overflow-hidden rounded-xl border ${
        texno ? "border-orange-200 bg-orange-50" : "border-indigo-200 bg-indigo-50"
      }`}
    >
      <span className={`flex h-[18%] items-center justify-between px-2 ${texno ? "bg-slate-950" : "bg-white"}`}>
        <span className={`h-2 w-12 rounded ${texno ? "bg-orange-500" : "bg-indigo-500"}`} />
        <span className="flex gap-1">
          {[1, 2, 3].map((item) => (
            <span className={`h-1 w-5 rounded ${texno ? "bg-white/40" : "bg-slate-300"}`} key={item} />
          ))}
        </span>
      </span>
      <span className={`grid h-[48%] grid-cols-[1.15fr_.85fr] gap-2 p-3 ${texno ? "bg-slate-900" : "bg-gradient-to-br from-indigo-600 to-cyan-500"}`}>
        <span className="space-y-2 pt-1">
          <span className={`block h-2 w-14 rounded ${texno ? "bg-orange-500" : "bg-white/50"}`} />
          <span className="block h-3 w-full rounded bg-white" />
          <span className="block h-3 w-4/5 rounded bg-white" />
          <span className="block h-2 w-2/3 rounded bg-white/35" />
        </span>
        <span className={`rounded-lg ${texno ? "bg-orange-500/30" : "bg-white/20"}`} />
      </span>
      <span className="grid h-[34%] grid-cols-3 gap-2 bg-white p-2">
        {[1, 2, 3].map((item) => (
          <span className="rounded-md border border-slate-200 bg-slate-50" key={item} />
        ))}
      </span>
    </span>
  );
}

function landingTemplateCopy(template) {
  const copies = {
    blank: {
      name: "Boş səhifə",
      description:
        "Bütün bölmələri özünüz seçin və təqdimat saytını sıfırdan qurun.",
      useCase: "Tam fərdi quruluş",
    },
    saas: {
      name: "Məhsul təqdimatı",
      description:
        "Hero, üstünlüklər, sosial sübut, suallar və əlaqə formu ilə satış yönümlü başlanğıc.",
      useCase: "SaaS və rəqəmsal məhsul",
    },
    texnoland: {
      name: "Biznes təqdimatı",
      description:
        "Haqqımızda, xidmətlər, göstəricilər, portfolio, komanda, tərəfdaşlar və əlaqə daxil tam korporativ sayt.",
      useCase: "Şirkət və xidmət biznesi",
    },
  };
  return (
    copies[template.key] ?? {
      name: template.name,
      description: template.description || "Hazır landing səhifə quruluşu.",
      useCase: "Hazır şablon",
    }
  );
}

function LandingHeader({
  enabled,
  onAnalytics,
  onCreatePage,
  onPreview,
  onSettings,
  onSubmissions,
  onTemplates,
  previewing,
  structureMode,
  title,
}) {
  return (
    <section className="flex flex-col gap-5 rounded-3xl bg-slate-950 p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-black uppercase tracking-[.22em] text-cyan-300">
            Landing studio
          </p>
          <span
            className={`rounded-lg px-2 py-1 text-[10px] font-black ${
              enabled
                ? "bg-cyan-400/15 text-cyan-200"
                : "bg-amber-400/15 text-amber-300"
            }`}
          >
            {enabled ? "YAYIMA HAZIR" : "DEAKTİV"}
          </span>
        </div>
        <h2 className="mt-3 text-3xl font-black">{title}</h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
          Public səhifələri və bölmələri qurun. Dəyişikliklər yalnız
          yayımladıqdan sonra canlı sayta keçir. “Yayıma hazır” nişanı draft
          konfiqurasiyasını göstərir, canlı sayt statusunu deyil.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onTemplates} variant="secondary">
          <LayoutTemplate className="size-4" />
          Hazır şablonlar
        </Button>
        <Button onClick={onAnalytics} variant="secondary">
          <BarChart3 className="size-4" />
          Analitika
        </Button>
        <Button onClick={onSubmissions} variant="secondary">
          <Inbox className="size-4" />
          Mesajlar
        </Button>
        <Button onClick={onSettings} variant="secondary">
          <Settings2 className="size-4" />
          Sayt ayarları
        </Button>
        <Button disabled={previewing} onClick={onPreview} variant="secondary">
          <Globe2 className="size-4" />
          {previewing ? "Hazırlanır..." : "Önizlə"}
        </Button>
        {structureMode === "MULTI_PAGE" && <Button onClick={onCreatePage}>
          <FilePlus2 className="size-4" />
          Yeni səhifə
        </Button>}
      </div>
    </section>
  );
}

function LandingPagesRail({
  onCreate,
  onDelete,
  onEdit,
  onSelect,
  pages,
  selectedPageId,
  structureMode,
}) {
  return (
    <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-black">Səhifələr</p>
          <p className="mt-1 text-xs text-slate-400">{pages.length} səhifə</p>
        </div>
        {structureMode === "MULTI_PAGE" && <button
          aria-label="Yeni səhifə"
          className="grid size-9 place-items-center rounded-xl bg-indigo-50 text-indigo-700"
          onClick={onCreate}
          type="button"
        >
          <Plus className="size-4" />
        </button>}
      </div>
      <div className="mt-4 space-y-2">
        {pages.map((page) => (
          <article
            className={`rounded-xl border p-3 ${
              page.id === selectedPageId
                ? "border-indigo-500 bg-indigo-50"
                : "border-slate-200"
            }`}
            key={page.id}
          >
            <button
              className="w-full text-left"
              onClick={() => onSelect(page.id)}
              type="button"
            >
              <span className="flex items-center gap-2">
                <span className="truncate text-sm font-black">{page.name}</span>
                {page.isHome && (
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-black text-emerald-700">
                    HOME
                  </span>
                )}
              </span>
              <span className="mt-1 block truncate text-xs text-slate-400">
                /{page.slug}
              </span>
            </button>
            <div className="mt-3 flex gap-1 border-t border-slate-200/70 pt-2">
              <IconButton
                icon={Pencil}
                label="Səhifəni redaktə et"
                onClick={() => onEdit(page)}
              />
              <IconButton
                disabled={page.isHome || pages.length === 1}
                icon={Trash2}
                label="Səhifəni sil"
                onClick={() => onDelete(page)}
                tone="danger"
              />
            </div>
          </article>
        ))}
      </div>
    </aside>
  );
}

function CanvasToolbar({ device, onChangeDevice, page }) {
  const devices = [
    ["desktop", Laptop, "Desktop"],
    ["tablet", Tablet, "Tablet"],
    ["mobile", Smartphone, "Mobil"],
  ];
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border border-slate-200 bg-white px-4 py-3">
      <div>
        <p className="font-black">{page?.name ?? "Səhifə seçilməyib"}</p>
        {page && <p className="text-xs text-slate-400">/{page.slug}</p>}
      </div>
      <div
        aria-label="Önizləmə ölçüsü"
        className="flex rounded-xl bg-slate-100 p-1"
        role="group"
      >
        {devices.map(([key, Icon, label]) => (
          <button
            aria-pressed={device === key}
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold ${
              device === key
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-500"
            }`}
            key={key}
            onClick={() => onChangeDevice(key)}
            title={label}
            type="button"
          >
            <Icon className="size-4" />
            <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function LandingCanvas({
  application,
  components,
  device,
  landing,
  onDelete,
  onEdit,
  onMove,
  page,
  pages,
}) {
  const widthClass = {
    desktop: "max-w-full",
    tablet: "max-w-[820px]",
    mobile: "max-w-[390px]",
  }[device];

  if (!page)
    return (
      <div className="rounded-b-2xl border-x border-b border-slate-200 bg-slate-50 p-8">
        <PageState
          description="Landing-i qurmaq üçün ilk səhifəni yaradın."
          title="Səhifə yoxdur"
          type="empty"
        />
      </div>
    );

  return (
    <div className="min-h-[620px] overflow-auto rounded-b-2xl border-x border-b border-slate-200 bg-slate-200/70 p-3 sm:p-6">
      <div
        className={`mx-auto min-h-[570px] overflow-hidden rounded-xl bg-white shadow-xl transition-[max-width] duration-300 ${widthClass}`}
      >
        {components.length ? (
          components.map((component, index) => {
            const definition = componentDefinition(component.type);
            return (
              <article
                className="group relative border-b border-dashed border-indigo-200 last:border-0"
                key={component.id}
                onClickCapture={(event) => {
                  if (event.target.closest("a")) event.preventDefault();
                }}
              >
                <div className="absolute right-3 top-3 z-20 flex translate-y-1 gap-1 rounded-xl border border-slate-200 bg-white p-1 opacity-0 shadow-lg transition group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:opacity-100">
                  <span className="hidden items-center px-2 text-[10px] font-black text-slate-400 sm:flex">
                    {definition.label}
                  </span>
                  <IconButton
                    disabled={index === 0}
                    icon={ArrowUp}
                    label="Yuxarı"
                    onClick={() => onMove(component, -1)}
                  />
                  <IconButton
                    disabled={index === components.length - 1}
                    icon={ArrowDown}
                    label="Aşağı"
                    onClick={() => onMove(component, 1)}
                  />
                  <IconButton
                    icon={Pencil}
                    label="Redaktə et"
                    onClick={() => onEdit(component)}
                  />
                  <IconButton
                    icon={Trash2}
                    label="Sil"
                    onClick={() => onDelete(component)}
                    tone="danger"
                  />
                </div>
                <LandingComponent
                  application={application}
                  component={component}
                  landing={landing}
                  pageHref={() => "#"}
                  pages={pages}
                />
              </article>
            );
          })
        ) : (
          <PageState
            description="Sağdakı palitradan Hero, mətn, şəkil və başqa bölmə əlavə edin."
            title="Bu səhifə hələ boşdur"
            type="empty"
          />
        )}
      </div>
    </div>
  );
}

function LandingPalette({ disabled, onAdd }) {
  return (
    <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div>
        <p className="font-black">Bölmələr</p>
        <p className="mt-1 text-xs leading-5 text-slate-400">
          Bölməyə klikləyin; səhifənin sonuna əlavə olunacaq.
        </p>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-1">
        {LANDING_COMPONENTS.map(({ type, label, description, icon: Icon }) => (
          <button
            className="flex items-start gap-3 rounded-xl border border-slate-200 p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={disabled}
            key={type}
            onClick={() => onAdd(type)}
            type="button"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-indigo-700">
              <Icon className="size-4" />
            </span>
            <span>
              <span className="block text-sm font-black">{label}</span>
              <span className="mt-1 block text-[11px] leading-4 text-slate-400">
                {description}
              </span>
            </span>
          </button>
        ))}
      </div>
    </aside>
  );
}

function LandingAddSectionModal({
  componentType,
  onClose,
  onCreate,
  saving,
}) {
  const definition = componentDefinition(componentType);
  const [name, setName] = useState(definition.label);

  async function submit(event) {
    event.preventDefault();
    if (!name.trim()) return;
    await onCreate(componentType, name.trim());
  }

  return (
    <Modal
      description="Bölməyə aydın ad verin. Bu ad naviqasiya hədəfində və Studio-da görünəcək."
      onClose={onClose}
      title="Yeni bölmə"
    >
      <form className="space-y-5 p-6" onSubmit={submit}>
        <div className="rounded-xl border border-indigo-100 bg-indigo-50 p-4">
          <p className="text-sm font-black text-indigo-950">{definition.label}</p>
          <p className="mt-1 text-xs leading-5 text-indigo-700">
            {definition.description}
          </p>
        </div>
        <Field
          autoFocus
          label="Bölmənin adı"
          maxLength={120}
          onChange={setName}
          required
          value={name}
        />
        <footer className="flex justify-end gap-3 border-t border-slate-200 pt-5">
          <Button onClick={onClose} variant="secondary">Ləğv et</Button>
          <Button disabled={saving || !name.trim()} type="submit">
            {saving ? "Əlavə olunur..." : "Bölməni əlavə et"}
          </Button>
        </footer>
      </form>
    </Modal>
  );
}

function LandingSubmissionsModal({ onChangeStatus, onClose, state }) {
  return (
    <Modal
      description={`${state.unread} yeni mesaj · Formlardan gələn real müraciətlər`}
      onClose={onClose}
      size="wide"
      title="Landing mesajları"
    >
      <div className="max-h-[70vh] space-y-3 overflow-y-auto p-6">
        {state.error && (
          <p className="rounded-xl bg-rose-50 p-4 text-sm font-bold text-rose-700">
            {state.error}
          </p>
        )}
        {state.status === "loading" && (
          <PageState title="Mesajlar yüklənir" type="loading" />
        )}
        {state.status === "ready" && !state.items.length && (
          <PageState
            description="Canlı landing formasından mesaj gələndə burada görünəcək."
            title="Hələ mesaj yoxdur"
            type="empty"
          />
        )}
        {state.items.map((submission) => (
          <article
            className={`rounded-2xl border p-4 ${
              submission.status === "NEW"
                ? "border-indigo-200 bg-indigo-50/50"
                : "border-slate-200 bg-white"
            }`}
            key={submission.id}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-indigo-600">
                  {submission.status}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {new Date(submission.createdAt).toLocaleString()}
                </p>
              </div>
              <select
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold"
                onChange={(event) =>
                  onChangeStatus(submission, event.target.value)
                }
                value={submission.status}
              >
                <option value="NEW">Yeni</option>
                <option value="READ">Oxunub</option>
                <option value="ARCHIVED">Arxiv</option>
              </select>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              {Object.entries(submission.values ?? {}).map(([key, value]) => (
                <div className="rounded-xl bg-white p-3" key={key}>
                  <dt className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    {key}
                  </dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-800">
                    {String(value)}
                  </dd>
                </div>
              ))}
            </dl>
          </article>
        ))}
      </div>
    </Modal>
  );
}

function LandingAnalyticsModal({ onClose, state }) {
  const data = state.data;
  const totals = data?.totals ?? {
    pageViews: 0,
    ctaClicks: 0,
    formSubmissions: 0,
  };
  const maxDaily = Math.max(
    1,
    ...(data?.byDay ?? []).map(
      (item) => item.pageViews + item.ctaClicks + item.formSubmissions,
    ),
  );
  return (
    <Modal
      description={
        data?.range
          ? `${data.range.from} - ${data.range.to} | \u015e\u0259xsi m\u0259lumat saxlan\u0131lm\u0131r`
          : "Canl\u0131 landing istifad\u0259sinin m\u0259xfilik y\u00f6n\u00fcml\u00fc hesabat\u0131"
      }
      onClose={onClose}
      size="wide"
      title={"Landing analitikas\u0131"}
    >
      <div className="max-h-[74vh] space-y-6 overflow-y-auto p-6">
        {state.status === "loading" && (
          <PageState title={"Analitika y\u00fckl\u0259nir"} type="loading" />
        )}
        {state.error && (
          <p className="rounded-xl bg-rose-50 p-4 text-sm font-bold text-rose-700">
            {state.error}
          </p>
        )}
        {state.status === "ready" && (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
              <AnalyticsTotal
                label={"S\u0259hif\u0259 bax\u0131\u015f\u0131"}
                value={totals.pageViews}
              />
              <AnalyticsTotal label={"CTA ke\u00e7idi"} value={totals.ctaClicks} />
              <AnalyticsTotal
                label={"Form m\u00fcraci\u0259ti"}
                value={totals.formSubmissions}
              />
            </div>
            <section className="rounded-2xl border border-slate-200 p-5">
              <h3 className="font-black text-slate-950">
                {"G\u00fcnl\u00fck aktivlik"}
              </h3>
              {!data.byDay?.length ? (
                <p className="mt-4 text-sm text-slate-500">
                  {"Se\u00e7ilmi\u015f d\u00f6vrd\u0259 h\u0259l\u0259 hadis\u0259 qeydi yoxdur."}
                </p>
              ) : (
                <div className="mt-5 space-y-3">
                  {data.byDay.map((item) => {
                    const total =
                      item.pageViews + item.ctaClicks + item.formSubmissions;
                    return (
                      <div
                        className="grid grid-cols-[90px_minmax(0,1fr)_48px] items-center gap-3 text-xs"
                        key={item.date}
                      >
                        <span className="font-bold text-slate-500">
                          {item.date.slice(5)}
                        </span>
                        <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-cyan-400"
                            style={{ width: `${Math.max(3, (total / maxDaily) * 100)}%` }}
                          />
                        </div>
                        <span className="text-right font-black text-slate-900">
                          {total}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
            <div className="grid gap-4 lg:grid-cols-2">
              <AnalyticsList
                empty={"S\u0259hif\u0259 aktivliyi yoxdur."}
                items={(data.byPage ?? []).map((item) => ({
                  key: item.pageKey,
                  label: item.pageKey,
                  value: `${item.pageViews} bax\u0131\u015f | ${item.formSubmissions} forma`,
                }))}
                title={"S\u0259hif\u0259l\u0259r"}
              />
              <AnalyticsList
                empty={"CTA ke\u00e7idi yoxdur."}
                items={(data.topActions ?? []).map((item) => ({
                  key: `${item.componentKey}:${item.actionType}`,
                  label: item.componentKey,
                  value: `${item.actionType} | ${item.clicks}`,
                }))}
                title={"\u018fn \u00e7ox istifad\u0259 edil\u0259n ke\u00e7idl\u0259r"}
              />
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

function AnalyticsTotal({ label, value }) {
  return (
    <article className="rounded-2xl bg-slate-950 p-5 text-white">
      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <p className="mt-3 text-3xl font-black">{value}</p>
    </article>
  );
}

function AnalyticsList({ empty, items, title }) {
  return (
    <section className="rounded-2xl border border-slate-200 p-5">
      <h3 className="font-black text-slate-950">{title}</h3>
      <div className="mt-4 space-y-2">
        {!items.length && <p className="text-sm text-slate-500">{empty}</p>}
        {items.map((item) => (
          <div
            className="flex items-center justify-between gap-4 rounded-xl bg-slate-50 px-4 py-3"
            key={item.key}
          >
            <span className="truncate text-sm font-bold text-slate-800">
              {item.label}
            </span>
            <span className="shrink-0 text-xs text-slate-500">{item.value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function IconButton({
  disabled = false,
  icon: Icon = MoreHorizontal,
  label,
  onClick,
  tone = "default",
}) {
  return (
    <button
      aria-label={label}
      className={`grid size-8 place-items-center rounded-lg disabled:cursor-not-allowed disabled:opacity-30 ${
        tone === "danger"
          ? "text-rose-600 hover:bg-rose-50"
          : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
      }`}
      disabled={disabled}
      onClick={onClick}
      title={label}
      type="button"
    >
      <Icon className="size-4" />
    </button>
  );
}

function Field({ label, onChange, ...props }) {
  return (
    <label className="block text-sm font-bold text-slate-700">
      {label}
      <input
        className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
        onChange={(event) => onChange(event.target.value)}
        {...props}
      />
    </label>
  );
}
