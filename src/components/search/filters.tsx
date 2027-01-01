"use client";

// Filter controls shared by every search screen. They only edit the URL (through the callbacks);
// the search runs from the URL, so a filtered search can be bookmarked, shared and reloaded.

import { Check, ChevronDown, Minus, Search, X, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import { cx, Icon } from "@/components/ui";
import type { CountKind } from "@/lib/search/types";
import { countLabel } from "./count-label";

export type FacetOption = { id: string; label: string; count?: string };
type FacetCounts = { kind: CountKind; values: { value: string | null; count: number }[] } | undefined;

/**
 * A facet's options with the counts for the current search: values that match come first, most
 * results first; the rest keep their order. `base` is the full list (or, when null, the values the
 * counts returned, labelled with `label`).
 */
export function rankOptions(base: { id: string; label: string }[] | null, counts: FacetCounts, label: (v: string) => string = (v) => v): FacetOption[] {
  const n = new Map((counts?.values ?? []).map((v) => [v.value ?? "", v.count]));
  const all = base ?? (counts?.values ?? []).filter((v) => v.value).map((v) => ({ id: v.value!, label: label(v.value!) }));
  return all
    .map((o, i) => ({ o, i, k: n.get(o.id) ?? -1 }))
    .sort((x, y) => y.k - x.k || x.i - y.i)
    .map(({ o }) => ({
      id: o.id,
      label: o.label,
      count: n.has(o.id) ? countLabel({ value: n.get(o.id)!, kind: counts!.kind }) : undefined,
    }));
}

/**
 * The visible tick box beside a filter value (C-123): empty when off, filled with a tick when chosen, and a
 * red minus when excluded. The real checkbox sits invisibly over the whole row (its peer), so keyboards and
 * screen readers use the native control and the focus ring shows on this box.
 */
function Box({ state }: { state: "on" | "off" | "excluded" }) {
  return (
    <span
      aria-hidden
      className={cx(
        "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[5px] border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-green motion-reduce:transition-none",
        state === "on" ? "border-forest bg-forest text-white" : state === "excluded" ? "border-danger bg-white text-danger" : "border-[#b7c0bb] bg-white group-hover/row:border-[#7d8782]",
      )}
    >
      {state === "on" && <Icon icon={Check} className="h-3 w-3" />}
      {state === "excluded" && <Icon icon={Minus} className="h-3 w-3" />}
    </span>
  );
}

/**
 * One group of filters (W4.0): a heading button that opens and closes it, the number of active values
 * beside the title, and, while closed, the chosen values as a short line so nothing is hidden. The group
 * is a fieldset named by its title. Groups with active values start open.
 */
export function FilterGroup({
  title,
  hint,
  active = 0,
  chosen,
  defaultOpen = false,
  onBlur,
  children,
}: {
  title: string;
  hint?: string;
  /** Number of values in use (shown beside the title). */
  active?: number;
  /** The chosen values, shown while the group is closed. */
  chosen?: string;
  defaultOpen?: boolean;
  icon?: LucideIcon;
  onBlur?: React.FocusEventHandler<HTMLFieldSetElement>;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen || active > 0);
  const id = useId();
  return (
    <fieldset className={cx("min-w-0 border-b border-line px-3 py-0.5", active > 0 && "bg-[linear-gradient(90deg,var(--color-mint),rgb(241_248_244/0))]")} onBlur={onBlur}>
      <legend className="sr-only">{title}</legend>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-body`}
        onClick={() => setOpen((o) => !o)}
        className={cx("-mx-1 flex min-h-11 w-[calc(100%+0.5rem)] items-center gap-2.5 rounded-lg px-1 text-start text-[14px] font-semibold transition-colors hover:bg-mint motion-reduce:transition-none", active > 0 ? "text-forest" : "text-ink")}
      >
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {active > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-forest px-1 text-[11.5px] font-bold text-white tabular-nums" aria-label={`${active} in use`}>
            {active}
          </span>
        )}
        <Icon icon={ChevronDown} className={cx("shrink-0 text-muted transition-transform motion-reduce:transition-none", open && "rotate-180")} />
      </button>
      {!open && chosen && (
        <p className="-mt-1 mb-2 truncate text-xs font-medium text-[#0b5d2e]" title={chosen}>
          {chosen}
        </p>
      )}
      <div id={`${id}-body`} hidden={!open} className="space-y-1.5 px-1 pb-3">
        {hint && <p className="text-xs text-muted">{hint}</p>}
        {children}
      </div>
    </fieldset>
  );
}


/**
 * Include / exclude for each value of a facet. A value is included, excluded or off; excluding is a
 * separate, named button so it is never shown by colour alone.
 */
/** Values listed at once in a facet; the search box finds the rest. */
const SHOWN = 300;

export function FacetFilter({
  title,
  options,
  include,
  exclude,
  onChange,
  emptyText = "No values for this search.",
  defaultOpen,
  icon,
  excludeWords = { action: "Exclude", done: "Excluded", summary: "not" },
  custom,
}: {
  title: string;
  options: FacetOption[];
  include: string[];
  exclude: string[];
  onChange: (value: string, mode: "include" | "exclude" | "off") => void;
  emptyText?: string;
  /** Wording of the exclude control (e.g. "Doesn't have" for details on file). */
  excludeWords?: { action: string; done: string; summary: string };
  defaultOpen?: boolean;
  icon?: LucideIcon;
  /**
   * The customer's own values (C-163): typed in the search box and added with Enter or the button,
   * matched by the server to the closest values. Shown as removable tags above the list.
   */
  custom?: { values: string[]; max: number; onAdd: (text: string) => void; onRemove: (text: string) => void };
}) {
  // A small search inside the group finds a value by keyword (in the values this list holds).
  const [find, setFind] = useState("");
  const findId = useId();
  // Chosen values stay visible even when they aren't among the first few.
  const chosen = new Set([...include, ...exclude]);
  const known = new Set(options.map((o) => o.id));
  const rows: FacetOption[] = [...options, ...[...chosen].filter((v) => !known.has(v)).map((v) => ({ id: v, label: v }))];
  const q = find.trim().toLowerCase();
  // Every value is listed; the list scrolls inside the group (founder, 2026-12-18: no "Show all").
  // Long lists (thousands of categories, C-164): the most popular first, the rest through the search box.
  const matching = q ? rows.filter((o) => o.label.toLowerCase().includes(q)) : rows;
  const visible = matching.slice(0, SHOWN);
  const hidden = matching.length - visible.length;
  const name = (v: string) => rows.find((o) => o.id === v)?.label ?? v;
  const summary = [...(custom?.values ?? []).map((v) => `“${v}”`), ...include.map(name), ...exclude.map((v) => `${excludeWords.summary} ${name(v)}`)].join(", ");
  const typed = find.trim().replace(/\s+/g, " ");
  const canAdd = !!custom && typed.length >= 2 && typed.length <= 60 && custom.values.length < custom.max && !custom.values.some((v) => v.toLowerCase() === typed.toLowerCase());
  const addCustom = () => {
    if (!custom || !canAdd) return;
    custom.onAdd(typed);
    setFind("");
  };
  return (
    <FilterGroup title={title} active={chosen.size + (custom?.values.length ?? 0)} chosen={summary} defaultOpen={defaultOpen} icon={icon}>
      {custom && custom.values.length > 0 && (
        <div className="mb-1 flex flex-wrap gap-1.5">
          {custom.values.map((v) => (
            <span key={v} className="inline-flex h-6 items-center gap-1 rounded-full bg-brand-green-tint ps-2.5 pe-1 text-xs font-semibold text-[#0b5d2e]">
              {v}
              <button type="button" aria-label={`Remove ${v}`} onClick={() => custom.onRemove(v)} className="grid h-4 w-4 place-items-center rounded-full hover:bg-white/70">
                <Icon icon={X} className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
      {rows.length === 0 && !custom && <p className="text-xs text-muted">{emptyText}</p>}
      {(rows.length > 3 || custom) && (
        <div className="relative mb-1">
          <Icon icon={Search} className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
          <label htmlFor={findId} className="sr-only">
            Search {title.toLowerCase()}
          </label>
          <input
            id={findId}
            type="search"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && custom) {
                e.preventDefault();
                addCustom();
              }
            }}
            placeholder={custom ? `Search or type your own ${title.toLowerCase()}…` : `Search ${title.toLowerCase()}…`}
            className="h-9 w-full rounded-lg border border-line bg-white ps-8 pe-2 text-[13px] outline-none placeholder:text-muted focus:border-brand-green focus:shadow-[0_0_0_3px_rgb(0_132_61/0.12)] [&::-webkit-search-cancel-button]:hidden"
          />
        </div>
      )}
      {canAdd && (
        <button type="button" onClick={addCustom} className="mb-1 flex min-h-8 w-full items-center gap-2 rounded-md px-1.5 text-start text-sm font-medium text-brand-green hover:bg-mint">
          <Icon icon={Search} className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 truncate">Find businesses matching &ldquo;{typed}&rdquo;</span>
        </button>
      )}
      {q && visible.length === 0 && !custom && <p className="text-xs text-muted">No {title.toLowerCase()} matches &ldquo;{find.trim()}&rdquo;.</p>}
      {!q && custom && visible.some((o) => o.count) && <p className="text-xs font-medium text-muted">Most popular</p>}
      <div className="-mx-1 max-h-60 overflow-y-auto px-1 py-0.5">
        {visible.map((o) => {
          const inc = include.includes(o.id);
          const exc = exclude.includes(o.id);
          return (
            <div key={o.id} className={cx("group flex min-h-8 items-center gap-1 rounded-md text-sm", exc ? "bg-danger-tint/50" : "hover:bg-mint")}>
              {/* The checkbox stays for keyboards and screen readers; the box beside the label shows the choice. */}
              <label className={cx("group/row relative flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-1 ps-1.5", exc && "text-muted line-through", inc && "font-medium text-ink")}>
                <input type="checkbox" className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-md opacity-0" checked={inc} onChange={(e) => onChange(o.id, e.target.checked ? "include" : "off")} />
                <Box state={inc ? "on" : exc ? "excluded" : "off"} />
                <span className="min-w-0 truncate" title={o.label}>
                  {o.label}
                </span>
                {o.count && <span className="ms-auto shrink-0 text-xs font-normal text-muted tabular-nums no-underline">{o.count}</span>}
              </label>
              <button
                type="button"
                aria-pressed={exc}
                aria-label={exc ? `${excludeWords.done} ${o.label}` : `${excludeWords.action} ${o.label}`}
                onClick={() => onChange(o.id, exc ? "off" : "exclude")}
                className={cx("me-1 shrink-0 rounded px-1.5 py-0.5 text-xs font-medium", exc ? "text-danger" : "text-muted hover:bg-white hover:text-ink lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100")}
              >
                {exc ? excludeWords.done : excludeWords.action}
              </button>
            </div>
          );
        })}
      </div>
      {hidden > 0 && <p className="pt-1 text-xs text-muted">{hidden.toLocaleString("en-US")} more. Type in the search box to find them.</p>}
    </FilterGroup>
  );
}

/** "Has" filters: every ticked item must be on file. */
export function FlagFilter({
  title,
  options,
  selected,
  onChange,
  defaultOpen,
  icon,
}: {
  title: string;
  options: FacetOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  defaultOpen?: boolean;
  icon?: LucideIcon;
}) {
  return (
    <FilterGroup
      title={title}
      active={selected.length}
      chosen={options
        .filter((o) => selected.includes(o.id))
        .map((o) => o.label)
        .join(", ")}
      defaultOpen={defaultOpen}
      icon={icon}
    >
      <div className="space-y-0.5">
        {options.map((o) => {
          const on = selected.includes(o.id);
          return (
            <label key={o.id} className={cx("group/row relative flex min-h-8 cursor-pointer items-center gap-2.5 rounded-md px-1.5 text-sm hover:bg-mint", on && "font-medium text-ink")}>
              <input type="checkbox" className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded-md opacity-0" checked={on} onChange={(e) => onChange(e.target.checked ? [...selected, o.id] : selected.filter((x) => x !== o.id))} />
              <Box state={on ? "on" : "off"} />
              <span>{o.label}</span>
            </label>
          );
        })}
      </div>
    </FilterGroup>
  );
}

const inputClass = "h-9 w-full min-w-0 rounded-lg border border-line bg-white px-2.5 text-sm focus:border-brand-green focus:shadow-[0_0_0_3px_rgb(0_132_61/0.12)] focus:outline-none";

/**
 * From / to numbers, applied on Enter or when focus leaves the pair (moving from "from" to "to"
 * doesn't apply half a range). Either end may be empty. Follows the URL (back button, "Clear filters").
 */
export function RangeFilter({
  title,
  hint,
  min,
  max,
  onApply,
  placeholder = ["Any", "Any"],
  limits = [0, 1e15],
  defaultOpen,
  icon,
}: {
  title: string;
  hint?: string;
  min?: number;
  max?: number;
  onApply: (min: number | undefined, max: number | undefined) => void;
  placeholder?: [string, string];
  limits?: [number, number];
  defaultOpen?: boolean;
  icon?: LucideIcon;
}) {
  const [a, setA] = useState(min?.toString() ?? "");
  const [b, setB] = useState(max?.toString() ?? "");
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const [shown, setShown] = useState({ min, max });
  if (shown.min !== min || shown.max !== max) {
    setShown({ min, max });
    setA(min?.toString() ?? "");
    setB(max?.toString() ?? "");
  }
  const num = (s: string) => (s.trim() === "" ? undefined : Number(s.replace(/[,\s]/g, "")));
  const apply = () => {
    const lo = num(a);
    const hi = num(b);
    for (const v of [lo, hi]) {
      if (v !== undefined && (!Number.isInteger(v) || v < limits[0] || v > limits[1]))
        return setError(`Use whole numbers from ${limits[0].toLocaleString("en-US")} to ${limits[1].toLocaleString("en-US")}.`);
    }
    if (lo !== undefined && hi !== undefined && lo > hi) return setError("The first number must not be larger than the second.");
    setError(null);
    if (lo !== min || hi !== max) onApply(lo, hi);
  };
  const box = (label: string, value: string, set: (v: string) => void, ph: string) => (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted">
      {label}
      <input
        inputMode="numeric"
        className={inputClass}
        value={value}
        placeholder={ph}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        aria-invalid={!!error}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            apply();
          }
        }}
      />
    </label>
  );
  const set = min !== undefined || max !== undefined;
  const shownRange =
    min !== undefined && max !== undefined
      ? `${min.toLocaleString("en-US")}–${max.toLocaleString("en-US")}`
      : min !== undefined
        ? `at least ${min.toLocaleString("en-US")}`
        : max !== undefined
          ? `at most ${max.toLocaleString("en-US")}`
          : "";
  return (
    <FilterGroup
      title={title}
      active={set ? 1 : 0}
      chosen={shownRange}
      defaultOpen={defaultOpen}
      icon={icon}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) apply();
      }}
    >
      <div className="flex gap-2">
        {box(`${title}: from`, a, setA, placeholder[0])}
        {box(`${title}: to`, b, setB, placeholder[1])}
      </div>
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs text-danger">
          {error}
        </p>
      )}
    </FilterGroup>
  );
}

/** A single text value, normalised and checked before it is applied (e.g. a company domain). Follows the URL. */
export function TextFilter({
  title,
  value,
  placeholder,
  normalize,
  invalid,
  onApply,
  defaultOpen,
  icon,
}: {
  title: string;
  value: string;
  placeholder?: string;
  normalize: (raw: string) => string;
  invalid: string;
  onApply: (v: string) => void;
  defaultOpen?: boolean;
  icon?: LucideIcon;
}) {
  const [v, setV] = useState(value);
  const [error, setError] = useState(false);
  const id = useId();
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setV(value);
  }
  const apply = () => {
    if (v.trim() === "") {
      setError(false);
      if (value) onApply("");
      return;
    }
    const n = normalize(v);
    if (!n) return setError(true);
    setError(false);
    setV(n);
    if (n !== value) onApply(n);
  };
  return (
    <FilterGroup title={title} active={value ? 1 : 0} chosen={value} defaultOpen={defaultOpen} icon={icon}>
      <input
        aria-label={title}
        className={inputClass}
        value={v}
        placeholder={placeholder}
        aria-invalid={error}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(e) => setV(e.target.value)}
        onBlur={apply}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            apply();
          }
        }}
      />
      {error && (
        <p id={`${id}-error`} className="text-xs text-danger">
          {invalid}
        </p>
      )}
    </FilterGroup>
  );
}

/**
 * Job titles, matched as "any of these" (C-71): type a title and press Enter or comma to add it, up to
 * `max`. Each added title is a removable tag. Follows the URL (back button, "Clear all").
 */
/** Typed keywords (job titles, industries, locations, technologies): the user's own words, ANY of up to `max`. */
export function TitlesFilter({ title, values, max, onChange, icon, defaultOpen, noun = "title", example }: { title: string; values: string[]; max: number; onChange: (next: string[]) => void; icon?: LucideIcon; defaultOpen?: boolean; noun?: string; example?: string }) {
  const [draft, setDraft] = useState("");
  const id = useId();
  const add = (raw = draft) => {
    const v = raw.trim().replace(/\s+/g, " ");
    if (!v || v.length > 60 || values.length >= max || values.some((x) => x.toLowerCase() === v.toLowerCase())) return setDraft("");
    onChange([...values, v]);
    setDraft("");
  };
  return (
    <FilterGroup title={title} active={values.length} chosen={values.join(", ")} defaultOpen={defaultOpen} icon={icon}>
      <div className="flex flex-wrap items-center gap-1.5 rounded border border-line-strong bg-white p-1.5 focus-within:border-ink">
        {values.map((v) => (
          <span key={v} className="inline-flex h-6 items-center gap-1 rounded-full bg-brand-green-tint ps-2.5 pe-1 text-xs font-semibold text-[#0b5d2e]">
            {v}
            <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(values.filter((x) => x !== v))} className="grid h-4 w-4 place-items-center rounded-full hover:bg-white/70">
              <Icon icon={X} className="h-3 w-3" />
            </button>
          </span>
        ))}
        <label htmlFor={id} className="sr-only">
          {noun === "title" ? "Add a job title" : `Add ${/^[aeiou]/i.test(noun) ? "an" : "a"} ${noun}`}
        </label>
        <input
          id={id}
          value={draft}
          maxLength={60}
          disabled={values.length >= max}
          onChange={(e) => (e.target.value.endsWith(",") ? add(e.target.value.slice(0, -1)) : setDraft(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          onBlur={() => add()}
          placeholder={values.length >= max ? `Up to ${max} ${noun === "title" ? "titles" : "keywords"}` : example ?? `Add a ${noun} (up to ${max})`}
          className="h-7 min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted disabled:cursor-not-allowed"
        />
      </div>
    </FilterGroup>
  );
}
