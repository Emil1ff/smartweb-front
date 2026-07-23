import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Funnel,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { filesApi, recordsApi } from "@/services/api";
import { env } from "@/configs";

const emptyPagination = { page: 1, total: 0, pages: 0 };

export function RuntimeDataComponent({
  access,
  accessMode,
  applicationId,
  component,
  mode,
  model,
  models = [],
  relations = [],
}) {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState(emptyPagination);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("");
  const [direction, setDirection] = useState("DESC");
  const [filters, setFilters] = useState([]);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);
  const [selected, setSelected] = useState(null);
  const [count, setCount] = useState(null);
  const width = Math.min(12, component.grid?.desktop?.width ?? 12);
  const style = { gridColumn: `span ${width} / span ${width}` };
  const pageSize = Math.min(100, component.config?.pageSize ?? 25);
  const modelKey = model?.key;
  const fields = visibleFields(
    model,
    component.binding?.columns ?? component.binding?.fields,
  );
  const may = (action) =>
    mode === "published" &&
    (access?.isOwner ||
      accessMode !== "RBAC" ||
      access?.permissionCodes?.includes(`${modelKey}.${action}`));
  const mayAssign = (action) =>
    mode === "published" &&
    (access?.isOwner ||
      access?.recordScopes?.[`${modelKey}.${action}`]?.includes("ALL"));

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setQuery(search.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (
      ["STATISTIC", "DETAIL"].includes(component.type) ||
      mode !== "published" ||
      !modelKey
    )
      return undefined;
    let active = true;
    const load = () =>
      recordsApi
        .query(language, token, applicationId, modelKey, {
          page,
          limit: pageSize,
          direction,
          filters,
          ...(query ? { search: query } : {}),
          ...(sort ? { sort } : {}),
        })
        .then((response) => {
          if (active) {
            setRecords(response.data.records ?? []);
            setPagination(response.data.pagination ?? emptyPagination);
            setStatus("ready");
            setError("");
          }
        })
        .catch((requestError) => {
          if (active) {
            setError(requestError.message);
            setStatus("error");
          }
        });
    load();
    const refresh = (event) => event.detail?.modelKey === modelKey && load();
    const liveRefresh = (event) =>
      matchesLiveRecordEvent(event, applicationId, modelKey) && load();
    window.addEventListener("smartweb:runtime-record-mutated", refresh);
    window.addEventListener("smartweb:domain-event", liveRefresh);
    return () => {
      active = false;
      window.removeEventListener("smartweb:runtime-record-mutated", refresh);
      window.removeEventListener("smartweb:domain-event", liveRefresh);
    };
  }, [
    applicationId,
    component.type,
    direction,
    filters,
    language,
    mode,
    modelKey,
    page,
    pageSize,
    query,
    sort,
    token,
  ]);

  useEffect(() => {
    if (component.type !== "STATISTIC" || mode !== "published" || !model?.key)
      return undefined;
    let active = true;
    const refresh = async (event) => {
      if (event?.detail && event.detail.modelKey !== model.key) return;
      try {
        const response = await recordsApi.aggregate(
          language,
          token,
          applicationId,
          model.key,
          { aggregation: "COUNT", filters: [] },
        );
        if (active) setCount(response.data.value ?? 0);
      } catch (requestError) {
        if (active) setError(requestError.message);
      }
    };
    const liveRefresh = (event) =>
      matchesLiveRecordEvent(event, applicationId, model.key) && refresh();
    refresh();
    window.addEventListener("smartweb:runtime-record-mutated", refresh);
    window.addEventListener("smartweb:domain-event", liveRefresh);
    return () => {
      active = false;
      window.removeEventListener("smartweb:runtime-record-mutated", refresh);
      window.removeEventListener("smartweb:domain-event", liveRefresh);
    };
  }, [applicationId, component.type, language, mode, model?.key, token]);

  useEffect(() => {
    if (component.type !== "DETAIL") return undefined;
    const choose = (event) =>
      event.detail?.modelKey === model?.key && setSelected(event.detail.record);
    window.addEventListener("smartweb:runtime-record-selected", choose);
    return () =>
      window.removeEventListener("smartweb:runtime-record-selected", choose);
  }, [component.type, model?.key]);

  useEffect(() => {
    if (
      component.type !== "DETAIL" ||
      mode !== "published" ||
      !selected?.id ||
      !modelKey
    )
      return undefined;
    let active = true;
    const refresh = async (event) => {
      if (
        !matchesLiveRecordEvent(event, applicationId, modelKey) ||
        event.detail.aggregateId !== selected.id
      )
        return;
      if (event.detail.type === "application.record.deleted.v1") {
        setSelected(null);
        return;
      }
      try {
        const response = await recordsApi.get(
          language,
          token,
          applicationId,
          modelKey,
          selected.id,
        );
        if (active) setSelected(response.data.record ?? null);
      } catch {
        if (active) setSelected(null);
      }
    };
    window.addEventListener("smartweb:domain-event", refresh);
    return () => {
      active = false;
      window.removeEventListener("smartweb:domain-event", refresh);
    };
  }, [
    applicationId,
    component.type,
    language,
    mode,
    modelKey,
    selected?.id,
    token,
  ]);

  function notifyMutation() {
    window.dispatchEvent(
      new CustomEvent("smartweb:runtime-record-mutated", {
        detail: { modelKey: model.key },
      }),
    );
  }
  function show(record) {
    setDialog({ type: "detail", record });
    window.dispatchEvent(
      new CustomEvent("smartweb:runtime-record-selected", {
        detail: { modelKey: model.key, record },
      }),
    );
  }
  function changeSort(field) {
    if (!field.sortable || mode !== "published") return;
    setPage(1);
    if (sort === field.key)
      setDirection((value) => (value === "ASC" ? "DESC" : "ASC"));
    else {
      setSort(field.key);
      setDirection("ASC");
    }
  }
  async function remove(record) {
    setStatus("saving");
    setError("");
    try {
      await recordsApi.remove(
        language,
        token,
        applicationId,
        model.key,
        record.id,
      );
      setDialog(null);
      if (records.length === 1 && page > 1) setPage((value) => value - 1);
      else notifyMutation();
      setStatus("ready");
    } catch (requestError) {
      setError(requestError.message);
      setStatus("error");
    }
  }

  if (!model)
    return (
      <section
        className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-bold text-amber-800"
        style={style}
      >
        Komponentin məlumat modeli tapılmadı.
      </section>
    );
  if (component.type === "STATISTIC")
    return (
      <section
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        style={style}
      >
        <p className="text-sm font-bold text-slate-500">
          {component.config?.label ?? model.pluralName}
        </p>
        <p className="mt-4 text-4xl font-black">
          {mode === "preview" ? "—" : (count ?? "…")}
        </p>
        <p className="mt-2 text-xs text-slate-400">
          {mode === "preview"
            ? "Önizləmə real məlumat göstərmir"
            : "Ümumi qeyd sayı"}
        </p>
        {error && <InlineError message={error} />}
      </section>
    );
  if (component.type === "FORM")
    return (
      <section
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        style={style}
      >
        <h3 className="text-lg font-black">
          {component.config?.title ?? `Yeni ${model.name}`}
        </h3>
        {mode === "preview" ? (
          <p className="mt-4 text-sm text-slate-500">
            Form önizləmə rejimində deaktivdir.
          </p>
        ) : may("Create") ? (
          <RecordForm
            canAssign={mayAssign("Create")}
            applicationId={applicationId}
            fields={fields}
            language={language}
            model={model}
            models={models}
            onSaved={notifyMutation}
            relations={relations}
            submitLabel={component.config?.submitLabel}
            token={token}
          />
        ) : (
          <p className="mt-4 text-sm text-slate-500">
            Yeni qeyd yaratmaq icazəniz yoxdur.
          </p>
        )}
      </section>
    );
  if (component.type === "DETAIL")
    return (
      <section
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        style={style}
      >
        <h3 className="text-lg font-black">
          {component.config?.title ?? model.name}
        </h3>
        {selected ? (
          <RecordDetails
            applicationId={applicationId}
            fields={fields}
            language={language}
            record={selected}
            token={token}
          />
        ) : (
          <p className="mt-5 text-sm text-slate-400">
            Detalları görmək üçün cədvəldən qeyd seçin.
          </p>
        )}
      </section>
    );

  return (
    <>
      <section
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
        style={style}
      >
        <header className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-black">
              {component.config?.title ?? model.pluralName}
            </h3>
            <p className="text-xs text-slate-400">
              {mode === "preview"
                ? "Önizləmə strukturu"
                : `${pagination.total} qeyd`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {mode === "published" && component.config?.showSearch !== false && (
              <label className="relative min-w-52 flex-1">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  className="h-10 w-full rounded-xl border border-slate-200 pl-9 pr-3 text-sm outline-none focus:border-[var(--runtime-primary)]"
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Axtar..."
                  value={search}
                />
              </label>
            )}
            {mode === "published" && filterableFields(model).length > 0 && (
              <Button
                variant="secondary"
                onClick={() => setDialog({ type: "filters" })}
              >
                <Funnel className="size-4" /> Filter
                {filters.length > 0 ? ` (${filters.length})` : ""}
              </Button>
            )}
            {filters.length > 0 && (
              <Icon
                label="Filterləri təmizlə"
                onClick={() => {
                  setPage(1);
                  setFilters([]);
                }}
              >
                <X className="size-4" />
              </Icon>
            )}
            {may("Create") && (
              <Button onClick={() => setDialog({ type: "create" })}>
                <Plus className="size-4" /> Yeni qeyd
              </Button>
            )}
          </div>
        </header>
        {error && <InlineError message={error} />}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                {fields.map((field) => (
                  <th className="px-5 py-3" key={field.id}>
                    {field.sortable && mode === "published" ? (
                      <button
                        className="inline-flex items-center gap-2 hover:text-slate-900"
                        onClick={() => changeSort(field)}
                        type="button"
                      >
                        {field.label}
                        {sort !== field.key ? (
                          <ArrowUpDown className="size-3.5" />
                        ) : direction === "ASC" ? (
                          <ArrowUp className="size-3.5 text-[var(--runtime-primary)]" />
                        ) : (
                          <ArrowDown className="size-3.5 text-[var(--runtime-primary)]" />
                        )}
                      </button>
                    ) : (
                      field.label
                    )}
                  </th>
                ))}
                {mode === "published" && (
                  <th className="px-5 py-3 text-right">Əməliyyat</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((record) => (
                <tr className="hover:bg-slate-50/70" key={record.id}>
                  {fields.map((field) => (
                    <td className="max-w-64 px-5 py-3" key={field.id}>
                      <RuntimeValue
                        applicationId={applicationId}
                        field={field}
                        language={language}
                        token={token}
                        value={record[field.key]}
                      />
                    </td>
                  ))}
                  {mode === "published" && (
                    <td className="px-5 py-3">
                      <div className="flex justify-end">
                        <Icon label="Bax" onClick={() => show(record)}>
                          <Eye className="size-4" />
                        </Icon>
                        {may("Update") && (
                          <Icon
                            label="Redaktə et"
                            onClick={() => setDialog({ type: "edit", record })}
                          >
                            <Pencil className="size-4" />
                          </Icon>
                        )}
                        {may("Delete") && (
                          <Icon
                            danger
                            label="Sil"
                            onClick={() =>
                              setDialog({ type: "delete", record })
                            }
                          >
                            <Trash2 className="size-4" />
                          </Icon>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {!records.length && (
                <tr>
                  <td
                    className="px-5 py-12 text-center text-slate-400"
                    colSpan={fields.length + 1}
                  >
                    {status === "loading"
                      ? "Yüklənir..."
                      : mode === "preview"
                        ? "Önizləmə real məlumat göstərmir."
                        : (component.config?.emptyMessage ??
                          "Bu cədvəldə hələ qeyd yoxdur.")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {mode === "published" && pagination.pages > 1 && (
          <footer className="flex items-center justify-between border-t border-slate-200 px-5 py-3">
            <p className="text-xs font-bold text-slate-400">
              Səhifə {pagination.page} / {pagination.pages}
            </p>
            <div className="flex gap-2">
              <Icon
                disabled={page <= 1}
                label="Əvvəlki"
                onClick={() => setPage((value) => Math.max(1, value - 1))}
              >
                <ChevronLeft className="size-4" />
              </Icon>
              <Icon
                disabled={page >= pagination.pages}
                label="Növbəti"
                onClick={() => setPage((value) => value + 1)}
              >
                <ChevronRight className="size-4" />
              </Icon>
            </div>
          </footer>
        )}
      </section>
      {dialog?.type === "create" && (
        <Modal
          description={`${model.name} cədvəlinə yeni məlumat daxil edin.`}
          onClose={() => setDialog(null)}
          title="Yeni qeyd"
        >
          <RecordForm
            canAssign={mayAssign("Create")}
            applicationId={applicationId}
            fields={visibleFields(model)}
            language={language}
            model={model}
            models={models}
            onCancel={() => setDialog(null)}
            onSaved={() => {
              setDialog(null);
              notifyMutation();
            }}
            relations={relations}
            token={token}
          />
        </Modal>
      )}
      {dialog?.type === "edit" && (
        <Modal
          description="Dəyişikliklər versiya yoxlaması ilə saxlanacaq."
          onClose={() => setDialog(null)}
          title="Qeydi redaktə et"
        >
          <RecordForm
            canAssign={mayAssign("Update")}
            applicationId={applicationId}
            fields={visibleFields(model)}
            language={language}
            model={model}
            models={models}
            onCancel={() => setDialog(null)}
            onSaved={() => {
              setDialog(null);
              notifyMutation();
            }}
            record={dialog.record}
            relations={relations}
            token={token}
          />
        </Modal>
      )}
      {dialog?.type === "detail" && (
        <Modal onClose={() => setDialog(null)} title={model.name}>
          <div className="p-6">
            <RecordDetails
              applicationId={applicationId}
              fields={visibleFields(model)}
              language={language}
              record={dialog.record}
              token={token}
            />
          </div>
        </Modal>
      )}
      {dialog?.type === "filters" && (
        <Modal
          description="Filterlər backend-də indekslənmiş sahələrə tətbiq olunur."
          onClose={() => setDialog(null)}
          title="Məlumatları filterlə"
        >
          <FilterBuilder
            fields={filterableFields(model)}
            initial={filters}
            onApply={(value) => {
              setPage(1);
              setFilters(value);
              setDialog(null);
            }}
            onCancel={() => setDialog(null)}
          />
        </Modal>
      )}
      {dialog?.type === "delete" && (
        <Modal
          description="Bu əməliyyat əlaqəli məlumatlara təsir edə bilər."
          onClose={() => setDialog(null)}
          title="Qeydi silmək istəyirsiniz?"
        >
          <div className="flex justify-end gap-3 p-6">
            <Button variant="secondary" onClick={() => setDialog(null)}>
              Ləğv et
            </Button>
            <Button
              disabled={status === "saving"}
              variant="danger"
              onClick={() => remove(dialog.record)}
            >
              {status === "saving" ? "Silinir..." : "Bəli, sil"}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}

function RecordForm({
  applicationId,
  canAssign = false,
  fields,
  language,
  model,
  models,
  onCancel,
  onSaved,
  record,
  relations,
  submitLabel,
  token,
}) {
  const [form, setForm] = useState(() => initialForm(fields, record));
  const [principals, setPrincipals] = useState([]);
  const [ownerId, setOwnerId] = useState(record?.ownerId ?? "");
  const [assignedTo, setAssignedTo] = useState(record?.assignedTo ?? "");
  const [relationValues, setRelationValues] = useState({});
  const [relationOptions, setRelationOptions] = useState({});
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!canAssign) return undefined;
    let active = true;
    recordsApi
      .principals(
        language,
        token,
        applicationId,
        model.key,
        record ? "Update" : "Create",
      )
      .then((response) => {
        if (active) setPrincipals(response.data.principals ?? []);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [
    applicationId,
    canAssign,
    language,
    model.key,
    record,
    token,
  ]);
  useEffect(() => {
    let active = true;
    Promise.all(
      relations
        .filter(
          (relation) =>
            relation.sourceModelId === model.id ||
            relation.targetModelId === model.id,
        )
        .map(async (relation) => {
          const source = relation.sourceModelId === model.id;
          const relatedModel = models.find(
            (item) =>
              item.id ===
              (source ? relation.targetModelId : relation.sourceModelId),
          );
          const key = source ? relation.sourceKey : relation.targetKey;
          if (!relatedModel) return null;
          const [options, current] = await Promise.all([
            recordsApi.query(language, token, applicationId, relatedModel.key, {
              page: 1,
              limit: 100,
              direction: "DESC",
              filters: [],
            }),
            record
              ? recordsApi.related(
                  language,
                  token,
                  applicationId,
                  model.key,
                  record.id,
                  key,
                )
              : null,
          ]);
          return {
            key,
            source,
            relation,
            relatedModel,
            options: options.data.records ?? [],
            current: current?.data.records?.map((item) => item.id) ?? [],
          };
        }),
    )
      .then((items) => {
        if (!active) return;
        const valid = items.filter(Boolean);
        setRelationOptions(
          Object.fromEntries(valid.map((item) => [item.key, item])),
        );
        setRelationValues(
          Object.fromEntries(valid.map((item) => [item.key, item.current])),
        );
      })
      .catch((requestError) => active && setError(requestError.message));
    return () => {
      active = false;
    };
  }, [
    applicationId,
    language,
    model.id,
    model.key,
    models,
    record,
    relations,
    token,
  ]);
  async function submit(event) {
    event.preventDefault();
    setStatus("saving");
    setError("");
    try {
      const data = Object.fromEntries(
        fields.flatMap((field) =>
          !field.required && ["", undefined].includes(form[field.key])
            ? []
            : [[field.key, form[field.key]]],
        ),
      );
      const relationPayload = Object.entries(relationValues).map(
        ([key, recordIds]) => ({ key, recordIds }),
      );
      if (record)
        await recordsApi.update(
          language,
          token,
          applicationId,
          model.key,
          record.id,
          {
            data,
            relations: relationPayload,
            version: record.version,
            ...(ownerId ? { ownerId } : {}),
            ...(assignedTo ? { assignedTo } : {}),
          },
        );
      else
        await recordsApi.create(language, token, applicationId, model.key, {
          data,
          relations: relationPayload,
          ...(ownerId ? { ownerId } : {}),
          ...(assignedTo ? { assignedTo } : {}),
        });
      setStatus("saved");
      onSaved?.();
      if (!record) setForm(initialForm(fields));
    } catch (requestError) {
      setError(
        requestError.code === "RECORD_VERSION_CONFLICT"
          ? "Qeyd başqa pəncərədə dəyişdirilib. Siyahını yeniləyib təkrar yoxlayın."
          : requestError.message,
      );
      setStatus("error");
    }
  }
  return (
    <form className="p-6" onSubmit={submit}>
      <div className="grid gap-4 sm:grid-cols-2">
        {canAssign && (
          <>
            <PrincipalInput
              label="Qeydin sahibi"
              onChange={setOwnerId}
              principals={principals}
              value={ownerId}
            />
            <PrincipalInput
              label="Təyin olunan istifadəçi"
              onChange={setAssignedTo}
              principals={principals}
              value={assignedTo}
            />
          </>
        )}
        {fields.map((field) => (
          <RuntimeInput
            applicationId={applicationId}
            field={field}
            key={field.id}
            language={language}
            modelKey={model.key}
            onChange={(value) =>
              setForm((current) => ({ ...current, [field.key]: value }))
            }
            token={token}
            value={form[field.key]}
          />
        ))}
        {Object.entries(relationOptions).map(([key, item]) => (
          <RelationInput
            item={item}
            key={key}
            onChange={(value) =>
              setRelationValues((current) => ({ ...current, [key]: value }))
            }
            value={relationValues[key] ?? []}
          />
        ))}
      </div>
      {error && <InlineError message={error} />}
      <div className="mt-6 flex justify-end gap-3">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            Ləğv et
          </Button>
        )}
        <Button disabled={status === "saving"} type="submit">
          {status === "saving"
            ? "Saxlanılır..."
            : (submitLabel ?? "Yadda saxla")}
        </Button>
      </div>
    </form>
  );
}

function PrincipalInput({ label, onChange, principals, value }) {
  return (
    <label className="grid gap-2 text-sm font-bold text-slate-700">
      <span>{label}</span>
      <select
        className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-medium outline-none focus:border-[var(--runtime-primary)]"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        <option value="">Cari istifadəçi</option>
        {principals.map((principal) => (
          <option key={principal.id} value={principal.id}>
            {principal.displayName} · {principal.email}
          </option>
        ))}
      </select>
    </label>
  );
}

function RuntimeInput({
  applicationId,
  field,
  language,
  modelKey,
  value,
  onChange,
  token,
}) {
  if (["IMAGE", "FILE", "MULTIPLE_FILES"].includes(field.type))
    return (
      <RuntimeFileInput
        applicationId={applicationId}
        field={field}
        language={language}
        modelKey={modelKey}
        onChange={onChange}
        token={token}
        value={value}
      />
    );
  if (field.type === "BOOLEAN")
    return (
      <label className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-bold text-slate-700">
        <input
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
          type="checkbox"
        />
        {field.label}
      </label>
    );
  if (["LONG_TEXT", "RICH_TEXT"].includes(field.type))
    return (
      <label className="text-sm font-bold text-slate-700 sm:col-span-2">
        {field.label}
        <textarea
          className="mt-2 min-h-28 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal"
          required={field.required}
          value={value ?? ""}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    );
  if (["SELECT", "MULTI_SELECT"].includes(field.type)) {
    const options =
      field.presentation?.options ?? field.validation?.options ?? [];
    const multiple = field.type === "MULTI_SELECT";
    return (
      <label className="text-sm font-bold text-slate-700">
        {field.label}
        <select
          className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal"
          multiple={multiple}
          required={field.required}
          value={multiple ? (Array.isArray(value) ? value : []) : (value ?? "")}
          onChange={(event) =>
            onChange(
              multiple
                ? [...event.target.selectedOptions].map(
                    (option) => option.value,
                  )
                : event.target.value,
            )
          }
        >
          {!multiple && <option value="">Seçin</option>}
          {options.map((option) => {
            const key = typeof option === "object" ? option.value : option;
            return (
              <option key={String(key)} value={key}>
                {typeof option === "object" ? option.label : option}
              </option>
            );
          })}
        </select>
      </label>
    );
  }
  const numeric = ["INTEGER", "DECIMAL", "CURRENCY", "PERCENT"].includes(
    field.type,
  );
  const type = numeric
    ? "number"
    : field.type === "DATE"
      ? "date"
      : field.type === "DATETIME"
        ? "datetime-local"
        : field.type === "TIME"
          ? "time"
          : field.type === "EMAIL"
            ? "email"
            : field.type === "URL"
              ? "url"
              : field.type === "PHONE"
                ? "tel"
                : "text";
  return (
    <label className="text-sm font-bold text-slate-700">
      {field.label}
      <input
        className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal"
        max={numeric ? field.validation?.max : undefined}
        maxLength={!numeric ? field.validation?.maxLength : undefined}
        min={numeric ? field.validation?.min : undefined}
        minLength={!numeric ? field.validation?.minLength : undefined}
        pattern={field.validation?.pattern}
        placeholder={field.presentation?.placeholder}
        required={field.required}
        step={numeric && field.type !== "INTEGER" ? "any" : undefined}
        type={type}
        value={value ?? ""}
        onChange={(event) =>
          onChange(
            numeric && event.target.value !== ""
              ? Number(event.target.value)
              : event.target.value,
          )
        }
      />
    </label>
  );
}

function RuntimeFileInput({
  applicationId,
  field,
  language,
  modelKey,
  onChange,
  token,
  value,
}) {
  const multiple = field.type === "MULTIPLE_FILES";
  const ids = multiple
    ? Array.isArray(value)
      ? value
      : []
    : value
      ? [value]
      : [];
  const assetIdsKey = ids.join("|");
  const [assets, setAssets] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const requestedIds = assetIdsKey ? assetIdsKey.split("|") : [];
    if (!requestedIds.length)
      return () => {
        active = false;
      };
    Promise.all(
      requestedIds.map((id) =>
        filesApi.get(language, token, applicationId, id),
      ),
    )
      .then((responses) => {
        if (active) setAssets(responses.map((response) => response.data.asset));
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [applicationId, assetIdsKey, language, token]);

  async function upload(event) {
    const selectedFiles = [...event.target.files];
    if (!selectedFiles.length) return;
    setBusy(true);
    setError("");
    try {
      const uploaded = [];
      for (const file of selectedFiles) {
        const response = await filesApi.upload(
          language,
          token,
          applicationId,
          file,
          { modelKey, fieldKey: field.key },
        );
        uploaded.push(response.data.asset);
      }
      const next = multiple ? [...assets, ...uploaded] : uploaded.slice(-1);
      setAssets(next);
      onChange(multiple ? next.map((asset) => asset.id) : (next[0]?.id ?? ""));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  }

  function removeAsset(assetId) {
    const next = assets.filter((asset) => asset.id !== assetId);
    setAssets(next);
    onChange(multiple ? next.map((asset) => asset.id) : "");
  }

  return (
    <fieldset className="rounded-xl border border-slate-200 p-4 sm:col-span-2">
      <legend className="px-1 text-sm font-bold text-slate-700">
        {field.label}
      </legend>
      <div className="space-y-2">
        {assets.map((asset) => (
          <div
            className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
            key={asset.id}
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-700">
                {asset.originalName}
              </p>
              <p className="text-xs text-slate-400">
                {asset.mimeType} · {formatBytes(asset.sizeBytes)}
              </p>
            </div>
            <button
              className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50"
              onClick={() => removeAsset(asset.id)}
              type="button"
            >
              Çıxart
            </button>
          </div>
        ))}
      </div>
      <label className="mt-3 flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-slate-300 px-4 py-3 text-sm font-bold text-slate-500 hover:border-[var(--runtime-primary)] hover:text-[var(--runtime-primary)]">
        <input
          accept={field.type === "IMAGE" ? "image/*" : undefined}
          className="sr-only"
          disabled={busy}
          multiple={multiple}
          onChange={upload}
          type="file"
        />
        {busy ? "Yüklənir..." : multiple ? "Faylları seç" : "Fayl seç"}
      </label>
      {error && <p className="mt-2 text-xs font-bold text-rose-600">{error}</p>}
    </fieldset>
  );
}

function RelationInput({ item, value, onChange }) {
  const multiple =
    item.relation.type === "MANY_TO_MANY" ||
    (item.relation.type === "ONE_TO_MANY" && item.source);
  return (
    <label className="text-sm font-bold text-slate-700">
      {item.relation.name}
      <select
        className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 font-normal"
        multiple={multiple}
        required={item.relation.required && !item.source}
        value={multiple ? value : (value[0] ?? "")}
        onChange={(event) =>
          onChange(
            multiple
              ? [...event.target.selectedOptions].map((option) => option.value)
              : event.target.value
                ? [event.target.value]
                : [],
          )
        }
      >
        {!multiple && <option value="">Seçilməyib</option>}
        {item.options.map((record) => (
          <option key={record.id} value={record.id}>
            {recordLabel(record, item.relatedModel)}
          </option>
        ))}
      </select>
    </label>
  );
}

function FilterBuilder({ fields, initial, onApply, onCancel }) {
  const [rows, setRows] = useState(() =>
    initial.map((item) => ({ ...item, id: crypto.randomUUID() })),
  );
  function add() {
    const field = fields[0];
    if (field)
      setRows((items) => [
        ...items,
        {
          id: crypto.randomUUID(),
          field: field.key,
          operator: operatorsFor(field)[0],
          value: "",
        },
      ]);
  }
  function update(id, patch) {
    setRows((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }
  function apply() {
    onApply(
      rows
        .map((row) => {
          const item = Object.fromEntries(
            Object.entries(row).filter(([key]) => key !== "id"),
          );
          return normalizeFilter(
            item,
            fields.find((field) => field.key === item.field),
          );
        })
        .filter((item) => item.operator === "IS_NULL" || item.value !== ""),
    );
  }
  return (
    <div className="p-6">
      <div className="space-y-3">
        {rows.map((row) => {
          const field =
            fields.find((item) => item.key === row.field) ?? fields[0];
          const operators = operatorsFor(field);
          return (
            <div
              className="grid gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-[1fr_1fr_1.2fr_auto]"
              key={row.id}
            >
              <select
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                onChange={(event) => {
                  const nextField = fields.find(
                    (item) => item.key === event.target.value,
                  );
                  update(row.id, {
                    field: event.target.value,
                    operator: operatorsFor(nextField)[0],
                    value: "",
                  });
                }}
                value={row.field}
              >
                {fields.map((item) => (
                  <option key={item.id} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
              <select
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                onChange={(event) =>
                  update(row.id, { operator: event.target.value })
                }
                value={row.operator}
              >
                {operators.map((operator) => (
                  <option key={operator} value={operator}>
                    {operatorLabel(operator)}
                  </option>
                ))}
              </select>
              {row.operator === "IS_NULL" ? (
                <div className="grid place-items-center rounded-lg bg-slate-50 text-xs font-bold text-slate-400">
                  Dəyər tələb olunmur
                </div>
              ) : (
                <FilterValue
                  field={field}
                  onChange={(value) => update(row.id, { value })}
                  value={row.value}
                />
              )}
              <Icon
                danger
                label="Filteri sil"
                onClick={() =>
                  setRows((items) => items.filter((item) => item.id !== row.id))
                }
              >
                <Trash2 className="size-4" />
              </Icon>
            </div>
          );
        })}
        {!rows.length && (
          <p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">
            Aktiv filter yoxdur.
          </p>
        )}
      </div>
      <button
        className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[var(--runtime-primary)]"
        onClick={add}
        type="button"
      >
        <Plus className="size-4" /> Filter əlavə et
      </button>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel}>
          Ləğv et
        </Button>
        <Button onClick={apply}>Tətbiq et</Button>
      </div>
    </div>
  );
}

function FilterValue({ field, onChange, value }) {
  if (field.type === "BOOLEAN")
    return (
      <select
        className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
        onChange={(event) => onChange(event.target.value)}
        value={String(value)}
      >
        <option value="">Seçin</option>
        <option value="true">Bəli</option>
        <option value="false">Xeyr</option>
      </select>
    );
  const numeric = ["INTEGER", "DECIMAL", "CURRENCY", "PERCENT"].includes(
    field.type,
  );
  const type = numeric
    ? "number"
    : field.type === "DATE"
      ? "date"
      : field.type === "DATETIME"
        ? "datetime-local"
        : "text";
  return (
    <input
      className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
      onChange={(event) => onChange(event.target.value)}
      placeholder="Dəyər"
      type={type}
      value={value ?? ""}
    />
  );
}

function RuntimeValue({ applicationId, field, language, token, value }) {
  if (["IMAGE", "FILE", "MULTIPLE_FILES"].includes(field.type))
    return (
      <AssetValue
        applicationId={applicationId}
        image={field.type === "IMAGE"}
        language={language}
        token={token}
        value={value}
      />
    );
  return (
    <span className="block max-w-64 truncate">
      {renderValue(value, field.type)}
    </span>
  );
}

function AssetValue({ applicationId, image, language, token, value }) {
  const ids = Array.isArray(value) ? value : value ? [value] : [];
  const idsKey = ids.join("|");
  const [assets, setAssets] = useState([]);
  useEffect(() => {
    let active = true;
    const requested = idsKey ? idsKey.split("|") : [];
    if (!requested.length)
      return () => {
        active = false;
      };
    Promise.all(
      requested.map(async (id) => {
        const [asset, access] = await Promise.all([
          filesApi.get(language, token, applicationId, id),
          filesApi.accessUrl(language, token, applicationId, id, {
            ttlSeconds: 300,
          }),
        ]);
        return { ...asset.data.asset, url: absoluteAssetUrl(access.data.url) };
      }),
    )
      .then((items) => {
        if (active) setAssets(items);
      })
      .catch(() => {
        if (active) setAssets([]);
      });
    return () => {
      active = false;
    };
  }, [applicationId, idsKey, language, token]);
  if (!ids.length) return <span className="text-slate-400">—</span>;
  if (!assets.length)
    return <span className="text-xs text-slate-400">Fayl hazırlanır...</span>;
  return (
    <div className="flex max-w-64 flex-wrap gap-2">
      {assets.map((asset) =>
        image ? (
          <a
            href={asset.url}
            key={asset.id}
            rel="noreferrer"
            target="_blank"
            title={asset.originalName}
          >
            <img
              alt={asset.originalName}
              className="size-12 rounded-lg border border-slate-200 object-cover"
              src={asset.url}
            />
          </a>
        ) : (
          <a
            className="inline-flex max-w-52 items-center gap-2 rounded-lg bg-slate-100 px-2.5 py-2 text-xs font-bold text-slate-600 hover:text-[var(--runtime-primary)]"
            href={asset.url}
            key={asset.id}
            rel="noreferrer"
            target="_blank"
          >
            <Download className="size-3.5 shrink-0" />
            <span className="truncate">{asset.originalName}</span>
          </a>
        ),
      )}
    </div>
  );
}

function RecordDetails({ applicationId, fields, language, record, token }) {
  return (
    <div className="mt-2 divide-y divide-slate-100">
      {fields.map((field) => (
        <div
          className="flex items-start justify-between gap-5 py-3 text-sm"
          key={field.id}
        >
          <span className="font-bold text-slate-500">{field.label}</span>
          <div className="max-w-[65%] break-words text-right">
            <RuntimeValue
              applicationId={applicationId}
              field={field}
              language={language}
              token={token}
              value={record[field.key]}
            />
          </div>
        </div>
      ))}
      <div className="flex justify-between py-3 text-xs text-slate-400">
        <span>Son dəyişiklik</span>
        <span>
          {record.updatedAt
            ? new Date(record.updatedAt).toLocaleString("az-AZ")
            : "—"}
        </span>
      </div>
    </div>
  );
}
function Icon({ danger = false, label, ...props }) {
  return (
    <button
      aria-label={label}
      className={`grid size-9 place-items-center rounded-lg transition disabled:opacity-40 ${danger ? "text-rose-600 hover:bg-rose-50" : "text-slate-500 hover:bg-slate-100"}`}
      title={label}
      type="button"
      {...props}
    />
  );
}
function InlineError({ message }) {
  return (
    <p className="m-4 rounded-xl bg-rose-50 p-3 text-sm font-bold text-rose-700">
      {message}
    </p>
  );
}
function initialForm(fields, record) {
  return Object.fromEntries(
    fields.map((field) => [
      field.key,
      record?.[field.key] ??
        field.defaultValue ??
        (field.type === "BOOLEAN"
          ? false
          : field.type === "MULTI_SELECT"
            ? []
            : ""),
    ]),
  );
}
function visibleFields(model, keys) {
  const fields = (model?.fields ?? []).filter(
    (field) => !field.isSystem && field.type !== "RELATION",
  );
  return Array.isArray(keys) && keys.length
    ? fields.filter((field) => keys.includes(field.key))
    : fields;
}
function renderValue(value, type) {
  if (value === null || value === undefined || value === "") return "—";
  if (type === "BOOLEAN") return value ? "Bəli" : "Xeyr";
  if (Array.isArray(value)) return value.join(", ");
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}
function recordLabel(record, model) {
  const field = (model.fields ?? []).find(
    (item) => !item.isSystem && ["TEXT", "EMAIL", "PHONE"].includes(item.type),
  );
  return field && record[field.key] ? String(record[field.key]) : record.id;
}
function formatBytes(value) {
  const bytes = Number(value ?? 0);
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}
function filterableFields(model) {
  return visibleFields(model).filter(
    (field) =>
      (field.indexed || field.searchable || field.sortable || field.unique) &&
      !["IMAGE", "FILE", "MULTIPLE_FILES", "RELATION"].includes(field.type),
  );
}
function operatorsFor(field) {
  if (!field) return ["EQ"];
  if (
    ["INTEGER", "DECIMAL", "CURRENCY", "PERCENT", "DATE", "DATETIME"].includes(
      field.type,
    )
  )
    return ["EQ", "NE", "GT", "GTE", "LT", "LTE", "IS_NULL"];
  if (field.type === "BOOLEAN") return ["EQ", "NE", "IS_NULL"];
  return ["EQ", "NE", "CONTAINS", "STARTS_WITH", "ENDS_WITH", "IS_NULL"];
}
function operatorLabel(operator) {
  return (
    {
      EQ: "Bərabərdir",
      NE: "Bərabər deyil",
      CONTAINS: "Tərkibindədir",
      STARTS_WITH: "Bununla başlayır",
      ENDS_WITH: "Bununla bitir",
      GT: "Böyükdür",
      GTE: "Böyük və ya bərabərdir",
      LT: "Kiçikdir",
      LTE: "Kiçik və ya bərabərdir",
      IS_NULL: "Boşdur",
    }[operator] ?? operator
  );
}
function normalizeFilter(item, field) {
  if (item.operator === "IS_NULL")
    return { field: item.field, operator: item.operator };
  if (field?.type === "BOOLEAN")
    return { ...item, value: item.value === true || item.value === "true" };
  if (["INTEGER", "DECIMAL", "CURRENCY", "PERCENT"].includes(field?.type))
    return { ...item, value: Number(item.value) };
  return item;
}
function absoluteAssetUrl(path) {
  if (/^https?:\/\//i.test(path)) return path;
  if (/^https?:\/\//i.test(env.apiUrl))
    return `${new URL(env.apiUrl).origin}${path}`;
  return path;
}
function matchesLiveRecordEvent(event, applicationId, modelKey) {
  const live = event.detail;
  return Boolean(
    live?.type?.startsWith("application.record.") &&
    live.scope?.applicationId === applicationId &&
    (!live.scope?.modelKey || live.scope.modelKey === modelKey),
  );
}
