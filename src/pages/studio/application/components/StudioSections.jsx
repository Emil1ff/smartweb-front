import {
  CheckCircle2,
  Circle,
  Database,
  Eye,
  FileText,
  LayoutDashboard,
  Plus,
  Rocket,
} from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { blockingSchemaChangePlans } from "@/features/schemaChanges/schemaChangeWorkflow";
import { useSchemaChangePlans } from "@/hooks/useSchemaChangePlans";
import { refreshCurrentApplication } from "@/store/slices/applicationsSlice";
import { bootstrapBuilder, publishApplication } from "@/store/slices/builderSlice";
import { SectionHeading } from "./DesignSection";
import {
  APPLICATION_ACTIONS,
  hasApplicationAction,
} from "@/features/applicationLifecycle/applicationLifecyclePolicy";

export { PagesSection } from "./PagesSection";
export { PanelsSection } from "./PanelsSection";

export function OverviewSection({
  application,
  builder,
  onCreate,
  onNavigate,
}) {
  const authoredPages = builder.pages.filter((page) => !page.isSystem);
  const panelReady =
    application.panelMode === "MULTIPLE"
      ? builder.panels.length > 1
      : builder.panels.length > 0;
  const steps = [
    {
      key: "panels",
      label:
        application.panelMode === "MULTIPLE"
          ? "Auditoriyalar üçün panellər hazırdır"
          : "İdarəetmə paneli hazırdır",
      done: panelReady,
    },
    {
      key: "schema",
      label: "Məlumat modeli qurulub",
      done: builder.models.length > 0,
    },
    {
      key: "pages",
      label: "Panel menyusunda istifadəçi səhifəsi var",
      done: authoredPages.length > 0,
    },
    {
      key: "publish",
      label: "İlk canlı versiya yayımlanıb",
      done: builder.versions.length > 0,
    },
  ];
  const completed = steps.filter((step) => step.done).length;
  const nextStep = steps.find((step) => !step.done);
  const metrics = [
    ["Panel", builder.panels.length, LayoutDashboard],
    ["Səhifə", builder.pages.length, FileText],
    ["Cədvəl", builder.models.length, Database],
    ["Əlaqə", builder.relations.length, Rocket],
  ];

  return <div>
    <SectionHeading
      eyebrow="Sistem icmalı"
      title="Layihənizi qurmağa davam edin"
      text="SmartWeb tamamlanmış hissələri izləyir və sizə indi hansı addımı atmalı olduğunuzu göstərir."
    />
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map(([label, value, Icon]) => <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" key={label}>
        <div className="flex items-center justify-between">
          <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600"><Icon className="size-4" /></span>
          <span
            className={`text-xs font-bold ${
              value > 0 ? "text-emerald-600" : "text-slate-400"
            }`}
          >
            {value > 0 ? "Hazırdır" : "Başlanmayıb"}
          </span>
        </div>
        <p className="mt-5 text-3xl font-black">{value}</p>
        <p className="mt-1 text-sm text-slate-500">{label}</p>
      </section>)}
    </div>
    <section className="mt-5 grid gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm lg:grid-cols-[minmax(0,1fr)_minmax(320px,.72fr)]">
      <div>
        <p className="text-xs font-black uppercase tracking-[.16em] text-indigo-600">
          Növbəti addım
        </p>
        <h3 className="mt-2 text-xl font-black">
          {nextStep?.label ?? "Əsas quraşdırma tamamlanıb"}
        </h3>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          {nextStep
            ? "Bu addımı tamamladıqdan sonra sistem sizi növbəti mərhələyə yönəldəcək."
            : "İndi sistemi istifadəçi kimi önizləyə və lazım olduqda canlıya yayımlaya bilərsiniz."}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {nextStep?.key === "panels" ? (
            <Button onClick={() => onCreate("panel")}>
              <Plus className="size-4" />
              Panel yarat
            </Button>
          ) : nextStep ? (
            <Button onClick={() => onNavigate(nextStep.key)}>
              {nextStep.key === "schema"
                ? "Məlumat modelini qur"
                : nextStep.key === "pages"
                  ? "Səhifələri hazırla"
                  : "Önizlə və yayımla"}
            </Button>
          ) : (
            <Button
              onClick={() =>
                window.dispatchEvent(new Event("smartweb:open-preview"))
              }
            >
              <Eye className="size-4" />
              Sistemi önizlə
            </Button>
          )}
          <Button variant="secondary" onClick={() => onNavigate("panels")}>
            Panellərə bax
          </Button>
        </div>
      </div>

      <div className="rounded-2xl bg-slate-50 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-black text-slate-900">
            Quraşdırma gedişi
          </p>
          <span className="text-sm font-black text-indigo-700">
            {completed}/{steps.length}
          </span>
        </div>
        <ul className="mt-4 space-y-3">
          {steps.map((step) => (
            <li className="flex items-center gap-3 text-sm" key={step.key}>
              {step.done ? (
                <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
              ) : (
                <Circle className="size-5 shrink-0 text-slate-300" />
              )}
              <span
                className={
                  step.done
                    ? "font-semibold text-slate-800"
                    : "text-slate-500"
                }
              >
                {step.label}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  </div>;
}

export function PublishSection({ application, applicationId, builder, dispatch, onNavigateSchema, onPreview }) {
  const { t } = useTranslation();
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const schemaChanges = useSchemaChangePlans(applicationId);
  const schemaBlockers = blockingSchemaChangePlans(schemaChanges.plans);
  const readySchemaPlans = schemaChanges.plans.filter(
    (plan) => plan.status === "READY" && !plan.rolledBackAt,
  );
  const schemaPlansChecking = ["idle", "loading"].includes(schemaChanges.status);
  const schemaReadinessBlocked = schemaChanges.status !== "ready" || schemaBlockers.length > 0;
  const canPublish = hasApplicationAction(
    application,
    APPLICATION_ACTIONS.PUBLISH,
  );

  async function publish() {
    if (!canPublish) return;
    setConfirmPublish(false);
    setMessage("");
    const latestPlans = await schemaChanges.refresh({ silent: true });
    if (!latestPlans) {
      setError(true);
      setMessage(t("schemaChange.publish.unknownDescription"));
      return;
    }
    if (blockingSchemaChangePlans(latestPlans).length > 0) {
      setError(true);
      setMessage(t("schemaChange.publish.blockedDescription", {
        count: blockingSchemaChangePlans(latestPlans).length,
      }));
      return;
    }
    const result = await dispatch(publishApplication({ applicationId }));
    if (result.type.endsWith("/rejected")) {
      setError(true);
      setMessage(result.payload?.code === "DRAFT_REVISION_CONFLICT"
        ? "Draft yenilənib. Son revision yükləndi; yenidən yoxlayıb yayımlayın."
        : result.payload?.message ?? "Yayımlama tamamlanmadı.");
      return;
    }
    setError(false);
    setMessage(`Versiya ${result.payload.version.version} canlıya yayımlandı.`);
    await Promise.all([
      dispatch(refreshCurrentApplication(applicationId)),
      dispatch(bootstrapBuilder(applicationId)),
      schemaChanges.refresh({ silent: true }),
    ]);
  }

  return <div>
    <SectionHeading
      eyebrow="Yayım mərkəzi"
      title="Önizləmə və yayım"
      text="Dəyişiklikləri əvvəl istifadəçi kimi yoxlayın. Hər şey hazırdırsa, yeni versiyanı canlı sayta göndərin."
    />
    {!canPublish && (
      <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950" role="status">
        <h3 className="text-sm font-black">Yayım səlahiyyəti yoxdur</h3>
        <p className="mt-1 text-xs leading-5 text-amber-800">
          Server bu tətbiq üçün PUBLISH əməliyyatını verməyib. Yayım düyməsi təhlükəsizlik üçün bağlıdır.
        </p>
      </section>
    )}
    {schemaReadinessBlocked && (
      <section className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950" role="alert">
        <h3 className="text-sm font-black">
          {schemaChanges.status === "error"
            ? t("schemaChange.publish.unknownTitle")
            : schemaPlansChecking
              ? t("schemaChange.publish.checkingTitle")
              : t("schemaChange.publish.blockedTitle")}
        </h3>
        <p className="mt-1 text-xs leading-5 text-amber-800">
          {schemaChanges.status === "error"
            ? t("schemaChange.publish.unknownDescription")
            : schemaPlansChecking
              ? t("schemaChange.publish.checking")
              : t("schemaChange.publish.blockedDescription", { count: schemaBlockers.length })}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {schemaChanges.status === "error" && (
            <Button onClick={() => schemaChanges.refresh()} variant="secondary">
              {t("schemaChange.action.reload")}
            </Button>
          )}
          {schemaBlockers.length > 0 && (
            <Button onClick={onNavigateSchema} variant="secondary">
              {t("schemaChange.publish.openSchema")}
            </Button>
          )}
        </div>
      </section>
    )}
    {!schemaReadinessBlocked && readySchemaPlans.length > 0 && (
      <section className="mb-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950" role="status">
        <h3 className="text-sm font-black">{t("schemaChange.publish.readyTitle")}</h3>
        <p className="mt-1 text-xs leading-5 text-emerald-800">
          {t("schemaChange.publish.readyDescription", { count: readySchemaPlans.length })}
        </p>
      </section>
    )}
    <div className="grid gap-5 lg:grid-cols-2">
      <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <span className="grid size-12 place-items-center rounded-2xl bg-cyan-50 text-cyan-600"><Eye className="size-5" /></span>
        <h3 className="mt-5 text-xl font-black">Dəyişiklikləri yoxla</h3>
        <p className="mt-2 text-sm leading-6 text-slate-500">Yayımlanmamış dəyişikliklər ayrıca önizləmə ünvanında açılır. Canlı saytdakı məlumatlar dəyişmir.</p>
        <Button className="mt-6" variant="secondary" onClick={onPreview}><Eye className="size-4" /> Önizləməni aç</Button>
      </section>
      <section className="rounded-3xl border border-slate-200 bg-slate-950 p-6 text-white shadow-sm">
        <span className="grid size-12 place-items-center rounded-2xl bg-indigo-500"><Rocket className="size-5" /></span>
        <h3 className="mt-5 text-xl font-black">Canlıya yayımla</h3>
        <p className="mt-2 text-sm leading-6 text-slate-400">Hazırkı dəyişikliklər yoxlanacaq və uğurlu olduqda canlı saytın yeni versiyası olacaq.</p>
        <Button className="mt-6" disabled={!canPublish || builder.mutationStatus === "loading" || schemaReadinessBlocked} onClick={() => setConfirmPublish(true)}>{builder.mutationStatus === "loading" ? "Yayımlanır..." : "Canlıya yayımla"}</Button>
      </section>
    </div>
    {message && <p className={`mt-5 rounded-xl p-4 text-sm font-bold ${error ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>{message}</p>}
    <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-black">Yayım tarixçəsi</p>
          <p className="mt-1 text-xs text-slate-500">{builder.versions.length} canlı versiya saxlanılır.</p>
        </div>
        {builder.versions[0] && <span className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700">LIVE v{builder.versions[0].version}</span>}
      </div>
    </section>
    {confirmPublish && <ConfirmDialog
      busy={builder.mutationStatus === "loading"}
      confirmLabel="Yayımla"
      danger={false}
      description="Hazırkı dəyişikliklər canlı saytda dərhal görünsün?"
      onClose={() => setConfirmPublish(false)}
      onConfirm={publish}
      title="Canlıya yayımla"
    />}
  </div>;
}
