import { X } from "lucide-react";
import { cx } from "./cx";
import { Icon } from "./icon";

/**
 * The row above a list: search, filter controls and the active filters as chips.
 * Include/exclude is shown in words ("Exclude: Free zone") as well as colour.
 */
export function FilterBar({ children, chips, onClearAll, className }: { children?: React.ReactNode; chips?: React.ReactNode; onClearAll?: () => void; className?: string }) {
  return (
    <div className={cx("space-y-2", className)}>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
      {chips && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Active filters" role="group">
          {chips}
          {onClearAll && (
            <button type="button" onClick={onClearAll} className="rounded px-1.5 text-xs font-medium text-muted underline-offset-2 hover:text-ink hover:underline">
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function FilterChip({ label, value, mode = "include", onRemove }: { label: string; value: string; mode?: "include" | "exclude" | "missing"; onRemove?: () => void }) {
  // "missing": a detail the record must NOT have on file (its label already says so, e.g. "Doesn't have").
  const text = mode === "exclude" ? `Exclude ${label}: ${value}` : `${label}: ${value}`;
  return (
    <span className={cx("inline-flex h-7 items-center gap-1 rounded-full ps-2.5 text-xs font-medium", onRemove ? "pe-1" : "pe-2.5", mode !== "include" ? "bg-danger-tint text-danger" : "bg-brand-green-tint text-brand-green-hover")}>
      {text}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label={`Remove filter ${text}`} className="rounded-full p-0.5 hover:bg-white/70">
          <Icon icon={X} size={12} />
        </button>
      )}
    </span>
  );
}
