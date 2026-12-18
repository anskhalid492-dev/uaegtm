"use client";

// Dense results table for the search workspace (W4.1). Full width, compact rows, one line per cell
// (long text is cut with the full value in a tooltip), the selection and name columns stay in view
// while the table scrolls sideways, and per-page selection like the W0 table. Search results arrive
// sorted by name from the service, so no column sorts on its own.

import { useEffect, useRef } from "react";
import { cx, EmptyState, Skeleton } from "@/components/ui";

export type ResultColumn<T> = {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  align?: "left" | "right";
  /** Minimum width, e.g. "12rem". */
  width?: string;
  /** Let the cell wrap instead of cutting it to one line. */
  wrap?: boolean;
};

export function ResultsTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  selection,
  loading,
  empty,
}: {
  caption: string;
  /** The first column is the name: it stays in view beside the selection boxes. */
  columns: ResultColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  selection?: { selected: ReadonlySet<string>; onChange: (next: Set<string>) => void; label: (row: T) => string };
  loading: boolean;
  empty: { title: string; body?: string };
}) {
  const keys = rows.map(rowKey);
  const chosen = selection ? keys.filter((k) => selection.selected.has(k)).length : 0;
  const all = rows.length > 0 && chosen === rows.length;
  const some = chosen > 0 && !all;
  const headerBox = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (headerBox.current) headerBox.current.indeterminate = some;
  }, [some]);

  // Sticky first columns: the selection box (2.75rem wide) then the name.
  const stickyBox = "sticky start-0 z-[1] w-11 min-w-11";
  const stickyName = selection ? "sticky start-11 z-[1]" : "sticky start-0 z-[1]";

  return (
    // `relative` keeps visually hidden text inside the scroll box; focusable so keyboards can scroll it.
    <div className="relative overflow-x-auto rounded border border-line focus-visible:outline-2 focus-visible:outline-brand-green" role="region" aria-label={caption} tabIndex={0}>
      <table className="w-full border-separate border-spacing-0 text-sm" aria-busy={loading}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {selection && (
              <th scope="col" className={cx(stickyBox, "border-b border-line-strong bg-surface px-3 py-2 text-start")}>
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
            {columns.map((c, i) => (
              <th
                key={c.key}
                scope="col"
                style={c.width ? { minWidth: c.width } : undefined}
                className={cx(
                  "border-b border-line-strong bg-surface px-3 py-2 text-xs font-medium whitespace-nowrap text-muted",
                  c.align === "right" ? "text-end" : "text-start",
                  i === 0 && cx(stickyName, "border-e border-e-line"),
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && rows.length === 0 ? (
            Array.from({ length: 8 }, (_, r) => (
              <tr key={r}>
                {selection && <td className="border-b border-line px-3 py-2.5" />}
                {columns.map((c) => (
                  <td key={c.key} className="border-b border-line px-3 py-2.5">
                    <Skeleton className="h-4 w-3/4" />
                  </td>
                ))}
              </tr>
            ))
          ) : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length + (selection ? 1 : 0)}>
                <EmptyState title={empty.title} body={empty.body} />
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const k = rowKey(row);
              const on = selection?.selected.has(k) ?? false;
              const bg = on ? "bg-brand-green-tint" : "bg-white group-hover:bg-surface";
              return (
                <tr key={k} className={cx("group", loading && "opacity-60")}>
                  {selection && (
                    <td className={cx(stickyBox, bg, "border-b border-line px-3 py-2 align-middle")}>
                      <input
                        type="checkbox"
                        aria-label={selection.label(row)}
                        checked={on}
                        onChange={(e) => {
                          const next = new Set(selection.selected);
                          if (e.target.checked) next.add(k);
                          else next.delete(k);
                          selection.onChange(next);
                        }}
                        className="size-4 accent-brand-green"
                      />
                    </td>
                  )}
                  {columns.map((c, i) => (
                    <td
                      key={c.key}
                      style={c.width ? { minWidth: c.width } : undefined}
                      className={cx(
                        "border-b border-line px-3 py-2 align-middle",
                        c.wrap ? "" : "max-w-72 truncate whitespace-nowrap",
                        c.align === "right" && "text-end tabular-nums",
                        i === 0 ? cx(stickyName, bg, "border-e border-e-line") : bg,
                      )}
                    >
                      {c.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

/** One line of text, cut to fit, with the full value as a tooltip. */
export function Cell({ children, title }: { children: React.ReactNode; title?: string | null }) {
  return (
    <span className="block truncate" title={title ?? undefined}>
      {children}
    </span>
  );
}
