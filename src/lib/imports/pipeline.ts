// Server-side processing of an import, one chunk at a time (run by ImportWorkflow).
//
// Two runs per job:
//   validate → dry run: cleans and checks every row, counts duplicates exactly,
//              builds the profiling report, preview and error report. Writes no records.
//   import   → writes staged (unpublished) records, using the same rules.
//
// Exactly-once: a chunk's records and its checkpoint are written in ONE D1 batch
// (a transaction). A retried chunk re-reads the checkpoint, so it never applies twice.
// Chunks always end on a row boundary, even with quoted line breaks.

import type { Db, DbStatement } from "../db/types";
import { suppressedIdentifiers, type Identifier, type PrivacyCtx } from "../privacy/suppression";
import { nowIso } from "../db/types";
import type { Product } from "../data-sources/model";
import { CsvStreamParser } from "./csv-stream";
import type { FileMapping } from "./mapping";
import { contentHash, transformRow, type Warning } from "./transform";
import { isPersonalColumn, maskPreview, maskValue } from "./records";

export type Run = "validate" | "import";
export const CHUNK_BYTES = 1024 * 1024; // 1 MiB of CSV per step
const MAX_CHUNK_BYTES = 32 * 1024 * 1024; // a single row may not exceed this
const PREVIEW_ROWS = 20;
const JSON_PARAM_BUDGET = 700_000; // keep each JSON parameter well under D1's 2 MB value limit

export interface PipelineBucket {
  get(key: string, options?: { range?: { offset: number; length: number } }): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
  put(key: string, value: string | Uint8Array, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  list(options: { prefix: string; cursor?: string }): Promise<{ objects: Array<{ key: string }>; truncated: boolean; cursor?: string }>;
  delete(keys: string | string[]): Promise<void>;
}

export type PlanFile = { id: string; name: string; r2Key: string; size: number; headers: string[]; mapping: FileMapping; delimiter?: string };
/** synthetic: a synthetic source, whose fictional contacts use reserved test domains on purpose (C-49, C-158). */
export type Plan = { jobId: string; sourceId: string; product: Product; run: Run; files: PlanFile[]; synthetic?: boolean };

export type Counts = {
  rows: number;
  emptyRows: number;
  rejected: number;
  valid: number;
  /** Same record twice in this job. */
  duplicates: number;
  /** Would be (validate) / were (import) new records for this source. */
  created: number;
  /** Already exist for this source with different content: updated on import. */
  updated: number;
  /** Already exist with identical content: nothing to change. */
  unchanged: number;
  suppressed: number;
  parseErrors: number;
  warnings: number;
  rejectReasons: Record<string, number>;
  /** Problems per field: "person.phone:invalid_phone" → n. */
  problems: Record<string, number>;
  /** Valid values per field among valid rows. */
  filled: Record<string, number>;
  extraFilled: number;
};

export const emptyCounts = (): Counts => ({
  rows: 0, emptyRows: 0, rejected: 0, valid: 0, duplicates: 0, created: 0, updated: 0, unchanged: 0, suppressed: 0,
  parseErrors: 0, warnings: 0, rejectReasons: {}, problems: {}, filled: {}, extraFilled: 0,
});

const bump = (o: Record<string, number>, k: string, n = 1) => (o[k] = (o[k] ?? 0) + n);

// ── Reading a chunk ───────────────────────────────────────────────────────────

const utf8Length = (s: string) => new TextEncoder().encode(s).length;

/**
 * Reads bytes from `offset` and decodes them, cut at the last line break (so no
 * multi-byte character is split). A UTF-8 BOM at the start of the file is skipped.
 */
async function readChunk(bucket: PipelineBucket, file: Pick<PlanFile, "r2Key" | "size">, offset: number, length: number) {
  const end = Math.min(file.size, offset + length);
  const obj = await bucket.get(file.r2Key, { range: { offset, length: end - offset } });
  if (!obj) throw new Error("The stored file is missing.");
  let bytes = new Uint8Array(await obj.arrayBuffer());
  const final = end >= file.size;
  if (!final) {
    let cut = bytes.lastIndexOf(0x0a);
    if (cut < 0) cut = bytes.lastIndexOf(0x0d);
    bytes = bytes.subarray(0, cut + 1); // empty when the chunk has no line break at all
  }
  const bom = offset === 0 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  return { text: new TextDecoder().decode(bytes.subarray(bom)), final, bytes: bytes.length, bom };
}

/** Splits decoded chunk text into complete rows; returns rows and bytes consumed. */
export function rowsFromText(text: string, delimiter: string, final: boolean): { rows: string[][]; usedChars: number; errors: number } {
  const p = new CsvStreamParser(delimiter);
  const rows = p.push(text);
  if (final) return { rows: [...rows, ...p.end()], usedChars: text.length, errors: p.errors };
  return { rows, usedChars: p.lastRowEnd, errors: p.errors };
}

export async function readRows(bucket: PipelineBucket, file: Pick<PlanFile, "r2Key" | "size">, offset: number, delimiter: string, chunkBytes = CHUNK_BYTES) {
  for (let size = chunkBytes; ; size *= 2) {
    const c = await readChunk(bucket, file, offset, size);
    const r = c.text ? rowsFromText(c.text, delimiter, c.final) : { rows: [], usedChars: 0, errors: 0 };
    if (r.rows.length === 0 && !c.final) {
      // No complete row yet (a very long row, or a quote spanning the chunk): read a bigger piece.
      if (size >= MAX_CHUNK_BYTES) throw new Error("A row is larger than 32 MB, or a quote is never closed.");
      continue;
    }
    const used = r.usedChars === c.text.length ? c.bytes : c.bom + utf8Length(c.text.slice(0, r.usedChars));
    const next = c.final && r.usedChars === c.text.length ? file.size : offset + used;
    return { rows: r.rows, nextOffset: next, done: next >= file.size, parseErrors: r.errors };
  }
}

// ── Checkpoints ───────────────────────────────────────────────────────────────

type CheckpointRow = { next_offset: number; rows_done: number; chunks_done: number; counts: string; done: number };

export async function getCheckpoint(intake: Db, jobId: string, run: Run, fileId: string) {
  const r = await intake
    .prepare("SELECT next_offset, rows_done, chunks_done, counts, done FROM import_checkpoints WHERE job_id = ? AND run = ? AND file_id = ?")
    .bind(jobId, run, fileId)
    .first<CheckpointRow>();
  return r ? { nextOffset: r.next_offset, rowsDone: r.rows_done, chunksDone: r.chunks_done, counts: JSON.parse(r.counts) as Counts, done: r.done === 1 } : null;
}

/**
 * Advances a checkpoint, but only from the chunk count this attempt started from.
 * If another attempt already committed the chunk, chunks_done becomes NULL, the
 * NOT NULL constraint fails and D1 rolls back the WHOLE batch: nothing is applied twice.
 */
const checkpointStatement = (intake: Db, a: { jobId: string; run: Run; fileId: string; expectChunks: number; nextOffset: number; rowsDone: number; counts: Counts; done: boolean }) =>
  intake
    .prepare(
      `INSERT INTO import_checkpoints (job_id, run, file_id, next_offset, rows_done, chunks_done, counts, done, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?9 + 1, ?6, ?7, ?8)
       ON CONFLICT (job_id, run, file_id) DO UPDATE SET next_offset = excluded.next_offset, rows_done = excluded.rows_done,
         chunks_done = CASE WHEN chunks_done = ?9 THEN chunks_done + 1 ELSE NULL END,
         counts = excluded.counts, done = excluded.done, updated_at = excluded.updated_at`,
    )
    .bind(a.jobId, a.run, a.fileId, a.nextOffset, a.rowsDone, JSON.stringify(a.counts), a.done ? 1 : 0, nowIso(), a.expectChunks);

const isStaleCheckpoint = (e: unknown) => /NOT NULL constraint failed: import_checkpoints\.chunks_done/.test(e instanceof Error ? e.message : String(e));

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Splits items into JSON arrays that each stay under the parameter budget. */
export function jsonGroups<T>(items: T[]): string[] {
  const out: string[] = [];
  let group: string[] = [];
  let size = 2;
  for (const item of items) {
    const s = JSON.stringify(item);
    if (group.length && size + s.length + 1 > JSON_PARAM_BUDGET) {
      out.push(`[${group.join(",")}]`);
      group = [];
      size = 2;
    }
    group.push(s);
    size += s.length + 1;
  }
  if (group.length) out.push(`[${group.join(",")}]`);
  return out;
}

const IDENT_KINDS = new Set(["email", "phone", "linkedin"]);

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const ERROR_REPORT_HEADER = "File,Row,Column,Field,Problem,Details,Value\n";

const PROBLEM_TEXT: Record<string, string> = {
  invalid_email: "Not a valid email address",
  placeholder_email: "Placeholder or test email address",
  invalid_phone: "Not a valid phone number",
  scientific_notation: "Number damaged by Excel (scientific notation); digits are lost",
  invalid_url: "Not a valid web address",
  invalid_number: "Not a number",
  invalid_boolean: "Not yes/no",
  invalid_date: "Not a valid date",
  out_of_range: "Out of range",
  unknown_emirate: "Not one of the seven emirates",
  too_long: "Longer than 2,000 characters",
};
export const problemText = (p: string) => PROBLEM_TEXT[p] ?? p;

export const reportPrefix = (jobId: string, run: Run) => `reports/${jobId}/${run}/`;

// ── Processing one chunk ──────────────────────────────────────────────────────

export type ChunkResult = { done: boolean; rows: number };

export async function processChunk(
  plan: Plan,
  file: PlanFile,
  deps: { core: Db; intake: Db; bucket: PipelineBucket; privacy: PrivacyCtx; chunkBytes?: number },
): Promise<ChunkResult> {
  const { core, intake, bucket } = deps;
  const cp = await getCheckpoint(intake, plan.jobId, plan.run, file.id);
  if (cp?.done) return { done: true, rows: cp.rowsDone };
  const offset = cp?.nextOffset ?? 0;
  const counts = cp?.counts ?? emptyCounts();
  const chunkIndex = cp?.chunksDone ?? 0;

  const read = await readRows(bucket, file, offset, file.delimiter ?? ",", deps.chunkBytes);
  let rows = read.rows;
  let rowNumber = cp?.rowsDone ?? 0;
  if (offset === 0) {
    const header = rows[0] ?? [];
    if (header.length !== file.headers.length || header.some((h, i) => h !== file.headers[i]))
      throw new Error(`${file.name}: the stored file's header row doesn't match its analysis. Re-upload the file.`);
    rows = rows.slice(1);
  }
  counts.parseErrors += read.parseErrors;

  type Good = { row: number; key: string; fields: Record<string, unknown>; extra: Record<string, string> | null; dims: Record<string, string>; contacts: Array<{ kind: string; value: string }> };
  const good: Good[] = [];
  const errorLines: string[] = [];
  const preview: { records: unknown[]; rejected: unknown[] } = { records: [], rejected: [] };
  // Personal values are masked in the error report while the legal basis is unreviewed (L3).
  const warn = (row: number, w: Warning) => {
    const shown = isPersonalColumn({ key: w.field, label: w.field, kind: "field" }) || isPersonalColumn({ key: w.header, label: w.header, kind: "extra" }) ? maskValue(w.value) : w.value;
    errorLines.push([file.name, row, w.header, w.field, "Warning", problemText(w.problem), shown].map(csvCell).join(","));
  };

  for (const r of rows) {
    rowNumber++;
    counts.rows++;
    const t = transformRow(plan.product, file.mapping, r, { synthetic: !!plan.synthetic });
    if (!t) {
      counts.emptyRows++;
      continue;
    }
    for (const w of t.warnings) {
      counts.warnings++;
      bump(counts.problems, `${w.field}:${w.problem}`);
      warn(rowNumber, w);
    }
    if (!t.ok) {
      counts.rejected++;
      bump(counts.rejectReasons, t.code);
      errorLines.push([file.name, rowNumber, "", "", "Rejected", t.message, ""].map(csvCell).join(","));
      if (preview.rejected.length < PREVIEW_ROWS) preview.rejected.push({ row: rowNumber, reason: t.message, values: Object.fromEntries(file.mapping.columns.slice(0, 8).map((c) => [c.header, isPersonalColumn({ key: c.header, label: c.header, kind: "extra" }) || (c.action === "map" && isPersonalColumn({ key: c.target, label: c.target, kind: "field" })) ? maskValue(r[c.index] ?? "") : (r[c.index] ?? "")])) });
      continue;
    }
    const contacts = Object.entries(t.contacts).filter((e): e is [string, string] => typeof e[1] === "string").map(([kind, value]) => ({ kind, value }));
    good.push({ row: rowNumber, key: t.key, fields: t.fields, extra: t.extra, dims: t.dims, contacts });
  }

  // Global suppression list (every workspace, every source): a removed person is never re-imported.
  const suppressed = await suppressedIdentifiers(deps.privacy, good.flatMap((g) => g.contacts.filter((c): c is Identifier => IDENT_KINDS.has(c.kind))));
  const kept: Good[] = [];
  for (const g of good) {
    if (g.contacts.some((c) => suppressed.has(`${c.kind}:${c.value}`))) counts.suppressed++;
    else kept.push(g);
  }

  // Existing records of this source with the same keys.
  const existing = new Map<string, { job_id: string; content_hash: string }>();
  for (const group of jsonGroups([...new Set(kept.map((g) => g.key))])) {
    const { results } = await intake
      .prepare("SELECT record_key, job_id, content_hash FROM staged_records WHERE source_id = ? AND record_key IN (SELECT value FROM json_each(?))")
      .bind(plan.sourceId, group)
      .all<{ record_key: string; job_id: string; content_hash: string }>();
    for (const r of results) existing.set(r.record_key, r);
  }

  const statements: DbStatement[] = [];
  const seen = new Set<string>();

  if (plan.run === "validate") {
    const seenBefore = new Set<string>();
    for (const group of jsonGroups([...new Set(kept.map((g) => g.key))])) {
      const { results } = await intake
        .prepare("SELECT record_key FROM job_keys WHERE job_id = ? AND record_key IN (SELECT value FROM json_each(?))")
        .bind(plan.jobId, group)
        .all<{ record_key: string }>();
      for (const r of results) seenBefore.add(r.record_key);
    }
    const dimCounts = new Map<string, number>();
    const newKeys: string[] = [];
    for (const g of kept) {
      if (seenBefore.has(g.key) || seen.has(g.key)) {
        counts.duplicates++;
        continue;
      }
      seen.add(g.key);
      newKeys.push(g.key);
      counts.valid++;
      const ex = existing.get(g.key);
      if (!ex) counts.created++;
      else if (ex.content_hash === (await contentHash(g.fields, g.extra))) counts.unchanged++;
      else counts.updated++;
      for (const k of Object.keys(g.fields)) if (!k.endsWith("_match")) bump(counts.filled, k);
      if (g.extra) counts.extraFilled++;
      for (const [dim, value] of Object.entries(g.dims)) dimCounts.set(JSON.stringify([dim, value]), (dimCounts.get(JSON.stringify([dim, value])) ?? 0) + 1);
      if (preview.records.length < PREVIEW_ROWS) preview.records.push({ row: g.row, ...maskPreview(g.fields, g.extra) });
    }
    for (const group of jsonGroups(newKeys))
      statements.push(intake.prepare("INSERT OR IGNORE INTO job_keys (job_id, record_key) SELECT ?, value FROM json_each(?)").bind(plan.jobId, group));
    const dims = [...dimCounts.entries()].map(([k, n]) => [...(JSON.parse(k) as [string, string]), n]);
    for (const group of jsonGroups(dims))
      statements.push(
        intake
          .prepare(
            `INSERT INTO job_value_counts (job_id, dim, value, n)
             SELECT ?, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?) WHERE true
             ON CONFLICT (job_id, dim, value) DO UPDATE SET n = n + excluded.n`,
          )
          .bind(plan.jobId, group),
      );
  } else {
    const writes: Array<Record<string, unknown>> = [];
    const at = nowIso();
    for (const g of kept) {
      const ex = existing.get(g.key);
      if (seen.has(g.key) || ex?.job_id === plan.jobId) {
        counts.duplicates++;
        continue;
      }
      seen.add(g.key);
      counts.valid++;
      const hash = await contentHash(g.fields, g.extra);
      if (ex && ex.content_hash === hash) {
        counts.unchanged++;
        continue;
      }
      if (ex) counts.updated++;
      else counts.created++;
      writes.push({ k: g.key, f: JSON.stringify(g.fields), x: g.extra ? JSON.stringify(g.extra) : null, h: hash, r: g.row });
    }
    for (const group of jsonGroups(writes))
      statements.push(
        intake
          .prepare(
            `INSERT INTO staged_records (source_id, record_key, first_job_id, job_id, file_id, row_number, fields, extra, content_hash, created_at, updated_at)
             SELECT ?1, json_extract(value, '$.k'), ?2, ?2, ?3, json_extract(value, '$.r'), json_extract(value, '$.f'), json_extract(value, '$.x'), json_extract(value, '$.h'), ?4, ?4
             FROM json_each(?5) WHERE true
             ON CONFLICT (source_id, record_key) DO UPDATE SET job_id = excluded.job_id, file_id = excluded.file_id, row_number = excluded.row_number,
               fields = excluded.fields, extra = excluded.extra, content_hash = excluded.content_hash, updated_at = excluded.updated_at`,
          )
          .bind(plan.sourceId, plan.jobId, file.id, at, group),
      );
  }

  // Side files first (idempotent overwrites), then the transactional batch.
  if (errorLines.length) await bucket.put(`${reportPrefix(plan.jobId, plan.run)}${file.id}/${String(chunkIndex).padStart(6, "0")}.csv`, errorLines.join("\n") + "\n", { httpMetadata: { contentType: "text/csv" } });
  if (plan.run === "validate" && offset === 0)
    await bucket.put(`${reportPrefix(plan.jobId, "validate")}${file.id}/preview.json`, JSON.stringify(preview), { httpMetadata: { contentType: "application/json" } });

  statements.unshift(
    checkpointStatement(intake, { jobId: plan.jobId, run: plan.run, fileId: file.id, expectChunks: chunkIndex, nextOffset: read.nextOffset, rowsDone: rowNumber, counts, done: read.done }),
  );
  try {
    await intake.batch(statements);
  } catch (e) {
    if (!isStaleCheckpoint(e)) throw e;
    // Another attempt already committed this chunk; this one was rolled back entirely.
    const now = await getCheckpoint(intake, plan.jobId, plan.run, file.id);
    return { done: now?.done ?? false, rows: now?.rowsDone ?? rowNumber };
  }

  await core
    .prepare("UPDATE import_jobs SET progress = ? WHERE id = ?")
    .bind(JSON.stringify({ run: plan.run, fileId: file.id, rowsDone: rowNumber, bytesDone: read.nextOffset, bytesTotal: file.size, updatedAt: nowIso() }), plan.jobId)
    .run();
  return { done: read.done, rows: rowNumber };
}
