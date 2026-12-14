// Reading the staged records an import wrote: column layout, display values and
// a spreadsheet-safe CSV export. Records hold personal contact details, so every
// view and export is admin-only and exports are audit-logged by the caller.

import type { Db } from "../db/types";
import type { Product } from "../data-sources/model";
import { findField } from "./catalog";
import type { JobMapping } from "./mapping";
import { emirateName } from "./transform";

export type RecordColumn = { key: string; label: string; kind: "field" | "extra" };

/**
 * Columns in the order of the job's mapping: mapped fields first (plus domains
 * derived from websites), then extra fields under their original headers.
 * Ignored columns aren't stored, so they don't appear.
 */
export function recordColumns(product: Product, mapping: JobMapping): RecordColumn[] {
  const fields: RecordColumn[] = [];
  const extras: RecordColumn[] = [];
  const seen = new Set<string>();
  const addField = (key: string) => {
    if (seen.has(`f:${key}`)) return;
    seen.add(`f:${key}`);
    fields.push({ key, label: findField(product, key)?.label ?? key, kind: "field" });
  };
  for (const file of Object.values(mapping.files)) {
    for (const c of file.columns) {
      if (c.action === "map") {
        addField(c.target);
        if (c.target.endsWith(".website")) addField(c.target.replace(/\.website$/, ".domain"));
      } else if (c.action === "extra") {
        const header = c.header || `Column ${c.index + 1}`;
        if (!seen.has(`x:${header}`)) {
          seen.add(`x:${header}`);
          extras.push({ key: header, label: header, kind: "extra" });
        }
      }
    }
  }
  return [...fields, ...extras];
}

export type StagedRecord = {
  id: number;
  rowNumber: number;
  fields: Record<string, unknown>;
  extra: Record<string, string>;
  createdAt: string;
  updatedAt: string;
};

type Row = { id: number; row_number: number; fields: string; extra: string | null; created_at: string; updated_at: string };

export const RECORDS_PAGE_SIZE = 50;

/** Records this import created or last updated, in id order. `after` = last id of the previous page. */
export async function listJobRecords(intake: Db, jobId: string, opts: { after?: number; limit?: number } = {}): Promise<{ records: StagedRecord[]; next: number | null }> {
  const limit = Math.min(Math.max(opts.limit ?? RECORDS_PAGE_SIZE, 1), 1000);
  const { results } = await intake
    .prepare("SELECT id, row_number, fields, extra, created_at, updated_at FROM staged_records WHERE job_id = ? AND id > ? ORDER BY id LIMIT ?")
    .bind(jobId, opts.after ?? 0, limit + 1)
    .all<Row>();
  const records = results.slice(0, limit).map((r) => ({
    id: r.id,
    rowNumber: r.row_number,
    fields: JSON.parse(r.fields) as Record<string, unknown>,
    extra: r.extra ? (JSON.parse(r.extra) as Record<string, string>) : {},
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
  return { records, next: results.length > limit ? records[records.length - 1].id : null };
}

export async function countJobRecords(intake: Db, jobId: string): Promise<number> {
  return (await intake.prepare("SELECT count(*) AS c FROM staged_records WHERE job_id = ?").bind(jobId).first<{ c: number }>())?.c ?? 0;
}

// While the legal basis for personal data is unreviewed (L3), admin views and exports of staged
// records show contact values masked: enough to see that a value exists and its type, not the value.
const PERSONAL_FIELD = /(^person\.(first_name|last_name|full_name)$)|email|phone|mobile|whatsapp/;
const PERSONAL_HEADER = /\b(owner|e-?mail|phone|mobile|whats ?app|tel)\b/i;
const DESCRIPTOR = /^(has|is)\b|\b(type|country)\b/i;

export function isPersonalColumn(col: RecordColumn): boolean {
  return col.kind === "field" ? PERSONAL_FIELD.test(col.key) && !/_type$/.test(col.key) : PERSONAL_HEADER.test(col.key) && !DESCRIPTOR.test(col.key);
}

export function maskValue(v: string): string {
  if (!v) return v;
  if (v.includes("@")) return `•••@${v.split("@").pop()!.replace(/[^.]+(?=\.)/, "•••")}`;
  const digits = v.replace(/\D/g, "");
  if (digits.length >= 7) return `•••• ••${digits.slice(-2)}`;
  return "•••• (hidden)";
}

/** Masks personal values in a record preview (validation step) before it is stored. */
export function maskPreview(fields: Record<string, unknown>, extra: Record<string, string> | null) {
  const f: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(fields)) f[k] = isPersonalColumn({ key: k, label: k, kind: "field" }) ? (Array.isArray(v) ? v.map((x) => maskValue(String(x))) : v === null || v === undefined ? v : maskValue(String(v))) : v;
  const x: Record<string, string> = {};
  for (const [k, v] of Object.entries(extra ?? {})) x[k] = isPersonalColumn({ key: k, label: k, kind: "extra" }) && v ? maskValue(v) : v;
  return { fields: f, extra: extra ? x : null };
}

/** A stored value as text: lists joined, booleans as Yes/No, emirate codes as names; personal values masked. */
export function displayValue(col: RecordColumn, r: StagedRecord): string {
  const raw = rawDisplayValue(col, r);
  return raw && isPersonalColumn(col) ? raw.split(", ").map(maskValue).join(", ") : raw;
}

function rawDisplayValue(col: RecordColumn, r: StagedRecord): string {
  const v = col.kind === "extra" ? r.extra[col.key] : r.fields[col.key];
  if (v === undefined || v === null) return "";
  if (Array.isArray(v)) return v.join(", ");
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (col.key.endsWith(".emirate") && typeof v === "string") return emirateName(v);
  return String(v);
}

/**
 * One CSV cell, safe to open in Excel or Google Sheets: values starting with
 * = + - @ (or a tab / carriage return) get a leading apostrophe so they're shown
 * as text and never run as formulas (CSV injection).
 */
export function csvSafe(value: string): string {
  const v = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export const recordsCsvHeader = (cols: RecordColumn[]) => ["Row in file", ...cols.map((c) => (c.kind === "extra" ? `${c.label} (extra)` : c.label))].map(csvSafe).join(",") + "\n";

export const recordCsvLine = (cols: RecordColumn[], r: StagedRecord) => [String(r.rowNumber), ...cols.map((c) => displayValue(c, r))].map(csvSafe).join(",") + "\n";
