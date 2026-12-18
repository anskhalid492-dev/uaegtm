// Results as cards for phones (W4.1): one readable card per record instead of a squeezed table. The
// same selection, links and actions as the table rows.

import { cx, EmptyState, Skeleton } from "@/components/ui";

export function ResultCards({ label, loading, count, empty, children }: { label: string; loading: boolean; count: number; empty: { title: string; body?: string }; children: React.ReactNode }) {
  if (loading && count === 0)
    return (
      <ul aria-label={label} aria-busy="true" className="space-y-2">
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i} className="space-y-2 rounded border border-line p-3">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-3/4" />
            <Skeleton className="h-3 w-2/3" />
          </li>
        ))}
      </ul>
    );
  if (count === 0) return <EmptyState title={empty.title} body={empty.body} />;
  return (
    <ul aria-label={label} className={cx("space-y-2", loading && "opacity-60")}>
      {children}
    </ul>
  );
}

export function ResultCard({
  selected,
  onSelect,
  selectLabel,
  title,
  lines,
  footer,
}: {
  selected: boolean;
  onSelect: (on: boolean) => void;
  selectLabel: string;
  title: React.ReactNode;
  lines: (string | null)[];
  footer?: React.ReactNode;
}) {
  return (
    <li className={cx("rounded border p-3", selected ? "border-brand-green/40 bg-brand-green-tint" : "border-line bg-white")}>
      <div className="flex items-start gap-3">
        <input type="checkbox" aria-label={selectLabel} checked={selected} onChange={(e) => onSelect(e.target.checked)} className="mt-1 size-5 shrink-0 accent-brand-green" />
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-base">{title}</p>
          {lines.filter(Boolean).map((l) => (
            <p key={l} className="text-sm break-words text-muted">
              {l}
            </p>
          ))}
        </div>
      </div>
      {footer && <div className="mt-3 flex flex-wrap items-center justify-between gap-2 ps-8">{footer}</div>}
    </li>
  );
}
