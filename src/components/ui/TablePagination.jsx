import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";

const pageSizes = [10, 20, 50, 100];

export function TablePagination({
  page,
  pageSize,
  pages,
  total,
  setPage,
  setPageSize,
}) {
  const { t } = useTranslation();
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 bg-white px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-3 text-slate-500">
        <span>
          {total === 0
            ? t("common.pagination.empty")
            : t("common.pagination.range", { first, last, total })}
        </span>
        <label className="flex items-center gap-2">
          <span>{t("common.pagination.rows")}:</span>
          <select
            aria-label={t("common.pagination.rowsAria")}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-semibold text-slate-700 outline-none focus:border-indigo-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            onChange={(event) => setPageSize(event.target.value)}
            value={pageSize}
          >
            {pageSizes.map((size) => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-2">
        <button
          aria-label={t("common.pagination.previous")}
          className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:text-slate-300"
          disabled={page <= 1}
          onClick={() => setPage(Math.max(1, page - 1))}
          type="button"
        >
          <ChevronLeft className="size-4" />
        </button>
        <span className="min-w-24 text-center font-semibold text-slate-700 dark:text-slate-200">
          {t("common.pagination.pageOf", { page, pages })}
        </span>
        <button
          aria-label={t("common.pagination.next")}
          className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-35 dark:border-slate-700 dark:text-slate-300"
          disabled={page >= pages}
          onClick={() => setPage(Math.min(pages, page + 1))}
          type="button"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>
    </div>
  );
}

export function CursorTablePagination({
  page,
  pageSize,
  rowCount,
  hasMore,
  onPageChange,
  onPageSizeChange,
}) {
  const { t } = useTranslation();
  const first = rowCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = rowCount === 0 ? 0 : first + rowCount - 1;
  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 bg-white px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-3 text-slate-500">
        <span>
          {rowCount === 0
            ? t("common.pagination.empty")
            : t("common.pagination.cursorRange", { first, last })}
        </span>
        <label className="flex items-center gap-2">
          <span>{t("common.pagination.rows")}:</span>
          <select
            aria-label={t("common.pagination.rowsAria")}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            value={pageSize}
          >
            {pageSizes.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
      </div>
      <div className="flex items-center gap-2">
        <button aria-label={t("common.pagination.previous")} className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-35 dark:border-slate-700" disabled={page <= 1} onClick={() => onPageChange(page - 1)} type="button"><ChevronLeft className="size-4" /></button>
        <span className="min-w-20 text-center font-semibold text-slate-700 dark:text-slate-200">{t("common.pagination.page", { page })}</span>
        <button aria-label={t("common.pagination.next")} className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 disabled:opacity-35 dark:border-slate-700" disabled={!hasMore} onClick={() => onPageChange(page + 1)} type="button"><ChevronRight className="size-4" /></button>
      </div>
    </div>
  );
}
