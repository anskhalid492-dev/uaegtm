// Column mappings: what happens to each column of each file in an import.
//
// Every column gets an explicit action, so nothing is ever silently discarded:
//   map    → goes into a known field from the catalogue
//   extra  → kept as an extra field with its original header (the default)
//   ignore → deliberately left out (an admin decision, recorded in the mapping)

import type { Product } from "../data-sources/model";
import { CATALOG_VERSION, findField, normalizeHeader, suggestMappings } from "./catalog";

export type ColumnAction = { action: "map"; target: string } | { action: "extra" } | { action: "ignore" };
export type ColumnMapping = { index: number; header: string } & ColumnAction;
export type FileMapping = { columns: ColumnMapping[] };
export type JobMapping = { catalogVersion: number; files: Record<string, FileMapping> };

/** Templates are keyed by header text (not position), so they survive reordered columns. */
export type TemplateMapping = { catalogVersion: number; columns: Array<{ header: string } & ColumnAction> };

export type MappingErrors = string[];

/** Starting point for a file: suggested matches, everything else kept as extra. */
export function initialFileMapping(product: Product, headers: string[], filled?: number[]): FileMapping {
  const s = suggestMappings(product, headers, filled);
  return {
    columns: headers.map((header, index) =>
      s[index] ? { index, header, action: "map", target: s[index]!.target } : { index, header, action: "extra" },
    ),
  };
}

/**
 * Checks one file's mapping against its analysed headers: every column exactly
 * once, in order, with a known target, and no target used twice.
 */
export function validateFileMapping(product: Product, headers: string[], raw: unknown): { ok: true; value: FileMapping } | { ok: false; errors: MappingErrors } {
  const errors: MappingErrors = [];
  const cols = raw && typeof raw === "object" ? (raw as { columns?: unknown }).columns : undefined;
  if (!Array.isArray(cols)) return { ok: false, errors: ["Mapping is missing its columns."] };
  if (cols.length !== headers.length) return { ok: false, errors: [`Expected ${headers.length} columns, got ${cols.length}.`] };

  const used = new Map<string, number>();
  const out: ColumnMapping[] = [];
  cols.forEach((c: unknown, i) => {
    const col = c as Partial<ColumnMapping> & { target?: unknown };
    if (!col || col.index !== i || col.header !== headers[i]) {
      errors.push(`Column ${i + 1} doesn't match the file's headers.`);
      return;
    }
    if (col.action === "extra" || col.action === "ignore") {
      out.push({ index: i, header: headers[i], action: col.action });
    } else if (col.action === "map" && typeof col.target === "string" && findField(product, col.target)) {
      const prev = used.get(col.target);
      if (prev !== undefined) errors.push(`"${headers[prev]}" and "${headers[i]}" are both mapped to the same field.`);
      used.set(col.target, i);
      out.push({ index: i, header: headers[i], action: "map", target: col.target });
    } else {
      errors.push(`Column "${headers[i]}" has an invalid action.`);
    }
  });
  return errors.length ? { ok: false, errors } : { ok: true, value: { columns: out } };
}

export function toTemplate(m: FileMapping): TemplateMapping {
  return {
    catalogVersion: CATALOG_VERSION,
    columns: m.columns.map((c) => (c.action === "map" ? { header: c.header, action: "map" as const, target: c.target } : { header: c.header, action: c.action })),
  };
}

/**
 * Applies a saved template to a file's headers. Headers the template knows get its
 * action; new headers fall back to suggestions/extra. A target is never used twice.
 */
export function applyTemplate(product: Product, headers: string[], t: TemplateMapping, filled?: number[]): { mapping: FileMapping; matched: number } {
  const byHeader = new Map(t.columns.map((c) => [normalizeHeader(c.header), c]));
  const base = initialFileMapping(product, headers, filled);
  const used = new Set<string>();
  let matched = 0;

  const columns = base.columns.map((col): ColumnMapping => {
    const tc = byHeader.get(normalizeHeader(col.header));
    if (!tc) return col;
    matched++;
    if (tc.action === "map") {
      if (!findField(product, tc.target) || used.has(tc.target)) return { index: col.index, header: col.header, action: "extra" };
      used.add(tc.target);
      return { index: col.index, header: col.header, action: "map", target: tc.target };
    }
    return { index: col.index, header: col.header, action: tc.action };
  });

  // Suggested targets that collide with template targets fall back to "extra".
  const seen = new Set<string>();
  const final = columns.map((c) => {
    if (c.action !== "map") return c;
    if (seen.has(c.target)) return { index: c.index, header: c.header, action: "extra" as const };
    seen.add(c.target);
    return c;
  });
  return { mapping: { columns: final }, matched };
}

export function validateTemplateMapping(product: Product, raw: unknown): TemplateMapping | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<TemplateMapping>;
  if (typeof r.catalogVersion !== "number" || !Array.isArray(r.columns) || r.columns.length === 0 || r.columns.length > 2000) return null;
  const columns: TemplateMapping["columns"] = [];
  for (const c of r.columns as unknown[]) {
    const col = c as Partial<ColumnMapping>;
    if (!col || typeof col.header !== "string" || col.header.length > 500) return null;
    if (col.action === "extra" || col.action === "ignore") columns.push({ header: col.header, action: col.action });
    else if (col.action === "map" && typeof col.target === "string" && findField(product, col.target))
      columns.push({ header: col.header, action: "map", target: col.target });
    else return null;
  }
  return { catalogVersion: r.catalogVersion, columns };
}
