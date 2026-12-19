"use client";

// Dense results table for the search workspace (W4.1). Full width, compact rows, one line per cell
// (long text is cut with the full value in a tooltip), the selection and name columns stay in view
// while the table scrolls sideways, the header stays in view while it scrolls down (C-75), and
// per-page selection like the W0 table. Order comes from the search service (the toolbar's sort).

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
    <div className="relative max-h-[calc(100vh-13rem)] min-h-40 overflow-auto lg:max-h-none lg:overflow-visible focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-green" role="region" aria-label={caption} tabIndex={0}>
      <table className="w-full border-separate border-spacing-0 text-[13px]" aria-busy={loading}>
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {selection && (
              <th scope="col" className={cx(stickyBox, "top-0 z-[3] border-b border-line bg-[#f6faf7] px-3 py-2.5 text-start")}>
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
                  "sticky top-0 z-[2] border-b border-line bg-[#f6faf7] px-2.5 py-2.5 text-[12.5px] font-semibold whitespace-nowrap text-[#2f3633]",
                  c.align === "right" ? "text-end" : "text-start",
                  i === 0 && cx(stickyName, "z-[3]"),
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {loading && rows.length === 0 ? null          : rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length + (selection ? 1 : 0)}>
                <EmptyState title={empty.title} body={empty.body} />
              </td>
            </tr>
          ) : (
            rows.map((row) => {
              const k = rowKey(row);
              const on = selection?.selected.has(k) ?? false;
              const bg = on ? "bg-[#ecf6f0]" : "bg-white group-hover:bg-mint";
              return (
                <tr key={k} className={cx("group", loading && "opacity-60")}>
                  {selection && (
                    <td className={cx(stickyBox, bg, "border-b border-[#edf0ee] px-3 py-1.5 align-middle transition-colors motion-reduce:transition-none")}>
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
                        "h-12 border-b border-[#edf0ee] px-2.5 py-1.5 align-middle transition-colors motion-reduce:transition-none",
                        c.wrap ? "" : "max-w-60 truncate whitespace-nowrap",
                        c.align === "right" && "text-end tabular-nums",
                        i === 0 ? cx(stickyName, bg) : bg,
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
      {loading && rows.length === 0 && (
        // Placeholder lines while the first results load (outside the table, so no fake rows exist).
        <div role="status" aria-label="Loading results" className="space-y-3 px-3 py-3">
          {Array.from({ length: 8 }, (_, r) => (
            <Skeleton key={r} className="h-4 w-full" />
          ))}
        </div>
      )}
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
