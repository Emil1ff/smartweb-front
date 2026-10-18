import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import {
  schemaChangePlanSupportsField,
  schemaChangeTarget,
  unwrapSchemaChangePlan,
  weakeningKeys,
} from "@/features/schemaChanges/schemaChangeWorkflow";
import { schemaApi } from "@/services/api";

const CONSTRAINTS = ["required", "unique", "indexed", "searchable", "sortable"];

export function FieldSettingsDialog({
  applicationId,
  field,
  model,
  onClose,
  onPlanRequired,
  onSaved,
}) {
  const { t } = useTranslation();
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [form, setForm] = useState(() => ({
    label: field.label,
    ...schemaChangeTarget(field),
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const planSupported = schemaChangePlanSupportsField(field);

  function changeConstraint(key, checked) {
    setForm((current) => ({
      ...current,
      [key]: checked,
      ...(key === "unique" && checked ? { indexed: true } : {}),
    }));
  }

  async function submit(event) {
    event.preventDefault();
    const target = schemaChangeTarget(form);
    const weakenedKeys = weakeningKeys(field, target);
    setSaving(true);
    setError("");
    try {
      await schemaApi.updateField(
        language,
        token,
        applicationId,
        model.id,
        field.id,
        { label: form.label.trim(), ...target, version: field.version },
      );
      await onSaved();
      onClose();
    } catch (requestError) {
      if (requestError.code === "SCHEMA_CHANGE_PLAN_REQUIRED") {
        if (!planSupported) {
          setError(t("schemaChange.field.planUnsupported", { type: field.type }));
          return;
        }
        if (weakenedKeys.length) {
          setError(t("schemaChange.field.weakeningUnsupported", {
            constraints: weakenedKeys.map((key) => t(`schemaChange.constraint.${key}`)).join(", "),
          }));
          return;
        }
        if (form.label.trim() !== field.label) {
          setError(t("schemaChange.field.saveLabelSeparately"));
          return;
        }
        onPlanRequired({
          field,
          model,
          target,
          initialPlan: unwrapSchemaChangePlan(requestError.payload),
        });
        return;
      }
      if (requestError.code === "FIELD_VERSION_CONFLICT") {
        setStale(true);
        await onSaved();
      }
      setError(
        requestError.code === "FIELD_VERSION_CONFLICT"
          ? t("schemaChange.field.versionConflict")
          : requestError.message,
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      description={t("schemaChange.field.description", { model: model.name })}
      onClose={onClose}
      title={t("schemaChange.field.title", { field: field.label })}
    >
      <form className="space-y-5 p-6" onSubmit={submit}>
        <label className="block text-sm font-bold text-slate-700">
          {t("schemaChange.field.label")}
          <input
            className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100"
            maxLength={120}
            onChange={(event) =>
              setForm((current) => ({ ...current, label: event.target.value }))
            }
            required
            value={form.label}
          />
        </label>
        <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
          {t("schemaChange.field.immutableType", { type: field.type })}
        </div>
        <fieldset>
          <legend className="mb-2 text-sm font-bold text-slate-700">
            {t("schemaChange.field.constraints")}
          </legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {CONSTRAINTS.map((key) => (
              <label
                className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-bold text-slate-700"
                key={key}
              >
                <input
                  checked={form[key]}
                  className="size-4 accent-indigo-600"
                  disabled={field.isSystem || (key === "indexed" && form.unique)}
                  onChange={(event) => changeConstraint(key, event.target.checked)}
                  type="checkbox"
                />
                {t(`schemaChange.constraint.${key}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-800">
          {field.isSystem
            ? t("schemaChange.field.systemConstraintsImmutable")
            : t("schemaChange.field.safetyHint")}
        </p>
        {error && (
          <p className="rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button disabled={saving} onClick={onClose} variant="secondary">
            {t("schemaChange.action.cancel")}
          </Button>
          <Button disabled={saving || stale || !form.label.trim()} type="submit">
            {saving ? t("schemaChange.action.saving") : t("schemaChange.action.review")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
