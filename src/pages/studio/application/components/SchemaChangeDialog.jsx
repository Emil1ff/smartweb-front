import {
  AlertTriangle,
  Check,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import {
  buildSchemaChangeProposal,
  isSchemaChangeBatchSizeValid,
  isSchemaChangeVersionConflict,
  parseBackfillValue,
  SCHEMA_CHANGE_PROGRESS,
  schemaChangeAllowedActions,
  schemaChangeImpact,
  schemaChangePlanTarget,
  schemaChangeProgressIndex,
  strengtheningKeys,
  unwrapSchemaChangePlan,
} from "@/features/schemaChanges/schemaChangeWorkflow";
import { useLiveDomainEvent } from "@/hooks/useLiveDomainEvent";
import { schemaChangeApi } from "@/services/api";
import { liveMatchesApplication, liveTypeStartsWith } from "@/utils/liveEvents";

export function SchemaChangeDialog({
  applicationId,
  draftRevision,
  existingPlanRedirected = false,
  field,
  initialPlan,
  model,
  onChanged,
  onClose,
  publishedVersion,
  target,
}) {
  const { t } = useTranslation();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [plan, setPlan] = useState(initialPlan ?? null);
  const [busyAction, setBusyAction] = useState("");
  const [loading, setLoading] = useState(Boolean(initialPlan?.id));
  const [error, setError] = useState("");
  const [sourceStale, setSourceStale] = useState(false);
  const [notice, setNotice] = useState(() =>
    existingPlanRedirected ? t("schemaChange.message.modelPlanExists") : "",
  );
  const [batchSize, setBatchSize] = useState(100);
  const [backfillMode, setBackfillMode] = useState(() => {
    const backfill = initialPlan?.backfill;
    if (backfill?.defaultProvided === true)
      return backfill.defaultValue === null ? "NULL" : "VALUE";
    if (!initialPlan || !Object.hasOwn(initialPlan, "backfillValue")) return "NONE";
    return initialPlan.backfillValue === null ? "NULL" : "VALUE";
  });
  const [backfillInput, setBackfillInput] = useState(() => {
    const value = initialPlan?.backfill?.defaultValue ?? initialPlan?.backfillValue;
    return value === null || value === undefined ? "" : String(value);
  });

  const effectiveTarget = plan
    ? schemaChangePlanTarget(plan, target ?? field)
    : target ?? schemaChangePlanTarget({}, field);
  const changedKeys = useMemo(
    () => strengtheningKeys(field, effectiveTarget),
    [effectiveTarget, field],
  );
  const actions = schemaChangeAllowedActions(plan);
  const impact = schemaChangeImpact(plan);
  const activeProgressIndex = schemaChangeProgressIndex(plan?.status);

  const reloadPlan = useCallback(async ({ announce = false } = {}) => {
    const planId = plan?.id ?? initialPlan?.id;
    if (!planId) return null;
    try {
      const response = await schemaChangeApi.get(
        language,
        token,
        applicationId,
        planId,
      );
      const latest = unwrapSchemaChangePlan(response);
      if (latest) setPlan(latest);
      setError("");
      if (announce) setNotice(t("schemaChange.message.reloaded"));
      return latest;
    } catch (requestError) {
      setError(requestError.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, [applicationId, initialPlan?.id, language, plan?.id, t, token]);

  useEffect(() => {
    if (!initialPlan?.id) return undefined;
    const timer = window.setTimeout(() => reloadPlan(), 0);
    return () => window.clearTimeout(timer);
  }, [initialPlan?.id, reloadPlan]);

  useLiveDomainEvent(
    (event) =>
      Boolean(plan?.id) &&
      liveMatchesApplication(event, applicationId) &&
      (event?.scope?.planId === plan.id ||
        liveTypeStartsWith(
          event,
          "schema-change.",
          "schema.change.",
          "builder.schema-change.",
          "builder.schema_change.",
          "builder.schema_change_plan.",
        )),
    () => reloadPlan(),
    250,
  );

  function selectedBackfill() {
    if (backfillMode === "NONE") return { present: false, ok: true };
    if (backfillMode === "NULL") return { present: true, ok: true, value: null };
    const parsed = parseBackfillValue(backfillInput, field.type);
    return { present: true, ...parsed };
  }

  async function createPlan(event) {
    event.preventDefault();
    const backfill = selectedBackfill();
    if (effectiveTarget.required === true && backfill.present && backfill.value === null) {
      setError(t("schemaChange.backfill.nullWarning"));
      return;
    }
    if (!backfill.ok) {
      setError(t("schemaChange.message.backfillInvalid", { type: field.type }));
      return;
    }
    if (
      !Number.isInteger(publishedVersion) ||
      !Number.isInteger(draftRevision) ||
      !Number.isInteger(model.version) ||
      !Number.isInteger(field.version)
    ) {
      setError(t("schemaChange.message.releaseVersionMissing"));
      return;
    }
    setBusyAction("CREATE");
    setError("");
    setNotice("");
    try {
      const response = await schemaChangeApi.create(
        language,
        token,
        applicationId,
        model.id,
        field.id,
        buildSchemaChangeProposal({
          backfill,
          draftRevision,
          field,
          model,
          publishedVersion,
          target: effectiveTarget,
        }),
      );
      const created = unwrapSchemaChangePlan(response);
      setPlan(created);
      setNotice(t("schemaChange.message.created"));
      await onChanged(created);
    } catch (requestError) {
      if (isSchemaChangeVersionConflict(requestError)) {
        const latest = unwrapSchemaChangePlan(requestError.payload);
        if (latest) setPlan(latest);
        setSourceStale(true);
        setError(t("schemaChange.message.sourceConflict"));
        await onChanged(latest);
      } else if ([
        "SCHEMA_CHANGE_PLAN_IN_PROGRESS",
        "SCHEMA_CHANGE_MODEL_PLAN_ACTIVE",
        "SCHEMA_CHANGE_PLAN_ALREADY_EXISTS",
        "MODEL_SCHEMA_CHANGE_IN_PROGRESS",
      ].includes(requestError.code)) {
        setError(t("schemaChange.message.modelPlanExists"));
      } else {
        setError(requestError.message);
      }
    } finally {
      setBusyAction("");
    }
  }

  async function runAction(action) {
    if (!plan?.id || !Number.isInteger(plan.version)) return;
    if (action === "BACKFILL" && !isSchemaChangeBatchSizeValid(batchSize)) {
      setError(t("schemaChange.message.batchInvalid"));
      return;
    }
    if (
      action === "ROLLBACK" &&
      !window.confirm(t("schemaChange.rollbackConfirm"))
    ) return;
    setBusyAction(action);
    setError("");
    setNotice("");
    try {
      const body = {
        expectedVersion: plan.version,
        ...(action === "BACKFILL" ? { batchSize: Number(batchSize) } : {}),
      };
      const call = {
        VALIDATE: schemaChangeApi.validate,
        BACKFILL: schemaChangeApi.backfill,
        RETRY: schemaChangeApi.retry,
        ROLLBACK: schemaChangeApi.rollback,
      }[action];
      const response = await call(
        language,
        token,
        applicationId,
        plan.id,
        body,
      );
      const updated = unwrapSchemaChangePlan(response) ?? await reloadPlan();
      if (!updated) {
        setNotice("");
        await onChanged();
        return;
      }
      setPlan(updated);
      if (updated.status === "FAILED" && !updated.rolledBackAt) {
        setNotice("");
        setError(schemaChangeFailureMessage(updated, t));
      } else {
        setNotice(t(`schemaChange.message.${action.toLowerCase()}Done`));
      }
      await onChanged(updated);
    } catch (requestError) {
      if (isSchemaChangeVersionConflict(requestError)) {
        await reloadPlan({ announce: true });
        setError(t("schemaChange.message.conflict"));
        await onChanged();
      } else {
        const failed =
          unwrapSchemaChangePlan(requestError.payload) ?? await reloadPlan();
        if (failed) {
          setPlan(failed);
        }
        setNotice("");
        setError(
          failed?.status === "FAILED" && !failed.rolledBackAt
            ? schemaChangeFailureMessage(failed, t, requestError.message)
            : requestError.message,
        );
        await onChanged(failed);
      }
    } finally {
      setBusyAction("");
    }
  }

  return (
    <Modal
      description={t("schemaChange.dialog.description", {
        field: field.label,
        model: model.name,
      })}
      onClose={onClose}
      size="wide"
      title={t("schemaChange.dialog.title")}
    >
      <div className="space-y-5 p-6">
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-sm leading-6 text-indigo-900">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-indigo-600" />
            <p>{t("schemaChange.serverAuthority")}</p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm font-bold text-slate-500" role="status">
            <LoaderCircle className="size-5 animate-spin" />
            {t("schemaChange.loading")}
          </div>
        ) : plan ? (
          <>
            <ol
              aria-label={t("schemaChange.progressLabel")}
              className="grid gap-2 sm:grid-cols-5"
            >
              {SCHEMA_CHANGE_PROGRESS.map((status, index) => {
                const complete = activeProgressIndex > index;
                const current = plan.status === status;
                return (
                  <li
                    aria-current={current ? "step" : undefined}
                    className={`rounded-xl border px-3 py-3 text-center text-xs font-black ${
                      current
                        ? "border-indigo-500 bg-indigo-50 text-indigo-700"
                        : complete
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-white text-slate-400"
                    }`}
                    key={status}
                  >
                    {complete ? <Check className="mx-auto mb-1 size-4" /> : null}
                    {t(`schemaChange.status.${status.toLowerCase()}`)}
                  </li>
                );
              })}
            </ol>

            <div className="grid gap-3 sm:grid-cols-5" aria-label={t("schemaChange.impact.title")}>
              <ImpactValue label={t("schemaChange.impact.total")} value={impact.totalRecords} />
              <ImpactValue label={t("schemaChange.impact.affected")} value={impact.affectedRecords} />
              <ImpactValue label={t("schemaChange.impact.duplicates")} value={impact.duplicateRecords} />
              <ImpactValue label={t("schemaChange.impact.processed")} value={impact.processedRecords} />
              <ImpactValue label={t("schemaChange.impact.remaining")} value={impact.remainingRecords} />
            </div>

            {impact.validationComplete === false && (
              <div
                className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
                role="alert"
              >
                <p className="flex items-center gap-2 font-black">
                  <AlertTriangle className="size-4" />
                  {t("schemaChange.preflight.boundedTitle")}
                </p>
                <p className="mt-1 leading-5">
                  {t("schemaChange.preflight.boundedDescription", {
                    limit: impact.validationLimit ?? "—",
                    scanned: impact.validationScannedRecords ?? "—",
                    total: impact.totalRecords ?? "—",
                  })}
                </p>
              </div>
            )}

            {plan.status === "FAILED" && !plan.rolledBackAt && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800" role="alert">
                <p className="flex items-center gap-2 font-black">
                  <AlertTriangle className="size-4" />
                  {t("schemaChange.failedTitle")}
                </p>
                <p className="mt-1 leading-5">{plan.lastErrorMessage ?? plan.failureReason ?? plan.error?.message ?? t("schemaChange.failedFallback")}</p>
                <p className="mt-2 text-xs font-bold">{t("schemaChange.failedResolution")}</p>
              </div>
            )}

            {impact.blockers.length > 0 && (
              <section aria-labelledby="schema-change-blockers">
                <h3 className="text-sm font-black text-slate-900" id="schema-change-blockers">
                  {t("schemaChange.blockers")}
                </h3>
                <ul className="mt-2 space-y-2">
                  {impact.blockers.map((blocker) => (
                    <li className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900" key={blocker.code}>
                      <b>{blocker.code}</b> — {t(`schemaChange.blocker.${blocker.code}`, { defaultValue: blocker.message })}
                      {Number.isFinite(blocker.count) ? ` (${blocker.count})` : ""}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <TargetSummary changedKeys={changedKeys} t={t} />

            {actions.includes("BACKFILL") && (
              <label className="block text-sm font-bold text-slate-700">
                {t("schemaChange.batchSize")}
                <input
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal sm:max-w-48"
                  max={500}
                  min={1}
                  onChange={(event) => setBatchSize(event.target.value)}
                  type="number"
                  value={batchSize}
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  {t("schemaChange.batchHint")}
                </span>
              </label>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <Button onClick={onClose} variant="secondary">
                {t("schemaChange.action.close")}
              </Button>
              {actions.includes("ROLLBACK") && (
                <Button disabled={Boolean(busyAction)} onClick={() => runAction("ROLLBACK")} variant="danger">
                  <RotateCcw className="size-4" />
                  {t("schemaChange.action.rollback")}
                </Button>
              )}
              {actions.includes("RETRY") && (
                <Button disabled={Boolean(busyAction)} onClick={() => runAction("RETRY")}>
                  {t("schemaChange.action.retry")}
                </Button>
              )}
              {actions.includes("VALIDATE") && (
                <Button disabled={Boolean(busyAction)} onClick={() => runAction("VALIDATE")}>
                  {t("schemaChange.action.validate")}
                </Button>
              )}
              {actions.includes("BACKFILL") && (
                <Button
                  disabled={Boolean(busyAction) || !isSchemaChangeBatchSizeValid(batchSize)}
                  onClick={() => runAction("BACKFILL")}
                >
                  {plan.status === "BACKFILLING" || plan.status === "READY"
                    ? t("schemaChange.action.continueBackfill")
                    : t("schemaChange.action.startBackfill")}
                </Button>
              )}
            </div>
          </>
        ) : (
          <form className="space-y-5" onSubmit={createPlan}>
            <TargetSummary changedKeys={changedKeys} t={t} />
            <fieldset className="space-y-3">
              <legend className="text-sm font-black text-slate-900">
                {t("schemaChange.backfill.title")}
              </legend>
              <p className="text-xs leading-5 text-slate-500">
                {t("schemaChange.backfill.description")}
              </p>
              <label className="block text-sm font-bold text-slate-700">
                {t("schemaChange.backfill.mode")}
                <select
                  className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal"
                  onChange={(event) => setBackfillMode(event.target.value)}
                  value={backfillMode}
                >
                  <option value="NONE">{t("schemaChange.backfill.none")}</option>
                  <option value="VALUE">{t("schemaChange.backfill.value")}</option>
                  <option disabled={effectiveTarget.required === true} value="NULL">{t("schemaChange.backfill.null")}</option>
                </select>
              </label>
              {backfillMode === "VALUE" && (
                <label className="block text-sm font-bold text-slate-700">
                  {t("schemaChange.backfill.input", { type: field.type })}
                  <input
                    className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal"
                    onChange={(event) => setBackfillInput(event.target.value)}
                    value={backfillInput}
                  />
                  {["MULTI_SELECT", "MULTIPLE_FILES"].includes(field.type) && (
                    <span className="mt-1 block text-xs font-normal text-slate-500">
                      {t("schemaChange.backfill.arrayHint")}
                    </span>
                  )}
                </label>
              )}
              {backfillMode === "NULL" && (
                <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
                  {t("schemaChange.backfill.nullWarning")}
                </p>
              )}
            </fieldset>
            <div className="flex justify-end gap-2">
              <Button disabled={Boolean(busyAction)} onClick={onClose} variant="secondary">
                {t("schemaChange.action.cancel")}
              </Button>
              <Button disabled={Boolean(busyAction) || sourceStale} type="submit">
                {busyAction === "CREATE"
                  ? t("schemaChange.action.creating")
                  : t("schemaChange.action.createPlan")}
              </Button>
            </div>
          </form>
        )}

        {notice && (
          <p className="rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700" role="status">
            {notice}
          </p>
        )}
        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}

function ImpactValue({ label, value }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
      <p className="text-[10px] font-black uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-xl font-black text-slate-900">{value ?? "—"}</p>
    </div>
  );
}

function schemaChangeFailureMessage(plan, t, fallback) {
  return (
    plan?.lastErrorMessage ??
    plan?.failureReason ??
    plan?.error?.message ??
    fallback ??
    t("schemaChange.failedFallback")
  );
}

function TargetSummary({ changedKeys, t }) {
  return (
    <section className="rounded-xl border border-slate-200 p-4">
      <h3 className="text-sm font-black text-slate-900">{t("schemaChange.targetTitle")}</h3>
      {changedKeys.length ? (
        <ul className="mt-2 flex flex-wrap gap-2">
          {changedKeys.map((key) => (
            <li className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700" key={key}>
              {t(`schemaChange.constraint.${key}`)}: false → true
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-xs text-slate-500">{t("schemaChange.targetExisting")}</p>
      )}
    </section>
  );
}
