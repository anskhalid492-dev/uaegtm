// Import jobs: creation, status changes and reads.
//
// Every status change is a compare-and-set on (id, version): if two workers, a
// duplicate queue delivery or two admins try to move the same job, exactly one
// wins and the others get `conflict`. The history row and audit row are written
// in the same transaction, guarded by the operation id, so they exist only when
// the change itself happened.

import { auditStatement } from "../audit/log";
import { newId, nowIso, type Db } from "../db/types";
import type { Product } from "../data-sources/model";
import { canTransition, isFinal, type ImportStatus } from "./state";

export type ImportJob = {
  id: string;
  sourceId: string;
  sourceName: string;
  product: Product;
  status: ImportStatus;
  statusReason: string | null;
  version: number;
  rowsTotal: number | null;
  rowsProcessed: number | null;
  rowsRejected: number | null;
  rowsDuplicate: number | null;
  rowsUpdated: number | null;
  rowsSkipped: number | null;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
};

export type ImportJobEvent = {
  id: number;
  at: string;
  fromStatus: ImportStatus | null;
  toStatus: ImportStatus;
  actor: string;
  detail: Record<string, unknown> | null;
};

export type ImportFile = {
  id: string;
  originalName: string;
  sizeBytes: number;
  contentType: string | null;
  sha256: string | null;
  status: "pending" | "uploaded" | "failed";
  createdAt: string;
};

type JobRow = {
  id: string;
  source_id: string;
  source_name: string;
  product: Product;
  status: ImportStatus;
  status_reason: string | null;
  version: number;
  rows_total: number | null;
  rows_processed: number | null;
  rows_rejected: number | null;
  rows_duplicate: number | null;
  rows_updated: number | null;
  rows_skipped: number | null;
  created_at: string;
  created_by: string;
  updated_at: string;
  started_at: string | null;
  finished_at: string | null;
};

const fromRow = (r: JobRow): ImportJob => ({
  id: r.id,
  sourceId: r.source_id,
  sourceName: r.source_name,
  product: r.product,
  status: r.status,
  statusReason: r.status_reason,
  version: r.version,
  rowsTotal: r.rows_total,
  rowsProcessed: r.rows_processed,
  rowsRejected: r.rows_rejected,
  rowsDuplicate: r.rows_duplicate,
  rowsUpdated: r.rows_updated,
  rowsSkipped: r.rows_skipped,
  createdAt: r.created_at,
  createdBy: r.created_by,
  updatedAt: r.updated_at,
  startedAt: r.started_at,
  finishedAt: r.finished_at,
});

const SELECT_JOB = `SELECT j.*, s.name AS source_name FROM import_jobs j JOIN data_sources s ON s.id = j.source_id`;

export async function getJob(db: Db, id: string): Promise<ImportJob | null> {
  const r = await db.prepare(`${SELECT_JOB} WHERE j.id = ?`).bind(id).first<JobRow>();
  return r ? fromRow(r) : null;
}

export const JOBS_PAGE_SIZE = 50;

export type JobFilter = { status?: string; sourceId?: string; product?: string };

/** Newest first. `before` = the `createdAt|id` cursor of the last row on the previous page. Filters are optional. */
export async function listJobs(
  db: Db,
  opts: { before?: string; limit?: number } & JobFilter = {},
): Promise<{ jobs: ImportJob[]; nextBefore: string | null }> {
  const limit = Math.min(Math.max(opts.limit ?? JOBS_PAGE_SIZE, 1), 200);
  const [at, id] = opts.before?.split("|") ?? [];
  const where: string[] = [];
  const args: unknown[] = [];
  const add = (sql: string, ...v: unknown[]) => {
    where.push(sql);
    args.push(...v);
  };
  if (opts.status) add("j.status = ?", opts.status);
  if (opts.sourceId) add("j.source_id = ?", opts.sourceId);
  if (opts.product) add("j.product = ?", opts.product);
  if (at && id) add("(j.created_at, j.id) < (?, ?)", at, id);
  const { results } = await db
    .prepare(`${SELECT_JOB}${where.length ? ` WHERE ${where.join(" AND ")}` : ""} ORDER BY j.created_at DESC, j.id DESC LIMIT ?`)
    .bind(...args, limit + 1)
    .all<JobRow>();
  const jobs = results.slice(0, limit).map(fromRow);
  const last = jobs[jobs.length - 1];
  return { jobs, nextBefore: results.length > limit && last ? `${last.createdAt}|${last.id}` : null };
}

export async function getJobEvents(db: Db, jobId: string): Promise<ImportJobEvent[]> {
  const { results } = await db
    .prepare("SELECT id, at, from_status, to_status, actor, detail FROM import_job_events WHERE job_id = ? ORDER BY id")
    .bind(jobId)
    .all<{ id: number; at: string; from_status: ImportStatus | null; to_status: ImportStatus; actor: string; detail: string | null }>();
  return results.map((r) => ({
    id: r.id,
    at: r.at,
    fromStatus: r.from_status,
    toStatus: r.to_status,
    actor: r.actor,
    detail: r.detail ? (JSON.parse(r.detail) as Record<string, unknown>) : null,
  }));
}

export async function getJobFiles(db: Db, jobId: string): Promise<ImportFile[]> {
  const { results } = await db
    .prepare("SELECT id, original_name, size_bytes, content_type, sha256, status, created_at FROM import_files WHERE job_id = ? ORDER BY created_at")
    .bind(jobId)
    .all<{ id: string; original_name: string; size_bytes: number; content_type: string | null; sha256: string | null; status: ImportFile["status"]; created_at: string }>();
  return results.map((r) => ({
    id: r.id,
    originalName: r.original_name,
    sizeBytes: r.size_bytes,
    contentType: r.content_type,
    sha256: r.sha256,
    status: r.status,
    createdAt: r.created_at,
  }));
}

type Actor = { email: string; ip?: string | null };

export type CreateJobResult = { ok: true; job: ImportJob } | { ok: false; reason: "source_not_found" | "source_archived" };

export async function createJob(db: Db, sourceId: string, actor: Actor): Promise<CreateJobResult> {
  const source = await db
    .prepare("SELECT product, status FROM data_sources WHERE id = ?")
    .bind(sourceId)
    .first<{ product: Product; status: string }>();
  if (!source) return { ok: false, reason: "source_not_found" };
  if (source.status !== "active") return { ok: false, reason: "source_archived" };

  const id = newId();
  const op = newId();
  const at = nowIso();
  await db.batch([
    db
      .prepare(
        `INSERT INTO import_jobs (id, source_id, product, status, version, op_id, created_at, created_by, updated_at)
         VALUES (?, ?, ?, 'draft', 0, ?, ?, ?, ?)`,
      )
      .bind(id, sourceId, source.product, op, at, actor.email, at),
    db
      .prepare("INSERT INTO import_job_events (job_id, at, from_status, to_status, actor, detail) VALUES (?, ?, NULL, 'draft', ?, NULL)")
      .bind(id, at, actor.email),
    auditStatement(db, { actor: actor.email, action: "import_job.created", targetType: "import_job", targetId: id, ip: actor.ip, detail: { sourceId } }, at),
  ]);
  return { ok: true, job: (await getJob(db, id))! };
}

export type TransitionResult =
  | { ok: true; job: ImportJob }
  | { ok: false; reason: "not_found" | "invalid_transition" | "conflict"; job?: ImportJob };

/**
 * Moves a job to `to` if that's a legal step from its current status.
 * Pass `expectedVersion` when acting on what a user saw (stale page → conflict).
 * Without it the current version is used, which still guarantees a single winner.
 */
export async function transitionJob(
  db: Db,
  args: { jobId: string; to: ImportStatus; actor: Actor | "system"; expectedVersion?: number; reason?: string | null },
): Promise<TransitionResult> {
  const job = await getJob(db, args.jobId);
  if (!job) return { ok: false, reason: "not_found" };
  if (args.expectedVersion !== undefined && args.expectedVersion !== job.version) return { ok: false, reason: "conflict", job };
  if (!canTransition(job.status, args.to)) return { ok: false, reason: "invalid_transition", job };

  const actor = args.actor === "system" ? "system" : args.actor.email;
  const ip = args.actor === "system" ? null : (args.actor.ip ?? null);
  const op = newId();
  const at = nowIso();
  const reason = args.reason?.slice(0, 1000) ?? null;
  // A retry (failed → ready) starts a fresh run, so the finish time is cleared.
  const finishedAt = isFinal(args.to) ? at : null;
  const detail = JSON.stringify(reason ? { reason } : {});
  const guard = "EXISTS (SELECT 1 FROM import_jobs WHERE id = ? AND op_id = ?)";

  const [update] = await db.batch([
    db
      .prepare(
        `UPDATE import_jobs SET status = ?, status_reason = ?, version = version + 1, op_id = ?, updated_at = ?,
           started_at = CASE WHEN ? = 'processing' THEN COALESCE(started_at, ?) ELSE started_at END,
           finished_at = ?
         WHERE id = ? AND version = ? AND status = ?`,
      )
      .bind(args.to, reason, op, at, args.to, at, finishedAt, job.id, job.version, job.status),
    db
      .prepare(`INSERT INTO import_job_events (job_id, at, from_status, to_status, actor, detail) SELECT ?, ?, ?, ?, ?, ? WHERE ${guard}`)
      .bind(job.id, at, job.status, args.to, actor, detail, job.id, op),
    db
      .prepare(
        `INSERT INTO admin_audit_log (at, actor, action, target_type, target_id, ip, detail)
         SELECT ?, ?, 'import_job.status_changed', 'import_job', ?, ?, ? WHERE ${guard}`,
      )
      .bind(at, actor, job.id, ip, JSON.stringify({ from: job.status, to: args.to }), job.id, op),
  ]);

  if (!update.meta.changes) return { ok: false, reason: "conflict", job: (await getJob(db, job.id)) ?? undefined };
  return { ok: true, job: (await getJob(db, job.id))! };
}
