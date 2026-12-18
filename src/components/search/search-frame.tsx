"use client";

// The search workspace every search screen shares (W4.0, replacing the W2 frame): a title row, a
// toolbar (filters toggle, keywords, the sort the service uses), a collapsible filter sidebar, the
// active filters as chips, a summary bar with the count and the actions for the selected rows, the
// results (a dense table; readable cards on phones when the page gives them), and Previous / Next.
// It holds no data of its own: the page passes in what the search service returned.

import { ArrowDownAZ, ChevronLeft, ChevronRight, PanelLeftClose, PanelLeftOpen, SlidersHorizontal } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button, cx, Drawer, Icon, Notice, SearchInput } from "@/components/ui";
import type { SearchProblem } from "./use-search";

const PROBLEM_TITLE: Record<SearchProblem["kind"], string> = {
  rate_limited: "Slow down a little",
  busy: "Search is busy",
  unavailable: "Search is temporarily unavailable",
  invalid: "Check the search",
};

const HIDE_KEY = "uaegtm.search.filtersHidden";
// Browser storage can be missing or refuse (private modes, embedded views): it only remembers a preference.
const readHidden = () => {
  try {
    return window.localStorage.getItem(HIDE_KEY) === "1";
  } catch {
    return false;
  }
};
const listeners = new Set<() => void>();
const writeHidden = (v: boolean) => {
  try {
    window.localStorage.setItem(HIDE_KEY, v ? "1" : "0");
  } catch {
    /* preference only */
  }
  memory = v;
  listeners.forEach((l) => l());
};
let memory: boolean | null = null;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
// The server (and the first browser render) always shows the filters; the saved choice applies after.
const snapshot = () => memory ?? (memory = readHidden());

// Phones get cards, wider screens the table: only one is rendered (the server renders the table).
const PHONE = "(max-width: 767.98px)";
const onResize = (l: () => void) => {
  const mq = window.matchMedia(PHONE);
  mq.addEventListener("change", l);
  return () => mq.removeEventListener("change", l);
};
const isPhone = () => window.matchMedia(PHONE).matches;

export type PageNav = {
  summary: string;
  previous: { enabled: boolean; onClick: () => void };
  next: { enabled: boolean; onClick: () => void };
};

export function SearchFrame({
  title,
  description,
  headerEnd,
  banner,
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
  selection,
  problem,
  countdown,
  onRetry,
  notes,
  children,
  cards,
  pagination,
  embedded = false,
}: {
  /**
   * Shown inside another page (Habibi on Home): a bordered section with an h2 instead of a full-width
   * page with an h1, and filters edited in the drawer at every width.
   */
  embedded?: boolean;
  /** The page title ("Find people"). */
  title: string;
  description?: React.ReactNode;
  /** Notices or links beside the title. */
  headerEnd?: React.ReactNode;
  /** A notice under the toolbar that applies to the whole page (e.g. reveals switched off). */
  banner?: React.ReactNode;
  /** Names the keyword box ("Search people"). */
  label: string;
  placeholder: string;
  text: string;
  onText: (v: string) => void;
  pending: boolean;
  /** The filter groups. */
  panel: React.ReactNode;
  chips: React.ReactNode[];
  activeFilters: number;
  onClearAll: () => void;
  /** Result count (announced politely). */
  summary: React.ReactNode;
  /** Actions for the selected rows; shown in the summary bar when rows are selected. */
  selection?: React.ReactNode;
  problem: SearchProblem | null;
  countdown: number;
  onRetry: () => void;
  /** Notes about the results from the service (sampled keywords, withheld records). */
  notes?: React.ReactNode;
  /** The results table. */
  children: React.ReactNode;
  /** The same results as cards, shown instead of the table below 768px. */
  cards?: React.ReactNode;
  pagination?: PageNav;
}) {
  const [open, setOpen] = useState(false);
  const hidden = useSyncExternalStore(subscribe, snapshot, () => false);
  const phone = useSyncExternalStore(onResize, isPhone, () => false);
  // The drawer is for small screens only: close it if the window grows past the breakpoint.
  useEffect(() => {
    if (!open || embedded) return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const close = () => mq.matches && setOpen(false);
    mq.addEventListener("change", close);
    return () => mq.removeEventListener("change", close);
  }, [open, embedded]);
  const toggle = () => writeHidden(!hidden);
  const Heading = embedded ? "h2" : "h1";
  const count = activeFilters > 0 ? ` (${activeFilters})` : "";
  const showPager = pagination && (pagination.previous.enabled || pagination.next.enabled || pagination.summary);

  return (
    // Bleeds to the edges of the main area: a search is a full-width workspace, not a card on a page.
    <section aria-label={title} className={embedded ? "flex flex-col rounded border border-line bg-white" : "-mx-4 -my-6 flex min-h-[calc(100vh-3.5rem)] flex-col sm:-mx-5 sm:-my-8 lg:-mx-10"}>
      <div className="border-b border-line px-4 pt-5 pb-3 sm:px-5 lg:px-6">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <div className="min-w-0">
            <Heading className={embedded ? "text-base font-semibold" : "text-xl font-semibold tracking-tight"}>{title}</Heading>
            {description && <p className="mt-0.5 max-w-3xl text-sm text-muted">{description}</p>}
          </div>
          {headerEnd}
        </div>
        <form
          className="mt-3 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            onText(text.trim());
          }}
        >
          {!embedded && (
          <Button type="button" variant="secondary" size="sm" className="max-lg:hidden" onClick={toggle} aria-controls="search-filters" aria-expanded={!hidden}>
            <Icon icon={hidden ? PanelLeftOpen : PanelLeftClose} />
            {hidden ? "Show filters" : "Hide filters"}
            {activeFilters > 0 && <span className="rounded-full bg-brand-green-tint px-1.5 text-xs font-semibold text-brand-green-hover tabular-nums">{activeFilters}</span>}
          </Button>
          )}
          <Button type="button" variant="secondary" size="sm" className={embedded ? undefined : "lg:hidden"} onClick={() => setOpen(true)} aria-haspopup="dialog">
            <Icon icon={SlidersHorizontal} />
            Filters{count}
          </Button>
          <SearchInput label={label} value={text} onChange={onText} placeholder={placeholder} pending={pending} className="min-w-48 flex-1 sm:max-w-sm" />
          <span className="ms-auto inline-flex items-center gap-1.5 text-xs text-muted" title="The search service returns results in name order.">
            <Icon icon={ArrowDownAZ} />
            Sorted by name
          </span>
        </form>
        {banner && <div className="mt-3">{banner}</div>}
      </div>

      <div className="flex min-h-0 flex-1">
        {!hidden && !embedded && (
          <aside id="search-filters" aria-label="Filters" className="hidden w-72 shrink-0 border-e border-line bg-white lg:block">
            <div className="sticky top-14 flex max-h-[calc(100vh-3.5rem)] flex-col">
              <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
                <h2 className="text-sm font-semibold">Filters</h2>
                {activeFilters > 0 && (
                  <button type="button" onClick={onClearAll} className="rounded px-1.5 py-0.5 text-xs font-medium text-muted hover:bg-surface hover:text-ink">
                    Clear all ({activeFilters})
                  </button>
                )}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">{panel}</div>
            </div>
          </aside>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {activeFilters > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2 sm:px-5 lg:px-6" role="group" aria-label="Active filters">
              {chips}
              <button type="button" onClick={onClearAll} className="rounded px-1.5 text-xs font-medium text-muted underline-offset-2 hover:text-ink hover:underline">
                Clear filters
              </button>
            </div>
          )}

          <div className={cx("sticky top-14 z-10 flex min-h-12 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2 sm:px-5 lg:top-14 lg:px-6", selection ? "bg-surface" : "bg-white")}>
            <p className="text-sm text-muted" aria-live="polite">
              {summary}
            </p>
            {selection}
          </div>

          <div className="flex-1 space-y-3 px-4 py-3 sm:px-5 lg:px-6">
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
            {!problem && (cards && phone ? cards : children)}
          </div>

          {!problem && showPager && (
            <nav aria-label="Pagination" className="sticky bottom-0 z-10 flex items-center gap-3 border-t border-line bg-white px-4 py-2 text-sm sm:px-5 lg:px-6">
              <PageButton label="Previous" icon={ChevronLeft} nav={pagination.previous} />
              <span className="text-muted tabular-nums">{pagination.summary}</span>
              <PageButton label="Next" icon={ChevronRight} nav={pagination.next} after />
            </nav>
          )}
        </div>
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
        {open && <div className="-mx-4">{panel}</div>}
      </Drawer>
    </section>
  );
}

function PageButton({ label, icon, nav, after = false }: { label: string; icon: typeof ChevronLeft; nav: { enabled: boolean; onClick: () => void }; after?: boolean }) {
  return (
    <button
      type="button"
      onClick={nav.onClick}
      disabled={!nav.enabled}
      className="inline-flex h-8 items-center gap-1 rounded border border-line-strong bg-white px-2.5 text-sm font-medium text-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50"
    >
      {!after && <Icon icon={icon} />}
      {label}
      {after && <Icon icon={icon} />}
    </button>
  );
}
