import { faSort, faSortDown, faSortUp } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import Pagination from "./Pagination";

const compare = (a, b) => {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
};

/**
 * Generic table: search, sorting by several columns (click = sort, Shift+click = add a column),
 * pagination. Never mutates `rows`.
 *
 * columns: [{ key, header, render?(row), sortValue?(row), sortable?, numeric?, searchable? }]
 */
export default function DataTable({ columns, rows, rowKey = "id", pageSize = 20, initialSort = [], searchLabel, caption }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);

  const valueOf = (col, row) => (col.sortValue ? col.sortValue(row) : row[col.key]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    const searchable = columns.filter((c) => c.searchable);
    const filtered = term
      ? rows.filter((row) =>
          searchable.some((c) =>
            String(valueOf(c, row) ?? "")
              .toLowerCase()
              .includes(term)
          )
        )
      : rows;
    if (sort.length === 0) return filtered;
    return [...filtered].sort((a, b) => {
      for (const { key, dir } of sort) {
        const col = columns.find((c) => c.key === key);
        const result = compare(valueOf(col, a), valueOf(col, b));
        if (result !== 0) return dir === "asc" ? result : -result;
      }
      return 0;
    });
  }, [rows, columns, search, sort]);

  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const current = Math.min(page, pages);
  const pageRows = visible.slice((current - 1) * pageSize, current * pageSize);

  const toggleSort = (key, additive) => {
    setSort((prev) => {
      const existing = prev.find((s) => s.key === key);
      const nextDir = existing?.dir === "asc" ? "desc" : "asc";
      if (!additive) return [{ key, dir: existing ? nextDir : "asc" }];
      if (!existing) return [...prev, { key, dir: "asc" }];
      return prev.map((s) => (s.key === key ? { key, dir: nextDir } : s));
    });
  };

  const ariaSort = (key) => {
    const s = sort.find((x) => x.key === key);
    return s ? (s.dir === "asc" ? "ascending" : "descending") : "none";
  };

  return (
    <div className="stack">
      {columns.some((c) => c.searchable) ? (
        <input
          type="search"
          className="input"
          placeholder={t("common.search")}
          aria-label={searchLabel || t("common.search")}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      ) : null}
      <div className="table-wrap">
        <table className="table">
          {caption ? <caption className="visually-hidden">{caption}</caption> : null}
          <thead>
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={col.numeric ? "num" : undefined}
                  aria-sort={col.sortable ? ariaSort(col.key) : undefined}
                >
                  {col.sortable ? (
                    <button type="button" className="sort-button" onClick={(e) => toggleSort(col.key, e.shiftKey)}>
                      {col.header}
                      <FontAwesomeIcon
                        icon={ariaSort(col.key) === "ascending" ? faSortUp : ariaSort(col.key) === "descending" ? faSortDown : faSort}
                        aria-hidden="true"
                      />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="muted">
                  {t("common.noRows")}
                </td>
              </tr>
            ) : null}
            {pageRows.map((row) => (
              <tr key={row[rowKey]}>
                {columns.map((col) => (
                  <td key={col.key} className={col.numeric ? "num" : undefined}>
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={current} pageSize={pageSize} total={visible.length} onChange={setPage} />
    </div>
  );
}
