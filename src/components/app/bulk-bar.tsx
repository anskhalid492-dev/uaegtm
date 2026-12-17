import { Button } from "@/components/ui";

/**
 * Actions for the records selected on this page. Selection never spans pages (C-66): larger sets go
 * through lists and list exports. Sticks to the top while the table scrolls.
 */
export function BulkBar({ count, onClear, children }: { count: number; onClear: () => void; children: React.ReactNode }) {
  if (count === 0) return null;
  return (
    <div role="region" aria-label="Selected records" className="sticky top-14 z-20 flex flex-wrap items-center gap-3 rounded border border-line-strong bg-white px-4 py-2 text-sm shadow-overlay lg:top-2">
      <span className="font-medium">{count.toLocaleString("en-US")} selected on this page</span>
      {children}
      <Button size="sm" variant="quiet" onClick={onClear} className="ms-auto">
        Clear selection
      </Button>
    </div>
  );
}
