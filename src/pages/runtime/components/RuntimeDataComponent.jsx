import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Funnel,
  Inbox,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { filesApi, recordsApi } from "@/services/api";
import { env } from "@/configs";
import { getComponentGridProps } from "@/utils/componentGrid";

const emptyPagination = { page: 1, total: 0, pages: 0 };
const emptyConfiguredFilters = Object.freeze([]);

export function RuntimeDataComponent({
  access,
  accessMode,
  applicationId,
  basePath = "",
  component,
  mode,
  model,
  models = [],
  pages = [],
  relations = [],
}) {
  const language = useSelector((state) => state.ui.language);
  const token = useSelector((state) => state.auth.tokens?.accessToken);
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const copy = runtimeCopy(language);
  const configuredSort = component.binding?.sort;
  const configuredFilters = Array.isArray(component.binding?.filters)
    ? component.binding.filters
    : emptyConfiguredFilters;
  const formMode = component.binding?.mode ?? "CREATE";
  const recordParam = component.binding?.recordParam ?? "id";
  const requestedRecordId = searchParams.get(recordParam);
  const routedRecord = location.state?.smartwebRecord;
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState(emptyPagination);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState(configuredSort?.field ?? "");
  const [direction, setDirection] = useState(
    configuredSort?.direction ?? "DESC",
  );
  const [filters, setFilters] = useState(emptyConfiguredFilters);
  const [status, setStatus] = useState(() =>
    mode !== "preview" &&
    component.type === "TABLE" &&
    model?.key
      ? "loading"
      : "idle",
  );
  const [error, setError] = useState("");
  const [dialog, setDialog] = useState(null);
  const [selected, setSelected] = useState(() =>
    routedRecord?.record &&
    (!routedRecord.modelId || routedRecord.modelId === model?.id) &&
    (!routedRecord.modelKey || routedRecord.modelKey === model?.key) &&
    (component.type === "DETAIL" ||
      (component.type === "FORM" && formMode === "UPDATE"))
      ? routedRecord.record
      : null,
  );
  const [count, setCount] = useState(null);
  const gridProps = getComponentGridProps(component.grid);
  const pageSize = Math.min(100, component.config?.pageSize ?? 25);
  const modelKey = model?.key;
  const modelRelationKeys = relationKeysForModel(relations, model?.id);
  const fields = visibleFields(
    model,
    component.binding?.columns ?? component.binding?.fields,
  ).filter(({ key }) => !modelRelationKeys.has(key));
  const componentTitle = runtimeComponentTitle(component, model, copy);
  const emptyMessage = runtimeEmptyMessage(component.config?.emptyMessage, copy);
  const may = (action) =>
    mode !== "preview" &&
    (access?.isOwner ||
      accessMode !== "RBAC" ||
      access?.permissionCodes?.includes(`${modelKey}.${action}`));

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPage(1);
      setQuery(search.trim());
    }, 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (
      component.type !== "TABLE" ||
      mode === "preview" ||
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
          filters: [...configuredFilters, ...filters],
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
    configuredFilters,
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
    if (component.type !== "STATISTIC" || mode === "preview" || !model?.key)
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
          {
            aggregation: component.binding?.aggregation ?? "COUNT",
            ...(component.binding?.field
              ? { field: component.binding.field }
              : {}),
            filters: configuredFilters,
          },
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
  }, [
    applicationId,
    component.binding?.aggregation,
    component.binding?.field,
    component.type,
    configuredFilters,
    language,
    mode,
    model?.key,
    token,
  ]);

  useEffect(() => {
    if (
      component.type !== "DETAIL" &&
      !(component.type === "FORM" && formMode === "UPDATE")
    )
      return undefined;
    const choose = (event) =>
      event.detail?.modelKey === model?.key && setSelected(event.detail.record);
    window.addEventListener("smartweb:runtime-record-selected", choose);
    return () =>
      window.removeEventListener("smartweb:runtime-record-selected", choose);
  }, [component.type, formMode, model?.key]);

  useEffect(() => {
    if (
      mode === "preview" ||
      !requestedRecordId ||
      !modelKey ||
      (component.type !== "DETAIL" &&
        !(component.type === "FORM" && formMode === "UPDATE"))
    )
      return undefined;
    let active = true;
    recordsApi
      .get(
        language,
        token,
        applicationId,
        modelKey,
        requestedRecordId,
      )
      .then((response) => {
        if (active) {
          setSelected(response.data.record ?? null);
          setError("");
        }
      })
      .catch((requestError) => {
        if (active) {
          setSelected(null);
          setError(requestError.message);
        }
      });
    return () => {
      active = false;
    };
  }, [
    applicationId,
    component.type,
    formMode,
    language,
    mode,
    modelKey,
    requestedRecordId,
    token,
  ]);

  useEffect(() => {
    if (
      (component.type !== "DETAIL" &&
        !(component.type === "FORM" && formMode === "UPDATE")) ||
      mode === "preview" ||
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
    formMode,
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
    if (!field.sortable || mode === "preview") return;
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
        record.version,
      );
      setDialog(null);
      if (selected?.id === record.id) setSelected(null);
      if (records.length === 1 && page > 1) setPage((value) => value - 1);
      else notifyMutation();
      setStatus("ready");
    } catch (requestError) {
      setError(recordRequestError(requestError, copy));
      setStatus("error");
    }
  }
  function canExecuteAction(action) {
    if (action.type === "DELETE_RECORD") return may("Delete");
    if (action.type === "OPEN_FORM") return may("Update");
    return true;
  }
  function executeAction(action, record) {
    if (!action || !canExecuteAction(action)) return;
    if (action.type === "DELETE_RECORD") {
      if (record) setDialog({ type: "delete", record });
      return;
    }
    const target = pages.find((pageItem) => pageItem.id === action.targetPageId);
    if (!target?.panelSlug || !target.slug) {
      setError(
        "Hədəf səhifə bu istifadəçi üçün əlçatan deyil və ya artıq silinib.",
      );
      return;
    }
    const carriesRecord = ["OPEN_DETAIL", "OPEN_FORM"].includes(action.type);
    const recordQuery =
      carriesRecord && record?.id
        ? `?id=${encodeURIComponent(record.id)}`
        : "";
    if (carriesRecord && record)
      window.dispatchEvent(
        new CustomEvent("smartweb:runtime-record-selected", {
          detail: { modelKey: model.key, record },
        }),
      );
    navigate(
      `${basePath}/${target.panelSlug}/${target.slug}${recordQuery}`,
      {
        state:
          carriesRecord && record
            ? {
                smartwebRecord: {
                  modelId: model.id,
                  modelKey: model.key,
                  record,
                },
              }
            : null,
      },
    );
  }

  if (!model)
    return (
      <section
        {...gridProps}
        className={`${gridProps.className} rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-bold text-amber-800`}
      >
        Komponentin məlumat modeli tapılmadı.
      </section>
    );
  if (component.type === "STATISTIC")
    return (
      <section
        {...gridProps}
        className={`${gridProps.className} rounded-2xl border border-slate-200 bg-white p-5 shadow-sm`}
      >
        <p className="text-sm font-bold text-slate-500">
          {component.config?.label ?? model.pluralName}
        </p>
        <p className="mt-4 text-4xl font-black">
          {mode === "preview"
            ? "—"
            : count == null
              ? "…"
              : formatAggregateValue(
                  count,
                  component.config?.format,
                  language,
                  component.config?.emptyValue,
                )}
        </p>
        <p className="mt-2 text-xs text-slate-400">
          {mode === "preview"
            ? "Önizləmə real məlumat göstərmir"
            : statisticCaption(
                component.binding?.aggregation,
                component.binding?.field,
                model,
              )}
        </p>
        {component.config?.action && (
          <Button
            className="mt-4"
            variant="secondary"
            onClick={() => executeAction(component.config.action)}
          >
            {runtimeActionLabel(component.config.action)}
            <ChevronRight className="size-4" />
          </Button>
        )}
        {error && <InlineError message={error} />}
      </section>
    );
  if (component.type === "FORM")
    return (
      <section
        {...gridProps}
        className={`${gridProps.className} rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6`}
      >
        <h3 className="text-lg font-black">
          {componentTitle}
        </h3>
        {mode === "preview" ? (
          <p className="mt-4 text-sm text-slate-500">
            Form önizləmə rejimində deaktivdir.
          </p>
        ) : formMode === "UPDATE" && !selected ? (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-800">
            Yenilənəcək qeydi cədvəldə <b>Bax</b> düyməsi ilə seçin və ya URL-ə{" "}
            <code>?{recordParam}=qeyd-id</code> parametrini əlavə edin.
          </div>
        ) : may(formMode === "UPDATE" ? "Update" : "Create") ? (
          <RecordForm
            applicationId={applicationId}
            compact
            fields={fields}
            key={formMode === "UPDATE" ? selected?.id : "create"}
            language={language}
            model={model}
            models={models}
            onSaved={(savedRecord) => {
              notifyMutation();
              if (component.config?.successAction)
                executeAction(component.config.successAction, savedRecord);
            }}
            record={formMode === "UPDATE" ? selected : undefined}
            relations={relations}
            submitLabel={runtimeSubmitLabel(
              component.config?.submitLabel,
              copy,
            )}
            token={token}
          />
        ) : (
          <p className="mt-4 text-sm text-slate-500">
            {formMode === "UPDATE"
              ? "Qeydi yeniləmək icazəniz yoxdur."
              : "Yeni qeyd yaratmaq icazəniz yoxdur."}
          </p>
        )}
        {error && <InlineError message={error} />}
      </section>
    );
  if (component.type === "DETAIL")
    return (
      <>
        <section
          {...gridProps}
          className={`${gridProps.className} rounded-2xl border border-slate-200 bg-white p-6 shadow-sm`}
        >
          <h3 className="text-lg font-black">
            {component.config?.title ?? model.name}
          </h3>
          {selected ? (
            <>
              <RecordDetails
                applicationId={applicationId}
                fields={fields}
                language={language}
                record={selected}
                token={token}
              />
              {Array.isArray(component.config?.actions) &&
                component.config.actions.length > 0 && (
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                    {component.config.actions
                      .filter(canExecuteAction)
                      .map((action, index) => (
                        <RuntimeActionButton
                          action={action}
                          key={`${action.type}-${action.targetPageId ?? index}`}
                          onClick={() => executeAction(action, selected)}
                        />
                      ))}
                  </div>
                )}
            </>
          ) : (
            <p className="mt-5 text-sm text-slate-400">
              Detalları görmək üçün cədvəldən qeyd seçin.
            </p>
          )}
          {error && <InlineError message={error} />}
        </section>
        {dialog?.type === "delete" && (
          <DeleteRecordDialog
            busy={status === "saving"}
            onCancel={() => setDialog(null)}
            onConfirm={() => remove(dialog.record)}
          />
        )}
      </>
    );

  return (
    <>
      <section
        {...gridProps}
        className={`${gridProps.className} overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm`}
      >
        <header className="flex flex-col gap-4 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-black">
              {componentTitle}
            </h3>
            <p className="text-xs text-slate-400">
              {mode === "preview"
                ? "Önizləmə strukturu"
                : `${pagination.total} qeyd`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {mode !== "preview" && component.config?.showSearch !== false && (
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
            {mode !== "preview" && filterableFields(model).length > 0 && (
              <Button
                variant="secondary"
                onClick={() => setDialog({ type: "filters" })}
              >
                <Funnel className="size-4" /> {copy.filter}
                {filters.length > 0 ? ` (${filters.length})` : ""}
              </Button>
            )}
            {configuredFilters.length > 0 && (
              <span
                className="inline-flex min-h-10 items-center rounded-xl bg-indigo-50 px-3 text-xs font-black text-indigo-700"
                title="Studio tərəfindən təyin edilən sabit filterlər"
              >
                {configuredFilters.length} sabit filter
              </span>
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
                {!fields.length && (
                  <th className="px-5 py-3">{copy.record}</th>
                )}
                {fields.map((field) => (
                  <th className="px-5 py-3" key={field.id}>
                    {field.sortable && mode !== "preview" ? (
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
                {mode !== "preview" && (
                  <th className="px-5 py-3 text-right">Əməliyyat</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {records.map((record) => (
                <tr className="hover:bg-slate-50/70" key={record.id}>
                  {!fields.length && (
                    <td className="px-5 py-3">
                      <RecordIdentity
                        applicationId={applicationId}
                        language={language}
                        model={model}
                        models={models}
                        record={record}
                        relations={relations}
                        token={token}
                      />
                    </td>
                  )}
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
                  {mode !== "preview" && (
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap justify-end gap-1">
                        {Array.isArray(component.config?.rowActions) &&
                        component.config.rowActions.length > 0 ? (
                          component.config.rowActions
                            .filter(canExecuteAction)
                            .map((action, index) => (
                              <RuntimeActionButton
                                action={action}
                                compact
                                key={`${action.type}-${action.targetPageId ?? index}`}
                                onClick={() => executeAction(action, record)}
                              />
                            ))
                        ) : (
                          <>
                            <Icon label="Bax" onClick={() => show(record)}>
                              <Eye className="size-4" />
                            </Icon>
                            {may("Update") && (
                              <Icon
                                label="Redaktə et"
                                onClick={() =>
                                  setDialog({ type: "edit", record })
                                }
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
                          </>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {!records.length && (
                <tr>
                  <td
                    className="px-5 py-12 text-center text-slate-500"
                    colSpan={Math.max(1, fields.length) + 1}
                  >
                    <span className="mx-auto grid size-11 place-items-center rounded-2xl bg-slate-100 text-slate-400">
                      <Inbox className="size-5" />
                    </span>
                    <span className="mt-3 block font-bold text-slate-700">
                      {status === "loading"
                        ? copy.loading
                        : mode === "preview"
                          ? copy.previewNoData
                          : emptyMessage}
                    </span>
                    {status !== "loading" &&
                      mode !== "preview" &&
                      may("Create") && (
                        <button
                          className="mt-3 text-sm font-black text-[var(--runtime-primary)] hover:underline"
                          onClick={() => setDialog({ type: "create" })}
                          type="button"
                        >
                          {copy.createFirst}
                        </button>
                      )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {pagination.pages >= 1 && (
          <footer className="flex items-center justify-between border-t border-slate-200 px-5 py-3">
            <p className="text-xs font-bold text-slate-400">
              {pagination.total} qeyd · Səhifə {pagination.page} / {pagination.pages}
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
          size="wide"
          title={copy.newRecord(model.name)}
        >
          <RecordForm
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
            submitLabel={copy.save}
            token={token}
          />
        </Modal>
      )}
      {dialog?.type === "edit" && (
        <Modal
          description="Dəyişikliklər versiya yoxlaması ilə saxlanacaq."
          onClose={() => setDialog(null)}
          size="wide"
          title="Qeydi redaktə et"
        >
          <RecordForm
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
        <DeleteRecordDialog
          busy={status === "saving"}
          onCancel={() => setDialog(null)}
          onConfirm={() => remove(dialog.record)}
        />
      )}
    </>
  );
}

function RecordForm({
  applicationId,
  compact = false,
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
  const copy = runtimeCopy(language);
  const relationKeys = useMemo(
    () => relationKeysForModel(relations, model.id),
    [model.id, relations],
  );
  const scalarFields = useMemo(
    () => fields.filter((field) => !relationKeys.has(field.key)),
    [fields, relationKeys],
  );
  const editableRelations = useMemo(
    () =>
      relations.filter(
        (relation) =>
          relation.targetModelId === model.id ||
          (relation.type === "MANY_TO_MANY" &&
            relation.sourceModelId === model.id),
      ),
    [model.id, relations],
  );
  const [form, setForm] = useState(() => initialForm(scalarFields, record));
  const [relationValues, setRelationValues] = useState({});
  const [relationOptions, setRelationOptions] = useState({});
  const [relationFailures, setRelationFailures] = useState(new Set());
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.allSettled(
      editableRelations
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
      .then((results) => {
        if (!active) return;
        const valid = results.flatMap((result) =>
          result.status === "fulfilled" && result.value ? [result.value] : [],
        );
        const failed = results.filter(
          (result) => result.status === "rejected" || !result.value,
        );
        setRelationFailures(
          new Set(
            results.flatMap((result, index) =>
              result.status === "rejected" || !result.value
                ? [relationKey(editableRelations[index], model.id)]
                : [],
            ),
          ),
        );
        setRelationOptions(
          Object.fromEntries(valid.map((item) => [item.key, item])),
        );
        setRelationValues(
          Object.fromEntries(valid.map((item) => [item.key, item.current])),
        );
        if (failed.length)
          setError(
            "Bəzi əlaqə seçimləri yüklənmədi. Səhifəni yeniləyib təkrar yoxlayın.",
          );
      })
      .catch((requestError) => active && setError(requestError.message));
    return () => {
      active = false;
    };
  }, [
    applicationId,
    editableRelations,
    language,
    model.id,
    model.key,
    models,
    record,
    token,
  ]);
  async function submit(event) {
    event.preventDefault();
    setStatus("saving");
      setError("");
    try {
      const data = Object.fromEntries(
        scalarFields.flatMap((field) =>
          !field.required && ["", undefined].includes(form[field.key])
            ? []
            : [[field.key, form[field.key]]],
        ),
      );
      const relationPayload = Object.entries(relationValues).map(
        ([key, recordIds]) => ({ key, recordIds }),
      );
      let response;
      if (record)
        response = await recordsApi.update(
          language,
          token,
          applicationId,
          model.key,
          record.id,
          {
            data,
            relations: relationPayload,
            version: record.version,
          },
        );
      else
        response = await recordsApi.create(language, token, applicationId, model.key, {
          data,
          relations: relationPayload,
        });
      setStatus("saved");
      onSaved?.(response?.data?.record ?? record ?? null);
      if (!record) {
        setForm(initialForm(scalarFields));
        setRelationValues(
          Object.fromEntries(
            Object.keys(relationOptions).map((key) => [key, []]),
          ),
        );
      }
    } catch (requestError) {
      setError(recordRequestError(requestError, copy));
      setStatus("error");
    }
  }
  return (
    <form className={compact ? "mt-5" : "p-6"} onSubmit={submit}>
      <div
        className={`grid min-w-0 gap-4 ${compact ? "grid-cols-1" : "grid-cols-1 md:grid-cols-2"}`}
      >
        {scalarFields.map((field) => (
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
        {editableRelations.map((relation) => {
          const key = relationKey(relation, model.id);
          const item = relationOptions[key];
          const relatedModel = relatedModelFor(relation, model.id, models);
          return item ? (
            <RelationInput
              currentModel={model}
              item={item}
              key={key}
              onChange={(value) =>
                setRelationValues((current) => ({ ...current, [key]: value }))
              }
              value={relationValues[key] ?? []}
            />
          ) : (
            <RelationInputState
              failed={relationFailures.has(key)}
              key={key}
              loading={!relationFailures.has(key)}
              relatedModel={relatedModel}
            />
          );
        })}
      </div>
      {error && <InlineError message={error} />}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel}>
            {copy.cancel}
          </Button>
        )}
        <Button disabled={status === "saving"} type="submit">
          {status === "saving"
            ? copy.saving
            : (runtimeSubmitLabel(submitLabel, copy) ?? copy.save)}
        </Button>
      </div>
    </form>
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
      <label className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 p-3 text-sm font-bold text-slate-700">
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
      <label className="min-w-0 text-sm font-bold text-slate-700 md:col-span-2">
        {field.label}
        <textarea
          className="mt-2 min-h-28 w-full min-w-0 max-w-full rounded-xl border border-slate-200 px-4 py-3 font-normal"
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
      <label className="min-w-0 text-sm font-bold text-slate-700">
        {field.label}
        <select
          className="mt-2 w-full min-w-0 max-w-full rounded-xl border border-slate-200 px-4 py-3 font-normal"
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
    <label className="min-w-0 text-sm font-bold text-slate-700">
      {field.label}
      <input
        className="mt-2 w-full min-w-0 max-w-full rounded-xl border border-slate-200 px-4 py-3 font-normal"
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
    <fieldset className="min-w-0 rounded-xl border border-slate-200 p-4 md:col-span-2">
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

function RelationInput({ currentModel, item, value, onChange }) {
  const multiple =
    item.relation.type === "MANY_TO_MANY" ||
    (item.relation.type === "ONE_TO_MANY" && item.source);
  const hasOptions = item.options.length > 0;
  return (
    <label className="min-w-0 text-sm font-bold text-slate-700">
      <span>
        {multiple
          ? `Əlaqəli ${item.relatedModel.pluralName ?? item.relatedModel.name}`
          : item.relatedModel.name}
        {item.relation.required && !item.source ? " *" : ""}
      </span>
      <span className="mt-1 block text-xs font-medium leading-5 text-slate-400">
        {hasOptions
          ? multiple
            ? "Bu qeydlə əlaqələndirmək istədiyiniz məlumatları seçin."
            : `Bu ${currentModel.name} qeydinin aid olduğu ${item.relatedModel.name} qeydini seçin.`
          : `Seçmək üçün ${item.relatedModel.name} qeydi yoxdur.`}
      </span>
      <select
        className="mt-2 w-full min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-4 py-3 font-normal outline-none focus:border-[var(--runtime-primary)] disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
        disabled={!hasOptions}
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
        {!multiple && (
          <option value="">
            {hasOptions
              ? `${item.relatedModel.name} seçin`
              : "Uyğun qeyd yoxdur"}
          </option>
        )}
        {item.options.map((record) => (
          <option key={record.id} value={record.id}>
            {recordLabel(record, item.relatedModel)}
          </option>
        ))}
      </select>
    </label>
  );
}

function RelationInputState({ failed, loading, relatedModel }) {
  const name = relatedModel?.name ?? "Əlaqəli məlumat";
  return (
    <div className="min-w-0 text-sm font-bold text-slate-700">
      <span>{name}</span>
      <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-normal text-slate-400">
        {failed
          ? `${name} siyahısı yüklənmədi. Yenidən cəhd edin.`
          : loading
            ? `${name} qeydləri yüklənir...`
            : `${name} modeli tapılmadı.`}
      </div>
    </div>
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
      {!fields.length && <RecordIdentity record={record} />}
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

function RecordIdentity({
  applicationId,
  language,
  model,
  models = [],
  record,
  relations = [],
  token,
}) {
  const relatedDefinitions = useMemo(
    () =>
      relations
        .filter(
          (relation) =>
            relation.sourceModelId === model?.id ||
            relation.targetModelId === model?.id,
        )
        .slice(0, 3),
    [model?.id, relations],
  );
  const [relatedLabels, setRelatedLabels] = useState([]);
  const createdAt = record.createdAt
    ? new Date(record.createdAt).toLocaleString("az-AZ", {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : null;

  useEffect(() => {
    if (
      !applicationId ||
      !language ||
      !model?.key ||
      !record?.id ||
      !relatedDefinitions.length
    )
      return undefined;

    let active = true;
    Promise.allSettled(
      relatedDefinitions.map(async (relation) => {
        const key = relationKey(relation, model.id);
        const relatedModel = relatedModelFor(relation, model.id, models);
        if (!relatedModel) return null;
        const response = await recordsApi.related(
          language,
          token,
          applicationId,
          model.key,
          record.id,
          key,
        );
        const relatedRecords = response.data.records ?? [];
        if (!relatedRecords.length) return null;
        return {
          key,
          modelName: relatedModel.name,
          labels: relatedRecords
            .slice(0, 2)
            .map((item) => recordLabel(item, relatedModel)),
          remaining: Math.max(0, relatedRecords.length - 2),
        };
      }),
    ).then((results) => {
      if (!active) return;
      setRelatedLabels(
        results.flatMap((result) =>
          result.status === "fulfilled" && result.value ? [result.value] : [],
        ),
      );
    });

    return () => {
      active = false;
    };
  }, [
    applicationId,
    language,
    model?.id,
    model?.key,
    models,
    record?.id,
    relatedDefinitions,
    token,
  ]);

  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-bold text-slate-800">
        {relatedLabels[0]?.labels[0] ??
          (model?.name ? `${model.name} qeydi` : "Qeyd")}
      </p>
      {relatedLabels.length > 0 && (
        <div className="mt-1 flex max-w-80 flex-wrap gap-1">
          {relatedLabels.map((item) => (
            <span
              className="max-w-64 truncate rounded-md bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700"
              key={item.key}
              title={`${item.modelName}: ${item.labels.join(", ")}`}
            >
              {item.modelName}: {item.labels.join(", ")}
              {item.remaining ? ` +${item.remaining}` : ""}
            </span>
          ))}
        </div>
      )}
      <p className="mt-0.5 truncate text-xs text-slate-400">
        #{shortRecordId(record.id)}
        {createdAt ? ` · ${createdAt}` : ""}
      </p>
    </div>
  );
}

function RuntimeActionButton({ action, compact = false, onClick }) {
  const ActionIcon =
    {
      DELETE_RECORD: Trash2,
      NAVIGATE: ChevronRight,
      OPEN_DETAIL: Eye,
      OPEN_FORM: Pencil,
    }[action.type] ?? ChevronRight;
  return (
    <Button
      className={compact ? "min-h-8 px-2.5 text-xs" : ""}
      variant={action.type === "DELETE_RECORD" ? "danger" : "secondary"}
      onClick={onClick}
    >
      <ActionIcon className="size-3.5" />
      {runtimeActionLabel(action)}
    </Button>
  );
}

function DeleteRecordDialog({ busy, onCancel, onConfirm }) {
  return (
    <Modal
      description="Bu əməliyyat əlaqəli məlumatlara təsir edə bilər."
      onClose={onCancel}
      title="Qeydi silmək istəyirsiniz?"
    >
      <div className="flex justify-end gap-3 p-6">
        <Button variant="secondary" onClick={onCancel}>
          Ləğv et
        </Button>
        <Button disabled={busy} variant="danger" onClick={onConfirm}>
          {busy ? "Silinir..." : "Bəli, sil"}
        </Button>
      </div>
    </Modal>
  );
}

function runtimeActionLabel(action) {
  const configured =
    typeof action?.label === "string" ? action.label.trim() : "";
  if (configured) return configured;
  return (
    {
      DELETE_RECORD: "Sil",
      NAVIGATE: "Keç",
      OPEN_DETAIL: "Bax",
      OPEN_FORM: "Redaktə et",
    }[action?.type] ?? "Aç"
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

const runtimeCopies = {
  az: {
    cancel: "Ləğv et",
    createFirst: "İlk qeydi yarat",
    empty: "Bu cədvəldə hələ qeyd yoxdur.",
    filter: "Filtr",
    loading: "Məlumatlar yüklənir...",
    membershipRequired:
      "Bu tətbiqdə məlumat yaratmaq üçün sizə aktiv üzvlük verilməlidir.",
    ownerRequired:
      "Tətbiqin aktiv sahibi tapılmadı. Əvvəl tətbiq sahibini təyin edin.",
    previewNoData: "Önizləmədə real məlumat göstərilmir.",
    record: "Qeyd",
    save: "Yadda saxla",
    saving: "Saxlanılır...",
    versionConflict:
      "Qeyd başqa pəncərədə dəyişdirilib. Siyahını yeniləyib təkrar yoxlayın.",
    newRecord: (name) => `Yeni ${name} qeydi`,
  },
  en: {
    cancel: "Cancel",
    createFirst: "Create the first record",
    empty: "There are no records in this table yet.",
    filter: "Filter",
    loading: "Loading records...",
    membershipRequired:
      "You need an active application membership to create records.",
    ownerRequired:
      "No active application owner was found. Assign an owner first.",
    previewNoData: "Live records are hidden in preview.",
    record: "Record",
    save: "Save",
    saving: "Saving...",
    versionConflict:
      "This record changed in another window. Refresh the list and try again.",
    newRecord: (name) => `New ${name} record`,
  },
  ru: {
    cancel: "Отмена",
    createFirst: "Создать первую запись",
    empty: "В этой таблице пока нет записей.",
    filter: "Фильтр",
    loading: "Записи загружаются...",
    membershipRequired:
      "Для создания записи требуется активное участие в приложении.",
    ownerRequired:
      "Активный владелец приложения не найден. Сначала назначьте владельца.",
    previewNoData: "В предпросмотре реальные данные скрыты.",
    record: "Запись",
    save: "Сохранить",
    saving: "Сохраняется...",
    versionConflict:
      "Запись была изменена в другом окне. Обновите список и повторите попытку.",
    newRecord: (name) => `Новая запись «${name}»`,
  },
};

function runtimeCopy(language) {
  return runtimeCopies[String(language ?? "az").toLowerCase()] ?? runtimeCopies.az;
}

function runtimeComponentTitle(component, model, copy) {
  const configured = component.config?.title?.trim();
  if (component.type === "FORM") {
    const legacyTitles = new Set([
      `Create ${model.name}`,
      `New ${model.name}`,
      `Create ${model.name} record`,
    ]);
    if (!configured || legacyTitles.has(configured)) return copy.newRecord(model.name);
  }
  return configured || model.pluralName;
}

function runtimeSubmitLabel(label, copy) {
  const configured = label?.trim();
  if (!configured || ["Create", "Save", "Submit"].includes(configured))
    return copy.save;
  return configured;
}

function runtimeEmptyMessage(message, copy) {
  const configured = message?.trim();
  if (!configured || ["No records yet.", "No records yet"].includes(configured))
    return copy.empty;
  return configured;
}

function recordRequestError(error, copy) {
  if (error.code === "RECORD_VERSION_CONFLICT") return copy.versionConflict;
  if (error.code === "APPLICATION_MEMBERSHIP_REQUIRED")
    return copy.membershipRequired;
  if (error.code === "APPLICATION_ACTIVE_OWNER_REQUIRED")
    return copy.ownerRequired;
  return error.message;
}

function shortRecordId(value) {
  return String(value ?? "—").split("-")[0].toUpperCase();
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
function relationKeysForModel(relations, modelId) {
  const keys = new Set();
  for (const relation of relations) {
    if (relation.sourceModelId === modelId) keys.add(relation.sourceKey);
    if (relation.targetModelId === modelId) keys.add(relation.targetKey);
  }
  return keys;
}

function relationKey(relation, modelId) {
  return relation.sourceModelId === modelId
    ? relation.sourceKey
    : relation.targetKey;
}

function relatedModelFor(relation, modelId, models) {
  const relatedModelId =
    relation.sourceModelId === modelId
      ? relation.targetModelId
      : relation.sourceModelId;
  return models.find(({ id }) => id === relatedModelId);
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

function formatAggregateValue(value, format, language, emptyValue = "—") {
  const safeEmptyValue =
    emptyValue === null || emptyValue === undefined || emptyValue === ""
      ? "—"
      : String(emptyValue);
  if (value === null || value === undefined || value === "")
    return safeEmptyValue;
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return String(value);

  const locale =
    {
      az: "az-AZ",
      en: "en-US",
      ru: "ru-RU",
    }[String(language ?? "az").toLowerCase()] ?? "az-AZ";
  const normalizedFormat = String(format ?? "")
    .trim()
    .toUpperCase();
  const currencyCodes = new Set(["AZN", "USD", "EUR", "GBP", "TRY"]);

  if (currencyCodes.has(normalizedFormat)) {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: normalizedFormat,
      maximumFractionDigits: 2,
    }).format(numericValue);
  }
  if (["PERCENT", "FAİZ", "%"].includes(normalizedFormat)) {
    return new Intl.NumberFormat(locale, {
      maximumFractionDigits: 2,
    }).format(numericValue) + "%";
  }

  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
  }).format(numericValue);
  if (!normalizedFormat || ["NUMBER", "ƏDƏD"].includes(normalizedFormat))
    return formatted;
  return `${formatted} ${String(format ?? "").trim()}`;
}

function statisticCaption(aggregation = "COUNT", fieldKey, model) {
  const operation =
    {
      COUNT: "Ümumi qeyd sayı",
      SUM: "Cəm",
      AVG: "Orta qiymət",
      MIN: "Minimum",
      MAX: "Maksimum",
    }[aggregation] ?? aggregation;
  const field = (model?.fields ?? []).find(({ key }) => key === fieldKey);
  return field ? `${operation} · ${field.label ?? field.name ?? field.key}` : operation;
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
