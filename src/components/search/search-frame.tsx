"use client";

// The frame every search screen shares: keywords, a filter panel (a column from 1024px, a drawer
// below), the active filters as removable chips, the result count, problems, results and pages.
// It holds no data of its own: the page passes in what the search service returned.

import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Drawer, FilterBar, Icon, Notice, Pagination, SearchInput } from "@/components/ui";
import type { SearchProblem } from "./use-search";

const PROBLEM_TITLE: Record<SearchProblem["kind"], string> = {
  rate_limited: "Slow down a little",
  busy: "Search is busy",
  unavailable: "Search is temporarily unavailable",
  invalid: "Check the search",
};

export function SearchFrame({
  label,
  placeholder,
  text,
  onText,
  pending,
  panel,
  chips,
  activeFilters,
  onClearAll,
  summary,
  problem,
  countdown,
  onRetry,
  notes,
  children,
  pagination,
}: {
  /** Names the keyword box ("Search people"). */
  label: string;
  placeholder: string;
  text: string;
  onText: (v: string) => void;
  pending: boolean;
  /** The filter controls. */
  panel: React.ReactNode;
  chips: React.ReactNode;
  activeFilters: number;
  onClearAll: () => void;
  /** Result count line (announced politely). */
  summary: React.ReactNode;
  problem: SearchProblem | null;
  countdown: number;
  onRetry: () => void;
  /** Notes about the results from the service (sampled keywords, withheld records). */
  notes?: React.ReactNode;
  children: React.ReactNode;
  pagination?: { summary: string; previous: { enabled: boolean; onClick: () => void }; next: { enabled: boolean; onClick: () => void } };
}) {
  const [open, setOpen] = useState(false);
  // The drawer is for small screens only: close it if the window grows past the breakpoint.
  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const close = () => mq.matches && setOpen(false);
    mq.addEventListener("change", close);
    return () => mq.removeEventListener("change", close);
  }, [open]);

  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside aria-label="Filters" className="hidden lg:block">
        <div className="sticky top-4 max-h-[calc(100vh-2rem)] space-y-4 overflow-y-auto pe-1">
          <h2 className="text-base font-semibold">Filters</h2>
          {panel}
        </div>
      </aside>

      <div className="min-w-0 space-y-4">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            onText(text.trim());
          }}
        >
          <SearchInput label={label} value={text} onChange={onText} placeholder={placeholder} pending={pending} className="flex-1" />
          <Button type="button" variant="secondary" className="lg:hidden" onClick={() => setOpen(true)} aria-haspopup="dialog">
            <Icon icon={SlidersHorizontal} />
            Filters{activeFilters > 0 ? ` (${activeFilters})` : ""}
          </Button>
        </form>

        {activeFilters > 0 && <FilterBar chips={chips} onClearAll={onClearAll} />}

        <p className="text-sm text-muted" aria-live="polite">
          {summary}
        </p>

        {problem && (
          <Notice tone={problem.kind === "invalid" ? "error" : "warn"} title={PROBLEM_TITLE[problem.kind]}>
            <p>{problem.message}</p>
            {problem.kind !== "invalid" && (
              <p className="mt-2">
                <Button size="sm" variant="secondary" disabled={countdown > 0} onClick={onRetry}>
                  {countdown > 0 ? `Try again in ${countdown} s` : "Try again"}
                </Button>
              </p>
            )}
          </Notice>
        )}

        {!problem && notes}
        {!problem && children}
        {!problem && pagination && (pagination.previous.enabled || pagination.next.enabled) && <Pagination summary={pagination.summary} previous={pagination.previous} next={pagination.next} />}
      </div>

      <Drawer
        open={open}
        title="Filters"
        side="start"
        onClose={() => setOpen(false)}
        footer={
          <div className="flex items-center justify-between gap-2">
            {activeFilters > 0 ? (
              <Button variant="quiet" onClick={onClearAll}>
                Clear filters
              </Button>
            ) : (
              <span />
            )}
            <Button onClick={() => setOpen(false)}>Show results</Button>
          </div>
        }
      >
        {open && <div className="space-y-4">{panel}</div>}
      </Drawer>
    </div>
  );
}
