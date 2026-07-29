import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

const NUMERIC_FIELD_TYPES = new Set([
  "INTEGER",
  "DECIMAL",
  "CURRENCY",
  "PERCENT",
]);
const TEXT_FILTER_OPERATORS = [
  ["EQ", "Bərabərdir"],
  ["NE", "Bərabər deyil"],
  ["CONTAINS", "Tərkibində var"],
  ["STARTS_WITH", "Bununla başlayır"],
  ["ENDS_WITH", "Bununla bitir"],
  ["GT", "Böyükdür"],
  ["GTE", "Böyük və ya bərabərdir"],
  ["LT", "Kiçikdir"],
  ["LTE", "Kiçik və ya bərabərdir"],
  ["IN", "Siyahıdan biridir"],
  ["IS_NULL", "Boşdur"],
];
const SCALAR_FILTER_OPERATORS = TEXT_FILTER_OPERATORS.filter(
  ([operator]) =>
    !["CONTAINS", "STARTS_WITH", "ENDS_WITH"].includes(operator),
);
const ACTION_TYPES = {
  TABLE: [
    ["NAVIGATE", "Səhifəyə keç"],
    ["OPEN_DETAIL", "Qeydin detallarını aç"],
    ["OPEN_FORM", "Qeydi redaktə formasında aç"],
    ["DELETE_RECORD", "Qeydi sil"],
  ],
  DETAIL: [
    ["NAVIGATE", "Səhifəyə keç"],
    ["OPEN_FORM", "Qeydi redaktə formasında aç"],
    ["DELETE_RECORD", "Qeydi sil"],
  ],
  FORM: [["NAVIGATE", "Səhifəyə keç"]],
  STATISTIC: [["NAVIGATE", "Səhifəyə keç"]],
};

export function ComponentSettingsModal({
  component,
  error,
  models,
  pages = [],
  saving,
  onClose,
  onSave,
}) {
  const initial = useMemo(
    () => componentForm(component),
    [component],
  );
  const [form, setForm] = useState(initial);
  const [validationError, setValidationError] = useState("");
  const model = models.find((item) => item.id === form.modelId);
  const availableFields = (model?.fields ?? []).filter(
    (field) => !field.isDeprecated,
  );
  const selectableFields =
    component.type === "FORM"
      ? availableFields.filter((field) => !field.isSystem)
      : availableFields;
  const numericFields = availableFields.filter((field) =>
    NUMERIC_FIELD_TYPES.has(field.type),
  );
  const filterableFields = availableFields.filter(
    (field) =>
      (field.indexed ||
        field.searchable ||
        field.sortable ||
        field.unique),
  );
  const set = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));

  function changeModel(modelId) {
    const nextModel = models.find((item) => item.id === modelId);
    const nextFields = (nextModel?.fields ?? [])
      .filter(
        (field) =>
          !field.isDeprecated &&
          (component.type !== "FORM" || !field.isSystem),
      )
      .map((field) => field.key);
    setForm((current) => ({
      ...current,
      modelId,
      fields: nextFields,
      sortField: "",
      statisticField: "",
      filters: [],
    }));
  }

  function toggleField(key) {
    setForm((current) => ({
      ...current,
      fields: current.fields.includes(key)
        ? current.fields.filter((item) => item !== key)
        : [...current.fields, key],
    }));
  }

  function submit(event) {
    event.preventDefault();
    if (!form.title.trim())
      return setValidationError("Komponentin başlığı boş ola bilməz.");
    if (!model)
      return setValidationError("Komponent üçün məlumat cədvəli seçin.");
    if (
      component.type !== "STATISTIC" &&
      !form.fields.length
    )
      return setValidationError("Ən azı bir sahə seçilməlidir.");
    if (component.type === "FORM" && form.mode === "CREATE") {
      const missingRequired = selectableFields.find(
        (field) =>
          field.required &&
          field.defaultValue == null &&
          !form.fields.includes(field.key),
      );
      if (missingRequired)
        return setValidationError(
          `${missingRequired.label} məcburi sahədir və yaratma formasında olmalıdır.`,
        );
    }
    if (
      component.type === "STATISTIC" &&
      form.aggregation !== "COUNT" &&
      !form.statisticField
    )
      return setValidationError(
        "Bu hesablamaya uyğun rəqəmsal sahə seçilməlidir.",
      );
    const filterError = validateFilters(form.filters, filterableFields);
    if (filterError) return setValidationError(filterError);
    const actionError = validateActions(component.type, form.actions, pages);
    if (actionError) return setValidationError(actionError);

    const permissionCodes = form.permissionCodes
      .split(",")
      .map((code) => code.trim())
      .filter(Boolean);
    if (form.visibility === "PERMISSIONS" && !permissionCodes.length)
      return setValidationError(
        "İcazəli görünüş üçün ən azı bir permission kodu yazın.",
      );

    const config = buildConfig(component, form);
    const binding = buildBinding(component, form, availableFields);
    setValidationError("");
    onSave({
      config,
      binding,
      accessPolicy: accessPolicy(form.visibility, permissionCodes),
      version: component.version,
    });
  }

  return (
    <Modal
      description="Məlumat mənbəyini, göstərilən sahələri və komponent davranışını idarə edin."
      title={`${componentTypeLabel(component.type)} komponentini sazla`}
      onClose={onClose}
    >
      <form className="space-y-5 p-6" onSubmit={submit}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            autoFocus
            label={component.type === "STATISTIC" ? "Göstəricinin adı" : "Başlıq"}
            maxLength={160}
            value={form.title}
            onChange={(value) => set("title", value)}
          />
          <Select
            label="Məlumat cədvəli"
            options={models.map((item) => [item.id, item.name])}
            value={form.modelId}
            onChange={changeModel}
          />
        </div>

        {component.type !== "STATISTIC" && (
          <FieldChecklist
            fields={selectableFields}
            selected={form.fields}
            type={component.type}
            onToggle={toggleField}
          />
        )}

        {component.type === "TABLE" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Bir səhifədə qeyd sayı"
              max={100}
              min={1}
              type="number"
              value={form.pageSize}
              onChange={(value) => set("pageSize", Number(value))}
            />
            <Select
              label="Sıralama sahəsi"
              options={[
                ["", "Avtomatik sıra"],
                ...availableFields
                  .filter((field) => field.sortable)
                  .map((field) => [field.key, field.label]),
              ]}
              value={form.sortField}
              onChange={(value) => set("sortField", value)}
            />
            {form.sortField && (
              <Select
                label="Sıralama istiqaməti"
                options={[
                  ["ASC", "Artan"],
                  ["DESC", "Azalan"],
                ]}
                value={form.sortDirection}
                onChange={(value) => set("sortDirection", value)}
              />
            )}
            <Toggle
              checked={form.showSearch}
              label="Axtarış sahəsini göstər"
              onChange={(value) => set("showSearch", value)}
            />
            <Toggle
              checked={form.selectable}
              label="Qeydləri seçməyə icazə ver"
              onChange={(value) => set("selectable", value)}
            />
          </div>
        )}

        {component.type === "FORM" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Formun işi"
              options={[
                ["CREATE", "Yeni qeyd yarat"],
                ["UPDATE", "Mövcud qeydi yenilə"],
              ]}
              value={form.mode}
              onChange={(value) => set("mode", value)}
            />
            <Field
              label="Göndər düyməsinin mətni"
              maxLength={80}
              value={form.submitLabel}
              onChange={(value) => set("submitLabel", value)}
            />
            {form.mode === "UPDATE" && (
              <Field
                hint="URL-dən qeyd ID-sini götürən parametr"
                label="Qeyd parametri"
                value={form.recordParam}
                onChange={(value) => set("recordParam", value)}
              />
            )}
          </div>
        )}

        {component.type === "DETAIL" && (
          <Field
            hint="URL-dən qeyd ID-sini götürən parametr"
            label="Qeyd parametri"
            value={form.recordParam}
            onChange={(value) => set("recordParam", value)}
          />
        )}

        {component.type === "STATISTIC" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Hesablama"
              options={[
                ["COUNT", "Qeyd sayı"],
                ["SUM", "Cəm"],
                ["AVG", "Orta qiymət"],
                ["MIN", "Minimum"],
                ["MAX", "Maksimum"],
              ]}
              value={form.aggregation}
              onChange={(value) => set("aggregation", value)}
            />
            {form.aggregation !== "COUNT" && (
              <Select
                label="Rəqəmsal sahə"
                options={numericFields.map((field) => [
                  field.key,
                  field.label,
                ])}
                value={form.statisticField}
                onChange={(value) => set("statisticField", value)}
              />
            )}
            <Field
              hint="Məsələn: AZN və ya ədəd"
              label="Göstərmə formatı"
              maxLength={80}
              value={form.format}
              onChange={(value) => set("format", value)}
            />
          </div>
        )}

        {["TABLE", "STATISTIC"].includes(component.type) && (
          <FilterEditor
            fields={filterableFields}
            filters={form.filters}
            onChange={(value) => set("filters", value)}
          />
        )}

        <ActionEditor
          actions={form.actions}
          componentType={component.type}
          pages={pages}
          onChange={(value) => set("actions", value)}
        />

        <Select
          label="Komponenti kim görə bilər?"
          options={[
            ["EVERYONE", "Səhifəni görən hər kəs"],
            ["OWNER", "Yalnız sistemi yaradan şəxs"],
            ["PERMISSIONS", "Seçilmiş permission-ları olanlar"],
          ]}
          value={form.visibility}
          onChange={(value) => set("visibility", value)}
        />
        {form.visibility === "PERMISSIONS" && (
          <Field
            hint="Kodları vergüllə ayırın."
            label="Permission kodları"
            value={form.permissionCodes}
            onChange={(value) => set("permissionCodes", value)}
          />
        )}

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
            {saving ? "Saxlanılır..." : "Komponenti saxla"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function componentForm(component) {
  const binding = component.binding ?? {};
  const config = component.config ?? {};
  const policy = component.accessPolicy ?? {};
  const permissionCodes = Array.isArray(policy.permissionCodes)
    ? policy.permissionCodes
    : [];
  return {
    title: config.title ?? config.label ?? "",
    modelId: binding.modelId ?? "",
    fields: binding.columns ?? binding.fields ?? [],
    pageSize: config.pageSize ?? 25,
    showSearch: config.showSearch ?? true,
    selectable: config.selectable ?? false,
    sortField: binding.sort?.field ?? "",
    sortDirection: binding.sort?.direction ?? "ASC",
    mode: binding.mode ?? "CREATE",
    recordParam: binding.recordParam ?? "id",
    submitLabel: config.submitLabel ?? "Yadda saxla",
    aggregation: binding.aggregation ?? "COUNT",
    statisticField: binding.field ?? "",
    format: config.format ?? "",
    filters: Array.isArray(binding.filters)
      ? binding.filters.map((filter) => ({
          field: filter.field ?? "",
          operator: filter.operator ?? "EQ",
          value: filterValueText(filter.value),
        }))
      : [],
    actions: componentActions(component.type, config),
    visibility: policy.ownerOnly
      ? "OWNER"
      : permissionCodes.length
        ? "PERMISSIONS"
        : "EVERYONE",
    permissionCodes: permissionCodes.join(", "),
  };
}

function buildConfig(component, form) {
  const config = { ...(component.config ?? {}) };
  const titleKey = component.type === "STATISTIC" ? "label" : "title";
  config[titleKey] = form.title.trim();
  if (component.type === "TABLE") {
    config.pageSize = Math.max(1, Math.min(100, Number(form.pageSize) || 25));
    config.showSearch = form.showSearch;
    config.selectable = form.selectable;
    config.rowActions = buildActions(form.actions);
  }
  if (component.type === "FORM") {
    config.submitLabel = form.submitLabel.trim() || "Yadda saxla";
    setSingleAction(config, "successAction", form.actions);
  }
  if (component.type === "DETAIL")
    config.actions = buildActions(form.actions);
  if (component.type === "STATISTIC") {
    if (form.format.trim()) config.format = form.format.trim();
    else delete config.format;
    setSingleAction(config, "action", form.actions);
  }
  return config;
}

function buildBinding(component, form, availableFields) {
  const binding = {
    ...(component.binding ?? {}),
    modelId: form.modelId,
  };
  if (component.type === "TABLE") {
    binding.columns = form.fields;
    binding.filters = buildFilters(form.filters, availableFields);
    if (form.sortField)
      binding.sort = {
        field: form.sortField,
        direction: form.sortDirection,
      };
    else delete binding.sort;
  }
  if (component.type === "FORM") {
    binding.fields = form.fields;
    binding.mode = form.mode;
    if (form.mode === "UPDATE")
      binding.recordParam = form.recordParam.trim() || "id";
    else delete binding.recordParam;
  }
  if (component.type === "DETAIL") {
    binding.fields = form.fields;
    binding.recordParam = form.recordParam.trim() || "id";
  }
  if (component.type === "STATISTIC") {
    binding.aggregation = form.aggregation;
    binding.filters = buildFilters(form.filters, availableFields);
    if (form.aggregation === "COUNT") delete binding.field;
    else binding.field = form.statisticField;
  }
  return binding;
}

function componentActions(type, config) {
  const value =
    type === "TABLE"
      ? config.rowActions
      : type === "DETAIL"
        ? config.actions
        : type === "FORM"
          ? config.successAction
          : config.action;
  const items = Array.isArray(value) ? value : value ? [value] : [];
  return items
    .filter((item) => item && typeof item === "object")
    .map((item) => ({
      ...item,
      type: item.type ?? "NAVIGATE",
      label: item.label ?? "",
      targetPageId: item.targetPageId ?? "",
    }));
}

function buildActions(actions) {
  return actions.map((action) => {
    const item = { type: action.type };
    const label = String(action.label ?? "").trim();
    if (label) item.label = label;
    if (actionNeedsTarget(action.type))
      item.targetPageId = action.targetPageId;
    if (
      action.accessPolicy &&
      typeof action.accessPolicy === "object" &&
      !Array.isArray(action.accessPolicy)
    )
      item.accessPolicy = action.accessPolicy;
    return item;
  });
}

function setSingleAction(config, key, actions) {
  const [action] = buildActions(actions);
  if (action) config[key] = action;
  else delete config[key];
}

function buildFilters(filters, fields) {
  const fieldMap = new Map(fields.map((field) => [field.key, field]));
  return filters.map((filter) => {
    const item = {
      field: filter.field,
      operator: filter.operator,
    };
    if (filter.operator !== "IS_NULL")
      item.value = parseFilterValue(
        filter.value,
        fieldMap.get(filter.field),
        filter.operator,
      );
    return item;
  });
}

function validateFilters(filters, fields) {
  if (filters.length > 20) return "Ən çox 20 sabit filter əlavə edilə bilər.";
  const fieldMap = new Map(fields.map((field) => [field.key, field]));
  for (const [index, filter] of filters.entries()) {
    const field = fieldMap.get(filter.field);
    if (!field)
      return `${index + 1}-ci filter üçün əlçatan sahə seçin.`;
    if (!operatorsForField(field).some(([value]) => value === filter.operator))
      return `${field.label} sahəsi üçün seçilmiş operator uyğun deyil.`;
    try {
      if (filter.operator !== "IS_NULL")
        parseFilterValue(filter.value, field, filter.operator);
    } catch (filterError) {
      return `${field.label}: ${filterError.message}`;
    }
  }
  return "";
}

function validateActions(type, actions, pages) {
  const allowed = new Set((ACTION_TYPES[type] ?? []).map(([value]) => value));
  const limit = ["TABLE", "DETAIL"].includes(type) ? 20 : 1;
  if (actions.length > limit)
    return limit === 1
      ? "Bu komponent üçün yalnız bir keçid əməliyyatı seçilə bilər."
      : "Ən çox 20 əməliyyat əlavə edilə bilər.";
  const pageIds = new Set(
    pages.filter((page) => !page.deletedAt).map((page) => page.id),
  );
  for (const [index, action] of actions.entries()) {
    if (!allowed.has(action.type))
      return `${index + 1}-ci əməliyyat bu komponent üçün uyğun deyil.`;
    if (String(action.label ?? "").trim().length > 80)
      return "Əməliyyat adı 80 simvoldan uzun ola bilməz.";
    if (actionNeedsTarget(action.type) && !pageIds.has(action.targetPageId))
      return `${index + 1}-ci əməliyyat üçün hədəf səhifə seçin.`;
  }
  return "";
}

function parseFilterValue(rawValue, field, operator) {
  const values =
    operator === "IN"
      ? String(rawValue ?? "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
      : [rawValue];
  if (!values.length) throw new Error("ən azı bir dəyər daxil edin.");
  if (values.length > 100)
    throw new Error("siyahıda ən çox 100 dəyər ola bilər.");
  const parsed = values.map((value) => parseScalarFilterValue(value, field));
  return operator === "IN" ? parsed : parsed[0];
}

function parseScalarFilterValue(rawValue, field) {
  if (NUMERIC_FIELD_TYPES.has(field.type)) {
    if (
      rawValue === null ||
      rawValue === undefined ||
      String(rawValue).trim() === ""
    )
      throw new Error("rəqəm daxil edin.");
    const number = Number(rawValue);
    if (
      !Number.isFinite(number) ||
      (field.type === "INTEGER" && !Number.isSafeInteger(number))
    )
      throw new Error("düzgün rəqəm daxil edin.");
    return number;
  }
  if (field.type === "BOOLEAN") {
    if (rawValue === true || rawValue === "true") return true;
    if (rawValue === false || rawValue === "false") return false;
    throw new Error("Bəli və ya Xeyr seçin.");
  }
  const text = String(rawValue ?? "").trim();
  if (!text) throw new Error("filter dəyəri boş ola bilməz.");
  if (field.type === "DATE" && !/^\d{4}-\d{2}-\d{2}$/.test(text))
    throw new Error("tarixi YYYY-MM-DD formatında daxil edin.");
  if (
    ["DATE", "DATETIME"].includes(field.type) &&
    Number.isNaN(new Date(text).getTime())
  )
    throw new Error("düzgün tarix daxil edin.");
  return text;
}

function filterValueText(value) {
  if (Array.isArray(value)) return value.map(String).join(", ");
  if (value === undefined || value === null) return "";
  return String(value);
}

function operatorsForField(field) {
  return NUMERIC_FIELD_TYPES.has(field.type) ||
    ["BOOLEAN", "DATE", "DATETIME"].includes(field.type)
    ? SCALAR_FILTER_OPERATORS
    : TEXT_FILTER_OPERATORS;
}

function actionNeedsTarget(type) {
  return ["NAVIGATE", "OPEN_DETAIL", "OPEN_FORM"].includes(type);
}

function accessPolicy(visibility, permissionCodes) {
  if (visibility === "OWNER")
    return { ownerOnly: true, permissionCodes: [], match: "ALL" };
  if (visibility === "PERMISSIONS")
    return { ownerOnly: false, permissionCodes, match: "ALL" };
  return { ownerOnly: false, permissionCodes: [], match: "ALL" };
}

function FilterEditor({ fields, filters, onChange }) {
  function add() {
    if (!fields.length || filters.length >= 20) return;
    onChange([
      ...filters,
      {
        field: fields[0].key,
        operator: "EQ",
        value: defaultFilterValue(fields[0]),
      },
    ]);
  }
  function update(index, patch) {
    onChange(
      filters.map((filter, itemIndex) =>
        itemIndex === index ? { ...filter, ...patch } : filter,
      ),
    );
  }

  return (
    <fieldset className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <legend className="text-sm font-black text-slate-800">
            Sabit məlumat filterləri
          </legend>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Bu şərtlər komponent hər açıldıqda server sorğusuna avtomatik
            tətbiq olunur.
          </p>
        </div>
        <Button
          className="shrink-0"
          disabled={!fields.length || filters.length >= 20}
          variant="secondary"
          onClick={add}
        >
          + Filter əlavə et
        </Button>
      </div>
      {!fields.length && (
        <p className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Bu cədvəldə filter üçün indekslənmiş və ya axtarıla bilən sahə
          yoxdur.
        </p>
      )}
      <div className="mt-4 space-y-3">
        {filters.map((filter, index) => {
          const field = fields.find((item) => item.key === filter.field);
          return (
            <div
              className="grid min-w-0 gap-3 rounded-xl border border-slate-200 bg-white p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] lg:items-end"
              key={`${index}-${filter.field}`}
            >
              <Select
                label="Sahə"
                options={fields.map((item) => [item.key, item.label])}
                value={filter.field}
                onChange={(value) =>
                  update(index, {
                    field: value,
                    operator: "EQ",
                    value: defaultFilterValue(
                      fields.find((item) => item.key === value),
                    ),
                  })
                }
              />
              <Select
                label="Şərt"
                options={operatorsForField(field)}
                value={filter.operator}
                onChange={(value) =>
                  update(index, {
                    operator: value,
                    value: value === "IS_NULL" ? "" : filter.value,
                  })
                }
              />
              <FilterValueField
                field={field}
                operator={filter.operator}
                value={filter.value}
                onChange={(value) => update(index, { value })}
              />
              <Button
                className="w-full lg:w-auto"
                variant="danger"
                onClick={() =>
                  onChange(
                    filters.filter((_, itemIndex) => itemIndex !== index),
                  )
                }
              >
                Sil
              </Button>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

function defaultFilterValue(field) {
  return field?.type === "BOOLEAN" ? "true" : "";
}

function FilterValueField({ field, operator, value, onChange }) {
  if (operator === "IS_NULL")
    return (
      <div className="rounded-xl border border-dashed border-slate-200 px-4 py-3 text-sm text-slate-500">
        Dəyər tələb olunmur
      </div>
    );
  if (field?.type === "BOOLEAN" && operator !== "IN")
    return (
      <Select
        label="Dəyər"
        options={[
          ["true", "Bəli"],
          ["false", "Xeyr"],
        ]}
        value={value || "true"}
        onChange={onChange}
      />
    );
  return (
    <Field
      hint={
        operator === "IN"
          ? "Dəyərləri vergüllə ayırın."
          : undefined
      }
      label="Dəyər"
      step={NUMERIC_FIELD_TYPES.has(field?.type) ? "any" : undefined}
      type={
        operator === "IN"
          ? "text"
          : field?.type === "DATE"
            ? "date"
            : field?.type === "DATETIME"
              ? "datetime-local"
              : NUMERIC_FIELD_TYPES.has(field?.type)
                ? "number"
                : "text"
      }
      value={value}
      onChange={onChange}
    />
  );
}

function ActionEditor({ actions, componentType, pages, onChange }) {
  const actionTypes = ACTION_TYPES[componentType] ?? [];
  const multiple = ["TABLE", "DETAIL"].includes(componentType);
  const activePages = pages.filter((page) => !page.deletedAt);
  const limit = multiple ? 20 : 1;

  function add() {
    if (actions.length >= limit || !actionTypes.length) return;
    const type = actionTypes[0][0];
    onChange([
      ...actions,
      {
        type,
        label: "",
        targetPageId: actionNeedsTarget(type) ? activePages[0]?.id ?? "" : "",
      },
    ]);
  }
  function update(index, patch) {
    onChange(
      actions.map((action, itemIndex) =>
        itemIndex === index ? { ...action, ...patch } : action,
      ),
    );
  }

  return (
    <fieldset className="rounded-2xl border border-slate-200 p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <legend className="text-sm font-black text-slate-800">
            {componentType === "FORM"
              ? "Uğurlu yadda saxlamadan sonra"
              : componentType === "STATISTIC"
                ? "Göstəricinin keçidi"
                : "İstifadəçi əməliyyatları"}
          </legend>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {multiple
              ? "Düymələrin sırasını və hansı səhifəni açacağını müəyyən edin."
              : "İstəyə bağlı keçid seçin; boş saxlanarsa heç bir yönləndirmə edilməyəcək."}
          </p>
        </div>
        <Button
          className="shrink-0"
          disabled={actions.length >= limit}
          variant="secondary"
          onClick={add}
        >
          + Əməliyyat əlavə et
        </Button>
      </div>
      <div className="mt-4 space-y-3">
        {actions.map((action, index) => (
          <div
            className="grid min-w-0 gap-3 rounded-xl bg-slate-50 p-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_auto] lg:items-end"
            key={`${index}-${action.type}`}
          >
            <Select
              label="Əməliyyat"
              options={actionTypes}
              value={action.type}
              onChange={(type) =>
                update(index, {
                  type,
                  targetPageId: actionNeedsTarget(type)
                    ? action.targetPageId || activePages[0]?.id || ""
                    : "",
                })
              }
            />
            <Field
              label="Düymənin adı"
              maxLength={80}
              placeholder="Avtomatik ad"
              value={action.label}
              onChange={(value) => update(index, { label: value })}
            />
            {actionNeedsTarget(action.type) ? (
              <Select
                label="Hədəf səhifə"
                options={[
                  ["", "Səhifə seçin"],
                  ...activePages.map((page) => [
                    page.id,
                    `${page.name} (/${page.slug})`,
                  ]),
                ]}
                value={action.targetPageId}
                onChange={(value) => update(index, { targetPageId: value })}
              />
            ) : (
              <div className="rounded-xl border border-dashed border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
                Silmə təsdiqi göstəriləcək
              </div>
            )}
            <Button
              className="w-full lg:w-auto"
              variant="danger"
              onClick={() =>
                onChange(
                  actions.filter((_, itemIndex) => itemIndex !== index),
                )
              }
            >
              Sil
            </Button>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

function FieldChecklist({ fields, selected, type, onToggle }) {
  return (
    <fieldset>
      <legend className="text-sm font-black text-slate-700">
        {type === "TABLE" ? "Göstərilən sütunlar" : "Formada göstərilən sahələr"}
      </legend>
      <p className="mt-1 text-xs leading-5 text-slate-400">
        İstifadəçinin bu komponentdə görəcəyi sahələri seçin.
      </p>
      <div className="mt-3 grid max-h-56 gap-2 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
        {fields.map((field) => (
          <label
            className="flex items-center gap-3 rounded-xl bg-white px-3 py-2 text-sm font-bold text-slate-700"
            key={field.id ?? field.key}
          >
            <input
              checked={selected.includes(field.key)}
              className="size-4 accent-indigo-600"
              type="checkbox"
              onChange={() => onToggle(field.key)}
            />
            <span className="min-w-0">
              <span className="block truncate">{field.label}</span>
              <span className="block text-[10px] font-normal uppercase text-slate-400">
                {field.type}
              </span>
            </span>
          </label>
        ))}
        {!fields.length && (
          <p className="p-3 text-sm text-amber-700">
            Bu cədvəldə uyğun sahə yoxdur.
          </p>
        )}
      </div>
    </fieldset>
  );
}

function Toggle({ checked, label, onChange }) {
  return (
    <label className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-bold text-slate-700">
      <input
        checked={checked}
        className="size-4 accent-indigo-600"
        type="checkbox"
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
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

function componentTypeLabel(type) {
  return (
    {
      DETAIL: "Detallar",
      FORM: "Qeyd formu",
      STATISTIC: "Göstərici",
      TABLE: "Cədvəl",
    }[type] ?? type
  );
}
