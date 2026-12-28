"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { EmptyState, ErrorState, LoadingRows } from "./states";

export type Column<T> = {
  key: string;
  header: string;
  /** Value used for sorting; omit to make the column unsortable. */
  sortValue?: (row: T) => string | number | null | undefined;
  render: (row: T) => React.ReactNode;
  align?: "left" | "right";
  /** Use for identifiers (IDs, hashes) only. */
  mono?: boolean;
  width?: string;
};

// Hidden columns per table, remembered in this browser only (a view preference, never data). Guarded: storage can be unavailable.
const COLS_EVENT = "uaegtm:table-columns";
const colsKey = (k: string) => `uaegtm.table.${k}.hidden`;
function readHidden(k: string): string {
  try {
    return localStorage.getItem(colsKey(k)) ?? "";
  } catch {
    return "";
  }
}
function writeHidden(k: string, keys: string[]) {
  try {
    localStorage.setItem(colsKey(k), keys.join("|"));
  } catch {}
  window.dispatchEvent(new Event(COLS_EVENT));
}
function subscribeHidden(cb: () => void) {
  window.addEventListener(COLS_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(COLS_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

type State = { kind: "ready" } | { kind: "loading" } | { kind: "error"; title: string; body?: string; onRetry?: () => void };

export function DataTable<T>({
  columns: allColumns,
  rows,
  rowKey,
  state = { kind: "ready" },
  empty,
  caption,
  selection,
  columnsKey,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  state?: State;
  empty: { title: string; body?: string; action?: React.ReactNode };
  /** Accessible description of the table. */
  caption: string;
  /**
   * Optional row selection for the rows shown (one page). The header box selects or clears all of them.
   * `label` names a row for its checkbox ("Select Huda Lindqvist").
   */
  selection?: { selected: ReadonlySet<string>; onChange: (next: Set<string>) => void; label: (row: T) => string };
  /** Turns on the "Columns" chooser; the key names this table's remembered choice. The first column always shows. */
  columnsKey?: string;
}) {
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);
  const [chooserOpen, setChooserOpen] = useState(false);
  const hiddenRaw = useSyncExternalStore(subscribeHidden, () => (columnsKey ? readHidden(columnsKey) : ""), () => "");
  const hidden = useMemo(() => new Set(hiddenRaw.split("|").filter(Boolean)), [hiddenRaw]);
  const columns = useMemo(() => (columnsKey ? allColumns.filter((c, i) => i === 0 || !hidden.has(c.key)) : allColumns), [allColumns, columnsKey, hidden]);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const get = col.sortValue;
    return [...rows].sort((a, b) => {
      const x = get(a) ?? "";
      const y = get(b) ?? "";
      const cmp = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y));
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [rows, columns, sort]);

  const keys = rows.map(rowKey);
  const chosen = selection ? keys.filter((k) => selection.selected.has(k)).length : 0;
  const all = rows.length > 0 && chosen === rows.length;
  const some = chosen > 0 && !all;
  const headerBox = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (headerBox.current) headerBox.current.indeterminate = some;
  }, [some]);
  const span = columns.length + (selection ? 1 : 0);

  if (state.kind === "loading") return <LoadingRows cols={span} />;
  if (state.kind === "error") return <ErrorState title={state.title} body={state.body} onRetry={state.onRetry} />;

  const chooser = columnsKey ? (
    <details className="relative mb-2 flex justify-end" onToggle={(e) => setChooserOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="ml-auto inline-flex cursor-pointer list-none items-center gap-1.5 rounded border border-line-strong bg-white px-2.5 py-1 text-xs font-medium text-ink hover:border-ink">
        Columns{columns.length < allColumns.length ? ` (${columns.length} of ${allColumns.length})` : ""}
      </summary>
      {chooserOpen && <fieldset className="absolute right-0 top-8 z-30 w-56 rounded border border-line bg-white p-2 shadow-[var(--shadow-overlay)]">
        <legend className="sr-only">Columns to show</legend>
        {allColumns.map((c, i) => (
          <label key={c.key} className={`flex items-center gap-2 rounded px-2 py-1 text-sm ${i === 0 ? "text-muted" : "hover:bg-surface"}`}>
            <input
              type="checkbox"
              className="size-4 accent-brand-green"
              checked={i === 0 || !hidden.has(c.key)}
              disabled={i === 0}
              onChange={(e) => {
                const next = new Set(hidden);
                if (e.target.checked) next.delete(c.key);
                else next.add(c.key);
                writeHidden(columnsKey, [...next]);
              }}
            />
            {c.header || c.key}
          </label>
        ))}
        {hidden.size > 0 && (
          <button type="button" onClick={() => writeHidden(columnsKey, [])} className="mt-1 w-full rounded px-2 py-1 text-left text-xs font-medium text-brand-green hover:bg-surface">
            Show all columns
          </button>
        )}
      </fieldset>}
    </details>
  ) : null;

  return (
    <>
    {chooser}
    {/* Focusable scroll region so keyboard users can scroll wide tables on small screens (WCAG 2.1.1). */}
    <div className="ui-table-wrap overflow-x-auto focus-visible:outline-2 focus-visible:outline-brand-green" role="region" aria-label={caption} tabIndex={0}>
      <table className="ui-table w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-10 bg-white">
          <tr className="border-b border-line-strong">
            {selection && (
              <th scope="col" className="w-10 px-3 py-2 text-start">
                <input
                  ref={headerBox}
                  type="checkbox"
                  aria-label={all ? "Clear selection on this page" : "Select all on this page"}
                  checked={all}
                  disabled={rows.length === 0}
                  onChange={() => selection.onChange(all ? new Set() : new Set(keys))}
                  className="size-4 accent-brand-green"
                />
              </th>
            )}
            {columns.map((c) => {
              const active = sort?.key === c.key;
              const ariaSort = active ? (sort!.dir === "asc" ? "ascending" : "descending") : "none";
              return (
                <th
                  key={c.key}
                  scope="col"
                  aria-sort={c.sortValue ? ariaSort : undefined}
                  style={c.width ? { width: c.width } : undefined}
                  className={`whitespace-nowrap px-3 py-2 text-xs font-medium text-muted ${c.align === "right" ? "text-end" : "text-start"}`}
                >
                  {c.sortValue ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 hover:text-ink"
                      onClick={() =>
                        setSort(active && sort!.dir === "asc" ? { key: c.key, dir: "desc" } : { key: c.key, dir: "asc" })
                      }
                    >
                      {c.header}
                      <span aria-hidden className={active ? "text-ink" : "text-line-strong"}>
                        {active && sort!.dir === "desc" ? "▾" : "▴"}
                      </span>
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 ? (
            <tr>
              <td colSpan={span}>
                <EmptyState {...empty} />
              </td>
            </tr>
          ) : (
            sorted.map((row) => (
              <tr key={rowKey(row)} className={`border-b border-line last:border-0 ${selection?.selected.has(rowKey(row)) ? "bg-brand-green-tint/40" : "hover:bg-surface/60"}`}>
                {selection && (
                  <td className="px-3 py-2 align-top">
                    <input
                      type="checkbox"
                      aria-label={selection.label(row)}
                      checked={selection.selected.has(rowKey(row))}
                      onChange={(e) => {
                        const next = new Set(selection.selected);
                        if (e.target.checked) next.add(rowKey(row));
                        else next.delete(rowKey(row));
                        selection.onChange(next);
                      }}
                      className="size-4 accent-brand-green"
                    />
                  </td>
                )}
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`px-3 py-2 align-top ${c.align === "right" ? "text-end" : ""} ${c.mono ? "font-mono text-xs" : ""}`}
                  >
                    {c.render(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
    </>
  );
}
