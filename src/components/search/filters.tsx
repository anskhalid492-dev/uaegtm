"use client";

// Filter controls shared by every search screen. They only edit the URL (through the callbacks);
// the search runs from the URL, so a filtered search can be bookmarked, shared and reloaded.

import { ChevronDown, Search, X, type LucideIcon } from "lucide-react";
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
  icon,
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
    <fieldset className="min-w-0 border-b border-line px-4 py-1" onBlur={onBlur}>
      <legend className="sr-only">{title}</legend>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-body`}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-10 w-full items-center gap-2 text-start text-sm font-medium text-ink"
      >
        {icon && <Icon icon={icon} className="shrink-0 text-muted" />}
        <span className="min-w-0 flex-1 truncate">{title}</span>
        {active > 0 && (
          <span className="rounded-full bg-brand-green-tint px-1.5 text-xs font-semibold text-brand-green-hover tabular-nums" aria-label={`${active} in use`}>
            {active}
          </span>
        )}
        <Icon icon={ChevronDown} className={cx("shrink-0 text-muted transition-transform motion-reduce:transition-none", open && "rotate-180")} />
      </button>
      {!open && chosen && (
        <p className="-mt-1 mb-2 truncate text-xs text-muted" title={chosen}>
          {chosen}
        </p>
      )}
      <div id={`${id}-body`} hidden={!open} className="space-y-1.5 pb-3">
        {hint && <p className="text-xs text-muted">{hint}</p>}
        {children}
      </div>
    </fieldset>
  );
}

const SHOW = 6;

/**
 * Include / exclude for each value of a facet. A value is included, excluded or off; excluding is a
 * separate, named button so it is never shown by colour alone.
 */
export function FacetFilter({
  title,
  options,
  include,
  exclude,
  onChange,
  emptyText = "No values for this search.",
  defaultOpen,
  icon,
}: {
  title: string;
  options: FacetOption[];
  include: string[];
  exclude: string[];
  onChange: (value: string, mode: "include" | "exclude" | "off") => void;
  emptyText?: string;
  defaultOpen?: boolean;
  icon?: LucideIcon;
}) {
  const [all, setAll] = useState(false);
  // A small search inside the group finds a value by keyword (in the values this list holds).
  const [find, setFind] = useState("");
  const findId = useId();
  // Chosen values stay visible even when they aren't among the first few.
  const chosen = new Set([...include, ...exclude]);
  const known = new Set(options.map((o) => o.id));
  const rows: FacetOption[] = [...options, ...[...chosen].filter((v) => !known.has(v)).map((v) => ({ id: v, label: v }))];
  const q = find.trim().toLowerCase();
  const visible = q ? rows.filter((o) => o.label.toLowerCase().includes(q)) : all ? rows : rows.filter((o, i) => i < SHOW || chosen.has(o.id));
  const name = (v: string) => rows.find((o) => o.id === v)?.label ?? v;
  const summary = [...include.map(name), ...exclude.map((v) => `not ${name(v)}`)].join(", ");
  return (
    <FilterGroup title={title} active={chosen.size} chosen={summary} defaultOpen={defaultOpen} icon={icon}>
      {rows.length === 0 && <p className="text-xs text-muted">{emptyText}</p>}
      {rows.length > 3 && (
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
            placeholder={`Search ${title.toLowerCase()}…`}
            className="h-8 w-full rounded border border-line-strong bg-white ps-8 pe-2 text-[13px] outline-none placeholder:text-muted focus:border-brand-green [&::-webkit-search-cancel-button]:hidden"
          />
        </div>
      )}
      {q && visible.length === 0 && <p className="text-xs text-muted">No {title.toLowerCase()} matches &ldquo;{find.trim()}&rdquo;.</p>}
      {visible.map((o) => {
        const inc = include.includes(o.id);
        const exc = exclude.includes(o.id);
        return (
          <div key={o.id} className="group flex min-h-8 items-center gap-2 text-sm">
            <label className={cx("flex min-w-0 flex-1 cursor-pointer items-center gap-2", exc && "text-muted line-through")}>
              <input type="checkbox" className="size-4 shrink-0 accent-brand-green" checked={inc} onChange={(e) => onChange(o.id, e.target.checked ? "include" : "off")} />
              <span className="min-w-0 truncate" title={o.label}>
                {o.label}
              </span>
              {o.count && <span className="ms-auto shrink-0 text-xs text-muted tabular-nums no-underline">{o.count}</span>}
            </label>
            <button
              type="button"
              aria-pressed={exc}
              aria-label={exc ? `Excluded ${o.label}` : `Exclude ${o.label}`}
              onClick={() => onChange(o.id, exc ? "off" : "exclude")}
              className={cx("shrink-0 rounded px-1.5 py-0.5 text-xs font-medium", exc ? "bg-danger-tint text-danger" : "text-muted hover:bg-surface hover:text-ink")}
            >
              {exc ? "Excluded" : "Exclude"}
            </button>
          </div>
        );
      })}
      {!q && rows.length > SHOW && (
        <button type="button" onClick={() => setAll((a) => !a)} className="text-xs font-medium text-brand-green hover:underline">
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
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
      {options.map((o) => (
        <label key={o.id} className="flex min-h-8 cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-brand-green"
            checked={selected.includes(o.id)}
            onChange={(e) => onChange(e.target.checked ? [...selected, o.id] : selected.filter((x) => x !== o.id))}
          />
          {o.label}
        </label>
      ))}
    </FilterGroup>
  );
}

const inputClass = "h-9 w-full min-w-0 rounded border border-line-strong bg-white px-2.5 text-sm focus:border-ink focus:outline-none";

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
export function TitlesFilter({ title, values, max, onChange, icon, defaultOpen }: { title: string; values: string[]; max: number; onChange: (next: string[]) => void; icon?: LucideIcon; defaultOpen?: boolean }) {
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
          Add a job title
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
          placeholder={values.length >= max ? `Up to ${max} titles` : `Add a title (up to ${max})`}
          className="h-7 min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted disabled:cursor-not-allowed"
        />
      </div>
      <p className="text-xs text-muted">Matches any of these titles.</p>
    </FilterGroup>
  );
}
