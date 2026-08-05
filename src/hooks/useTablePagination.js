import { useMemo, useState } from "react";

export function useTablePagination(items = [], initialPageSize = 10) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeState] = useState(initialPageSize);
  const pages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, pages);
  const rows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, pageSize, safePage]);

  function setPageSize(value) {
    setPageSizeState(Number(value));
    setPage(1);
  }

  return {
    rows,
    page: safePage,
    pageSize,
    pages,
    total: items.length,
    setPage,
    setPageSize,
  };
}
