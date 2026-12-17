"use client";

// Filter controls shared by every search screen. They only edit the URL (through the callbacks);
// the search runs from the URL, so a filtered search can be bookmarked, shared and reloaded.

import { useId, useState } from "react";
import { cx } from "@/components/ui";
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
    .map(({ o }) => ({ id: o.id, label: o.label, count: n.has(o.id) ? countLabel({ value: n.get(o.id)!, kind: counts!.kind }) : undefined }));
}

/** One group of filters with a visible title. */
export function FilterGroup({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0 space-y-2 border-t border-line pt-4 first:border-t-0 first:pt-0">
      <legend className="float-left mb-2 w-full text-sm font-semibold">{title}</legend>
      {hint && <p className="clear-both text-xs text-muted">{hint}</p>}
      <div className="clear-both space-y-1.5">{children}</div>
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
}: {
  title: string;
  options: FacetOption[];
  include: string[];
  exclude: string[];
  onChange: (value: string, mode: "include" | "exclude" | "off") => void;
  emptyText?: string;
}) {
  const [all, setAll] = useState(false);
  // Chosen values stay visible even when they aren't among the first few.
  const chosen = new Set([...include, ...exclude]);
  const known = new Set(options.map((o) => o.id));
  const rows: FacetOption[] = [...options, ...[...chosen].filter((v) => !known.has(v)).map((v) => ({ id: v, label: v }))];
  const visible = all ? rows : rows.filter((o, i) => i < SHOW || chosen.has(o.id));
  return (
    <FilterGroup title={title}>
      {rows.length === 0 && <p className="text-xs text-muted">{emptyText}</p>}
      {visible.map((o) => {
        const inc = include.includes(o.id);
        const exc = exclude.includes(o.id);
        return (
          <div key={o.id} className="group flex min-h-8 items-center gap-2 text-sm">
            <label className={cx("flex min-w-0 flex-1 cursor-pointer items-center gap-2", exc && "text-muted line-through")}>
              <input type="checkbox" className="size-4 shrink-0 accent-brand-green" checked={inc} onChange={(e) => onChange(o.id, e.target.checked ? "include" : "off")} />
              <span className="min-w-0 truncate" title={o.label}>{o.label}</span>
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
      {rows.length > SHOW && (
        <button type="button" onClick={() => setAll((a) => !a)} className="text-xs font-medium text-brand-green hover:underline">
          {all ? "Show fewer" : `Show all ${rows.length}`}
        </button>
      )}
    </FilterGroup>
  );
}

/** "Has" filters: every ticked item must be on file. */
export function FlagFilter({ title, options, selected, onChange }: { title: string; options: FacetOption[]; selected: string[]; onChange: (next: string[]) => void }) {
  return (
    <FilterGroup title={title}>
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
}: {
  title: string;
  hint?: string;
  min?: number;
  max?: number;
  onApply: (min: number | undefined, max: number | undefined) => void;
  placeholder?: [string, string];
  limits?: [number, number];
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
      if (v !== undefined && (!Number.isInteger(v) || v < limits[0] || v > limits[1])) return setError(`Use whole numbers from ${limits[0].toLocaleString("en-US")} to ${limits[1].toLocaleString("en-US")}.`);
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
  return (
    <fieldset
      className="min-w-0 space-y-2 border-t border-line pt-4 first:border-t-0 first:pt-0"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) apply();
      }}
    >
      <legend className="float-left mb-2 w-full text-sm font-semibold">{title}</legend>
      <div className="clear-both flex gap-2">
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
    </fieldset>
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
}: {
  title: string;
  value: string;
  placeholder?: string;
  normalize: (raw: string) => string;
  invalid: string;
  onApply: (v: string) => void;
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
    <fieldset className="min-w-0 space-y-2 border-t border-line pt-4 first:border-t-0 first:pt-0">
      <legend className="float-left mb-2 w-full text-sm font-semibold">{title}</legend>
      <input
        aria-label={title}
        className={cx(inputClass, "clear-both")}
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
    </fieldset>
  );
}
