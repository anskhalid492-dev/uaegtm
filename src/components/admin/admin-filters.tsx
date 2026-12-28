// Shared admin filter form (W3.3+): a plain GET form, so every filter lives in the URL, works without
// JavaScript and survives reloads and shared links. Server components only.
import Link from "next/link";
import { buttonClass, Input, Select } from "@/components/ui";

export type FilterField =
  | { kind: "select"; name: string; label: string; options: readonly (readonly [string, string])[]; all: string }
  | { kind: "search"; name: string; label: string; placeholder?: string }
  | { kind: "date"; name: string; label: string };

export function AdminFilters({ fields, values, clearHref, label = "Filters", hidden = {} }: { fields: FilterField[]; values: Record<string, string>; clearHref: string; label?: string; hidden?: Record<string, string> }) {
  const active = fields.some((f) => values[f.name]);
  return (
    <form method="get" role="search" aria-label={label} className="ui-filters mb-4 flex flex-wrap items-end gap-2">
      {Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
      {fields.map((f) => (
        <label key={f.name} className="flex min-w-0 flex-col gap-1 text-xs text-muted">
          {f.label}
          {f.kind === "select" ? (
            <Select aria-label={f.label} name={f.name} defaultValue={values[f.name] ?? ""} className="w-48 max-w-full">
              <option value="">{f.all}</option>
              {f.options.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          ) : f.kind === "date" ? (
            <Input aria-label={f.label} type="date" name={f.name} defaultValue={values[f.name] ?? ""} />
          ) : (
            <Input aria-label={f.label} name={f.name} defaultValue={values[f.name] ?? ""} placeholder={f.placeholder} className="w-64 max-w-full" />
          )}
        </label>
      ))}
      <button type="submit" className={buttonClass({ variant: "secondary" })}>
        Apply
      </button>
      {active && (
        <Link href={clearHref} className={buttonClass({ variant: "quiet" })}>
          Clear filters
        </Link>
      )}
    </form>
  );
}

/** Reads one filter value from search params, keeping it only if it's one of the allowed values. */
export function pick<T extends string>(raw: unknown, allowed: readonly T[]): T | "" {
  return typeof raw === "string" && (allowed as readonly string[]).includes(raw) ? (raw as T) : "";
}
