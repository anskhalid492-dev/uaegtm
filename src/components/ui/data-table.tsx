"use client";

import { useMemo, useState } from "react";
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
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  state?: State;
  empty: { title: string; body?: string; action?: React.ReactNode };
  /** Accessible description of the table. */
  caption: string;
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

  if (state.kind === "loading") return <LoadingRows cols={columns.length} />;
  if (state.kind === "error") return <ErrorState title={state.title} body={state.body} onRetry={state.onRetry} />;

  return (
    // Focusable scroll region so keyboard users can scroll wide tables on small screens (WCAG 2.1.1).
    <div className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-brand-green" role="region" aria-label={caption} tabIndex={0}>
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-10 bg-white">
          <tr className="border-b border-line-strong">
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
              <td colSpan={columns.length}>
                <EmptyState {...empty} />
              </td>
            </tr>
          ) : (
            sorted.map((row) => (
              <tr key={rowKey(row)} className="border-b border-line last:border-0 hover:bg-surface/60">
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
