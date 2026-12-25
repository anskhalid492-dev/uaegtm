"use client";

// The search workspace every search screen shares (C-75, founder-approved preview 2026-12-18,
// replacing the W4.0 frame): a title with its icon, one toolbar (saved searches, filters, keywords,
// Habibi, save search, sort and table settings, each only where that page supports it), a filter
// panel with the active filters as removable chips, and a results card: count, column settings, the
// actions for the selected rows, a dense table with a sticky header (cards on phones), and paging.
// It holds no data of its own: the page passes in what the search service returned.

import { ChevronLeft, ChevronRight, ListFilter, type LucideIcon } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Button, cx, Drawer, Icon, Notice, SearchInput } from "@/components/ui";
import { HeaderBand } from "@/components/app/skyline-art";
import { toolClass, toolPrimary } from "./toolbar";
import type { SearchProblem } from "./use-search";

const PROBLEM_TITLE: Record<SearchProblem["kind"], string> = {
  rate_limited: "Slow down a little",
  busy: "Search is busy",
  unavailable: "Search is temporarily unavailable",
  invalid: "Check the search",
  sort: "This sort order isn't available for this search",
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

const media = (q: string) => ({
  subscribe: (l: () => void) => {
    const mq = window.matchMedia(q);
    mq.addEventListener("change", l);
    return () => mq.removeEventListener("change", l);
  },
  get: () => window.matchMedia(q).matches,
});
// Phones get cards, wider screens the table: only one is rendered (the server renders the table).
const PHONE = media("(max-width: 767.98px)");
// The filter panel sits beside the results from 1024px; below that it opens in a drawer.
const DESKTOP = media("(min-width: 1024px)");

export type PageNav = {
  summary: string;
  /** The page on screen, shown between the page buttons (the summary already reads it out). */
  current?: number;
  previous: { enabled: boolean; onClick: () => void };
  next: { enabled: boolean; onClick: () => void };
};

export function SearchFrame({
  title,
  description,
  icon,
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
  onResetSort,
  notes,
  children,
  cards,
  pagination,
  savedMenu,
  tools,
  resultsEnd,
  perPage,
  embedded = false,
  layout = "workspace",
  eyebrow,
}: {
  /**
   * "workspace" (default): the results fill the window and scroll inside it (People, Companies, Local).
   * "page": the whole page scrolls; the filters stay beside the results on wide screens (no hide
   * toggle) and open in a drawer below 1024px (Opportunity Finder, founder layout 2026-12-20).
   */
  layout?: "workspace" | "page";
  /** A small label above the title (replaces the icon tile). */
  eyebrow?: React.ReactNode;
  /**
   * Shown inside another page (Habibi on Home): a bordered section with an h2 instead of a full page
   * with an h1, filters edited in the drawer at every width, and no page-level tools.
   */
  embedded?: boolean;
  /** The page title ("Find people"). */
  title: string;
  description?: React.ReactNode;
  icon?: LucideIcon;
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
  /** Actions for the selected rows; shown under the results header when rows are selected. */
  selection?: React.ReactNode;
  problem: SearchProblem | null;
  countdown: number;
  onRetry: () => void;
  /** Offered when the chosen sort order can't be used for this search. */
  onResetSort?: () => void;
  /** Notes about the results from the service (sampled keywords, withheld records). */
  notes?: React.ReactNode;
  /** The results table. */
  children: React.ReactNode;
  /** The same results as cards, shown instead of the table below 768px. */
  cards?: React.ReactNode;
  pagination?: PageNav;
  /** Toolbar, before the filters button: saved searches. */
  savedMenu?: React.ReactNode;
  /** Toolbar, after the keywords: Habibi, save search, sort. */
  tools?: React.ReactNode;
  /** Results header, at the end: column settings. */
  resultsEnd?: React.ReactNode;
  /** Footer, before the page range: rows per page. */
  perPage?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const pageLayout = layout === "page" && !embedded;
  const hiddenPref = useSyncExternalStore(subscribe, snapshot, () => false);
  const hidden = pageLayout ? false : hiddenPref;
  const phone = useSyncExternalStore(PHONE.subscribe, PHONE.get, () => false);
  const desktop = useSyncExternalStore(DESKTOP.subscribe, DESKTOP.get, () => true);
  // The drawer is for small screens only: it isn't shown once the window grows past the breakpoint.
  const drawerOpen = open && (embedded || !desktop);
  const Heading = embedded ? "h2" : "h1";
  const panelBeside = !embedded && desktop && !hidden;
  const showPager = pagination && (pagination.previous.enabled || pagination.next.enabled || pagination.summary);
  const onFilters = () => (embedded || !desktop ? setOpen(true) : writeHidden(!hidden));

  const chipGroup = activeFilters > 0 && (
    <div role="group" aria-label="Active filters" className="flex flex-wrap items-center gap-1.5">
      {chips}
    </div>
  );
  const clearAll = activeFilters > 0 && (
    <button type="button" onClick={onClearAll} className="rounded px-1 text-[13px] font-semibold text-brand-green hover:underline">
      Clear all ({activeFilters})
    </button>
  );

  return (
    <section
      aria-label={title}
      className={
        embedded
          ? "flex flex-col rounded-xl border border-line bg-white"
          : pageLayout
            ? "relative isolate -mx-4 -my-6 px-4 pb-8 sm:-mx-5 sm:-my-8 sm:px-5 lg:-mx-10 lg:mt-0 lg:px-6 lg:pt-0"
            : "relative isolate -mx-4 -my-6 px-4 pb-5 sm:-mx-5 sm:-my-8 sm:px-5 lg:-mx-10 lg:mt-0 lg:flex lg:h-[calc(100vh-3.5rem)] lg:flex-col lg:px-6 lg:pt-0"
      }
    >
      <div className={embedded ? "border-b border-line px-4 pt-4 pb-3" : ""}>
        {/* The page header runs up behind the credits and account row (it stays above, z-10). */}
        <div className={embedded ? "flex flex-wrap items-start justify-between gap-x-6 gap-y-2" : "relative -mx-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 pt-5 pb-5 sm:-mx-5 sm:px-5 lg:-mx-6 lg:-mt-14 lg:px-6 lg:pt-[3.9rem] lg:pb-5"}>
          {!embedded && <HeaderBand className="bottom-0" />}
          <div className="flex min-w-0 items-center gap-4">
            {icon && !embedded && !eyebrow && (
              <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-mint-line bg-white text-forest shadow-[0_8px_20px_-14px_rgb(11_107_58/0.8)] sm:h-14 sm:w-14">
                <Icon icon={icon} className="h-6 w-6 sm:h-7 sm:w-7" />
              </span>
            )}
            <div className="min-w-0">
              {eyebrow && !embedded && <div className="mb-3">{eyebrow}</div>}
              <Heading className={embedded ? "text-base font-semibold" : "text-[24px] font-bold leading-tight tracking-[-0.02em] text-ink sm:text-[30px]"}>{title}</Heading>
              {description && <p className="mt-1 max-w-3xl text-[13px] text-muted sm:text-sm">{description}</p>}
            </div>
          </div>
          {headerEnd}
        </div>
        {/* A plain row, not a form: the Habibi box and dialogs open from here and have their own forms. */}
        <div className={cx("flex flex-wrap items-center gap-2", embedded ? "mt-4" : "mt-4 lg:mt-5")}>
          {savedMenu}
          {/* Solid while the panel is beside the results: it shows the panel is open. */}
          <button type="button" className={cx(panelBeside ? toolPrimary : toolClass, pageLayout && "lg:hidden")} onClick={onFilters} aria-controls={panelBeside ? "search-filters" : undefined} aria-expanded={embedded || !desktop ? open : !hidden} aria-haspopup={embedded || !desktop ? "dialog" : undefined}>
            <Icon icon={ListFilter} className={cx("h-4 w-4", panelBeside ? "text-white" : "text-[#4a524e]")} />
            Filters
            {activeFilters > 0 && (
              <span className="sr-only"> ({activeFilters})</span>
            )}
            {activeFilters > 0 && (
              <span aria-hidden className={cx("grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11.5px] font-bold tabular-nums", panelBeside ? "bg-white text-forest" : "bg-forest text-white")}>
                {activeFilters}
              </span>
            )}
          </button>
          <SearchInput toolbar label={label} value={text} onChange={onText} placeholder={placeholder} pending={pending} className="order-first min-w-40 flex-[1_1_100%] sm:order-none sm:flex-[1_1_12rem]" />
          {tools}
        </div>
        {banner && <div className="mt-3 [&>*]:rounded-xl">{banner}</div>}
      </div>

      <div className={cx("mt-3 flex items-start gap-3", embedded ? "mt-0 p-3" : pageLayout ? "lg:mt-4 lg:gap-4" : "lg:min-h-0 lg:flex-1 lg:items-stretch")}>
        {panelBeside && (
          <aside id="search-filters" aria-label="Filters" className={cx("sticky top-3 shrink-0 overflow-hidden rounded-2xl border border-line bg-white shadow-[0_1px_3px_rgb(16_40_28/0.06)]", pageLayout ? "w-[240px] self-start xl:w-[256px]" : "w-[276px] self-stretch")}>
            <div className={cx("flex flex-col", pageLayout ? "max-h-[calc(100vh-1.5rem)]" : "h-full max-h-[calc(100vh-1.5rem)]")}>
              <div className="flex items-center justify-between px-4 pt-4 pb-3">
                <h2 className="text-[17px] font-bold tracking-[-0.01em]">Filters</h2>
                {clearAll}
              </div>
              {activeFilters > 0 && (
                <div className="border-b border-line px-4 pb-3">
                  <p className="mb-1.5 text-xs font-semibold text-muted">Active filters</p>
                  {chipGroup}
                </div>
              )}
              <div className="min-h-0 flex-1 overflow-y-auto border-t border-line">{panel}</div>
            </div>
          </aside>
        )}

        {/* The results fill the rest of the width and run to the bottom of the window; paging stays at their foot. */}
        <div className={cx("flex min-w-0 flex-1 flex-col border border-line bg-white", !pageLayout && "overflow-hidden", embedded ? "rounded-xl" : "rounded-2xl shadow-[0_1px_3px_rgb(16_40_28/0.06)]")}>
          {!panelBeside && activeFilters > 0 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5">
              {chipGroup}
              {clearAll}
            </div>
          )}
          <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-2 sm:px-5">
            <p className="text-sm text-muted" aria-live="polite">
              {summary}
            </p>
            {/* Actions for the selected records sit beside the count (founder, 2026-12-25). */}
            {selection && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#cfe5d7] bg-[#f2f8f4] px-3 py-1.5">{selection}</div>}
            {resultsEnd && <div className="ms-auto">{resultsEnd}</div>}
          </div>

          <div className={cx("min-h-0 flex-1 space-y-3", pageLayout ? "overflow-x-auto" : "overflow-auto")}>
            {problem && (
              <div className="p-4">
                <Notice tone={problem.kind === "invalid" ? "error" : "warn"} title={PROBLEM_TITLE[problem.kind]}>
                  <p>{problem.message}</p>
                  {problem.kind === "sort" && onResetSort ? (
                    <p className="mt-2">
                      <Button size="sm" variant="secondary" onClick={onResetSort}>
                        Sort by name instead
                      </Button>
                    </p>
                  ) : (
                    problem.kind !== "invalid" && (
                      <p className="mt-2">
                        <Button size="sm" variant="secondary" disabled={countdown > 0} onClick={onRetry}>
                          {countdown > 0 ? `Try again in ${countdown} s` : "Try again"}
                        </Button>
                      </p>
                    )
                  )}
                </Notice>
              </div>
            )}
            {!problem && notes && <div className="space-y-2 px-4 pt-3 empty:hidden">{notes}</div>}
            {!problem && (cards && phone ? cards : children)}
          </div>

          {!problem && showPager && (
            <nav aria-label="Pagination" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-4 py-2.5 text-[13px] sm:px-5">
              <span className="text-[#4a524e] tabular-nums">{pagination.summary}</span>
              <span className="ms-auto flex items-center gap-3">
                {perPage}
                <span className="flex items-center gap-1.5">
                  <PageButton label="Previous" icon={ChevronLeft} nav={pagination.previous} />
                  {pagination.current !== undefined && (
                    <span aria-hidden className="grid h-9 min-w-9 place-items-center rounded-xl bg-forest px-2 text-[13px] font-bold text-white tabular-nums">
                      {pagination.current}
                    </span>
                  )}
                  <PageButton label="Next" icon={ChevronRight} nav={pagination.next} after />
                </span>
              </span>
            </nav>
          )}
        </div>
      </div>

      <Drawer
        open={drawerOpen}
        title="Filters"
        side="start"
        onClose={() => setOpen(false)}
        footer={
          <div className="flex items-center justify-between gap-2">
            {activeFilters > 0 ? (
              <Button variant="quiet" onClick={onClearAll}>
                Clear all
              </Button>
            ) : (
              <span />
            )}
            <Button onClick={() => setOpen(false)}>Show results</Button>
          </div>
        }
      >
        {drawerOpen && <div className="-mx-4">{panel}</div>}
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
      className="inline-flex h-9 items-center gap-1 rounded-xl border border-line bg-white px-3 text-[13px] font-semibold text-ink shadow-[0_1px_2px_rgb(16_40_28/0.05)] hover:border-mint-line hover:bg-mint disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-white"
    >
      {!after && <Icon icon={icon} />}
      {label}
      {after && <Icon icon={icon} />}
    </button>
  );
}
