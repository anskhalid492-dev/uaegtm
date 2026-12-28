"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

type State = { kind: "ready" } | { kind: "loading" } | { kind: "error"; title: string; body?: string; onRetry?: () => void };

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  state = { kind: "ready" },
  empty,
  caption,
  selection,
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
}) {
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);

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

  return (
    // Focusable scroll region so keyboard users can scroll wide tables on small screens (WCAG 2.1.1).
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
  );
}
