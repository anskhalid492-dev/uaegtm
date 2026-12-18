import { X } from "lucide-react";
import { cx, Icon } from "@/components/ui";

/**
 * Actions for the records selected on this page (W4.0: shown inside the search summary bar, beside the
 * count). Selection never spans pages (C-66): larger sets go through lists and list exports.
 */
export function BulkBar({
  count,
  onClear,
  children,
  standalone = false,
}: {
  count: number;
  onClear: () => void;
  children: React.ReactNode;
  /** A sticky bar of its own (outside the search summary bar). */ standalone?: boolean;
}) {
  if (count === 0) return null;
  return (
    <div
      role="region"
      aria-label="Selected records"
      className={cx("flex flex-wrap items-center gap-2 text-sm", standalone && "sticky top-14 z-20 rounded border border-line-strong bg-white px-4 py-2 shadow-overlay")}
    >
      <span className="font-medium">{count.toLocaleString("en-US")} selected on this page</span>
      <span aria-hidden="true" className="h-5 w-px bg-line-strong" />
      {children}
      <button type="button" onClick={onClear} aria-label="Clear selection" className="inline-flex h-8 items-center gap-1 rounded px-2 text-sm text-muted hover:bg-white hover:text-ink">
        <Icon icon={X} />
        <span className="hidden sm:inline">Clear selection</span>
      </button>
    </div>
  );
}
