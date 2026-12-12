// Chunked, resumable uploads of import files into PRIVATE R2 storage.
//
// The browser sends a file in fixed-size parts (R2 multipart upload). Each part
// is checked against its exact expected size; finishing checks every part is
// present and the stored size matches what was declared. Files are never served
// from a public URL. Incomplete multipart uploads are cleaned up by R2 after 7 days.

import { auditStatement } from "../audit/log";
import { newId, nowIso, type Db } from "../db/types";
import { transitionJob } from "./repo";

export const PART_SIZE = 10 * 1024 * 1024; // 10 MiB (R2 minimum is 5 MiB for all but the last part)
export const MAX_CSV_BYTES = 1024 * 1024 * 1024; // 1 GiB (founder-approved limit)
export const MAX_XLSX_BYTES = 100 * 1024 * 1024; // 100 MiB (browser conversion limit)
export const MAX_FILES_PER_JOB = 20;

export type FileFormat = "csv" | "xlsx";
export type FileKind = "original" | "converted";

// Minimal R2 surface, so the logic is testable without Cloudflare.
export interface MultipartLike {
  uploadPart(partNumber: number, value: ReadableStream | ArrayBuffer | Uint8Array): Promise<{ partNumber: number; etag: string }>;
  complete(parts: Array<{ partNumber: number; etag: string }>): Promise<unknown>;
  abort(): Promise<void>;
}
export interface BucketLike {
  createMultipartUpload(key: string, options?: { httpMetadata?: { contentType?: string } }): Promise<{ uploadId: string }>;
  resumeMultipartUpload(key: string, uploadId: string): MultipartLike;
  head(key: string): Promise<{ size: number } | null>;
  delete(key: string): Promise<void>;
}

type Actor = { email: string; ip?: string | null };

export type FileRow = {
  id: string;
  job_id: string;
  kind: FileKind;
  derived_from: string | null;
  format: FileFormat;
  r2_key: string;
  original_name: string;
  size_bytes: number;
  sha256: string | null;
  status: "uploading" | "uploaded" | "failed" | "cancelled";
  upload_id: string | null;
  part_size: number | null;
  analysis: string | null;
};

export const partCount = (size: number, partSize = PART_SIZE) => Math.max(1, Math.ceil(size / partSize));

export function expectedPartSize(size: number, partNumber: number, partSize = PART_SIZE): number {
  const n = partCount(size, partSize);
  if (partNumber < 1 || partNumber > n) return -1;
  return partNumber < n ? partSize : size - (n - 1) * partSize;
}

export type NewFileInput = { name: string; size: number; kind: FileKind; derivedFrom?: string | null; contentType?: string | null };

/** Validates a file the admin wants to upload. Returns its format, or an error message. */
export function checkNewFile(input: unknown): { ok: true; value: NewFileInput & { format: FileFormat } } | { ok: false; error: string } {
  const r = (input ?? {}) as Record<string, unknown>;
  const name = typeof r.name === "string" ? r.name.trim() : "";
  if (!name || name.length > 255 || /[\u0000-\u001f]/.test(name)) return { ok: false, error: "The file name is missing or invalid." };
  const ext = name.toLowerCase().split(".").pop();
  const format: FileFormat | null = ext === "csv" ? "csv" : ext === "xlsx" ? "xlsx" : null;
  if (!format) return { ok: false, error: "Only .csv and .xlsx files can be imported for now. Save other formats as CSV first." };

  const size = r.size;
  if (typeof size !== "number" || !Number.isInteger(size) || size <= 0) return { ok: false, error: "The file is empty." };
  const max = format === "xlsx" ? MAX_XLSX_BYTES : MAX_CSV_BYTES;
  if (size > max)
    return {
      ok: false,
      error: format === "xlsx" ? "Excel files can be up to 100 MB. Save this one as CSV in Excel and upload the CSV." : "CSV files can be up to 1 GB.",
    };

  const kind = r.kind === "converted" ? "converted" : r.kind === "original" ? "original" : null;
  if (!kind) return { ok: false, error: "Invalid file kind." };
  if (kind === "converted" && (format !== "csv" || typeof r.derivedFrom !== "string")) return { ok: false, error: "A converted file must be a CSV made from an uploaded Excel file." };

  const contentType = typeof r.contentType === "string" && r.contentType.length <= 200 ? r.contentType : null;
  return { ok: true, value: { name, size, kind, derivedFrom: kind === "converted" ? (r.derivedFrom as string) : null, contentType, format } };
}

export type UploadError = { ok: false; status: 400 | 404 | 409; error: string };

async function jobInfo(db: Db, jobId: string) {
  return db.prepare("SELECT id, status, version FROM import_jobs WHERE id = ?").bind(jobId).first<{ id: string; status: string; version: number }>();
}

export async function getFileRow(db: Db, jobId: string, fileId: string): Promise<FileRow | null> {
  return db.prepare("SELECT * FROM import_files WHERE id = ? AND job_id = ?").bind(fileId, jobId).first<FileRow>();
}

export async function listFileRows(db: Db, jobId: string): Promise<FileRow[]> {
  const { results } = await db.prepare("SELECT * FROM import_files WHERE job_id = ? ORDER BY created_at, id").bind(jobId).all<FileRow>();
  return results;
}

/** Registers a file on a draft job and opens a multipart upload for it. */
export async function startFileUpload(
  db: Db,
  bucket: BucketLike,
  jobId: string,
  input: NewFileInput & { format: FileFormat },
  actor: Actor,
): Promise<{ ok: true; fileId: string; partSize: number; parts: number } | UploadError> {
  const job = await jobInfo(db, jobId);
  if (!job) return { ok: false, status: 404, error: "Import job not found." };
  if (job.status !== "draft") return { ok: false, status: 409, error: "Files can only be added before analysis starts." };

  const files = (await listFileRows(db, jobId)).filter((f) => f.status !== "cancelled");
  if (files.length >= MAX_FILES_PER_JOB) return { ok: false, status: 400, error: `A job can have at most ${MAX_FILES_PER_JOB} files.` };

  if (input.kind === "converted") {
    const parent = files.find((f) => f.id === input.derivedFrom);
    if (!parent || parent.kind !== "original" || parent.format !== "xlsx")
      return { ok: false, status: 400, error: "A converted CSV must belong to an Excel file in this job." };
    if (files.some((f) => f.derived_from === parent.id)) return { ok: false, status: 409, error: "This Excel file already has a converted CSV." };
  }

  const id = newId();
  const key = `imports/${jobId}/${id}/${input.kind}.${input.format}`;
  const contentType = input.format === "csv" ? "text/csv" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const { uploadId } = await bucket.createMultipartUpload(key, { httpMetadata: { contentType } });
  const at = nowIso();

  await db.batch([
    db
      .prepare(
        `INSERT INTO import_files (id, job_id, kind, derived_from, format, r2_key, original_name, size_bytes, content_type, status, upload_id, part_size, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'uploading', ?, ?, ?)`,
      )
      .bind(id, jobId, input.kind, input.derivedFrom ?? null, input.format, key, input.name, input.size, input.contentType ?? null, uploadId, PART_SIZE, at),
    auditStatement(db, { actor: actor.email, action: "import_file.upload_started", targetType: "import_job", targetId: jobId, ip: actor.ip, detail: { fileId: id, kind: input.kind, format: input.format, sizeBytes: input.size } }, at),
  ]);
  return { ok: true, fileId: id, partSize: PART_SIZE, parts: partCount(input.size) };
}

/** Part numbers already stored (for resuming an interrupted upload). */
export async function uploadedParts(db: Db, fileId: string): Promise<number[]> {
  const { results } = await db.prepare("SELECT part_number FROM import_file_parts WHERE file_id = ? ORDER BY part_number").bind(fileId).all<{ part_number: number }>();
  return results.map((r) => r.part_number);
}

/** Stores one part. `declaredLength` comes from Content-Length and must match exactly. */
export async function uploadPart(
  db: Db,
  bucket: BucketLike,
  jobId: string,
  fileId: string,
  partNumber: number,
  body: ReadableStream | ArrayBuffer | Uint8Array,
  declaredLength: number,
): Promise<{ ok: true } | UploadError> {
  const file = await getFileRow(db, jobId, fileId);
  if (!file) return { ok: false, status: 404, error: "File not found." };
  if (file.status !== "uploading" || !file.upload_id || !file.part_size) return { ok: false, status: 409, error: "This file isn't being uploaded." };
  const expected = expectedPartSize(file.size_bytes, partNumber, file.part_size);
  if (expected < 0) return { ok: false, status: 400, error: "Invalid part number." };
  if (declaredLength !== expected) return { ok: false, status: 400, error: `Part ${partNumber} must be exactly ${expected} bytes.` };

  const part = await bucket.resumeMultipartUpload(file.r2_key, file.upload_id).uploadPart(partNumber, body);
  await db
    .prepare(
      `INSERT INTO import_file_parts (file_id, part_number, etag, size_bytes, uploaded_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (file_id, part_number) DO UPDATE SET etag = excluded.etag, size_bytes = excluded.size_bytes, uploaded_at = excluded.uploaded_at`,
    )
    .bind(fileId, partNumber, part.etag, expected, nowIso())
    .run();
  return { ok: true };
}

const isSha256 = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);

/** Finishes a multipart upload once every part is stored, then verifies the stored size. */
export async function completeUpload(
  db: Db,
  bucket: BucketLike,
  jobId: string,
  fileId: string,
  sha256: unknown,
  actor: Actor,
): Promise<{ ok: true } | UploadError> {
  if (!isSha256(sha256)) return { ok: false, status: 400, error: "Missing or invalid SHA-256 checksum." };
  const file = await getFileRow(db, jobId, fileId);
  if (!file) return { ok: false, status: 404, error: "File not found." };
  if (file.status === "uploaded") return { ok: true }; // already done (repeated request)
  if (file.status !== "uploading" || !file.upload_id || !file.part_size) return { ok: false, status: 409, error: "This file isn't being uploaded." };

  const { results } = await db
    .prepare("SELECT part_number, etag FROM import_file_parts WHERE file_id = ? ORDER BY part_number")
    .bind(fileId)
    .all<{ part_number: number; etag: string }>();
  const n = partCount(file.size_bytes, file.part_size);
  if (results.length !== n || results.some((p, i) => p.part_number !== i + 1))
    return { ok: false, status: 409, error: `Only ${results.length} of ${n} parts have arrived. Retry the upload to send the rest.` };

  await bucket.resumeMultipartUpload(file.r2_key, file.upload_id).complete(results.map((p) => ({ partNumber: p.part_number, etag: p.etag })));
  const stored = await bucket.head(file.r2_key);
  const at = nowIso();
  if (!stored || stored.size !== file.size_bytes) {
    await bucket.delete(file.r2_key);
    await db.prepare("UPDATE import_files SET status = 'failed', upload_id = NULL WHERE id = ?").bind(fileId).run();
    return { ok: false, status: 409, error: "The stored file's size doesn't match. It was removed; upload it again." };
  }

  await db.batch([
    db.prepare("UPDATE import_files SET status = 'uploaded', sha256 = ?, upload_id = NULL, uploaded_at = ? WHERE id = ? AND status = 'uploading'").bind(sha256, at, fileId),
    db.prepare("DELETE FROM import_file_parts WHERE file_id = ?").bind(fileId),
    auditStatement(db, { actor: actor.email, action: "import_file.uploaded", targetType: "import_job", targetId: jobId, ip: actor.ip, detail: { fileId, sizeBytes: file.size_bytes } }, at),
  ]);
  return { ok: true };
}

/** Cancels an upload or removes an uploaded file (and its converted CSV) while the job is a draft. */
export async function removeFile(db: Db, bucket: BucketLike, jobId: string, fileId: string, actor: Actor): Promise<{ ok: true } | UploadError> {
  const job = await jobInfo(db, jobId);
  if (!job) return { ok: false, status: 404, error: "Import job not found." };
  if (job.status !== "draft") return { ok: false, status: 409, error: "Files can only be removed before analysis starts." };
  const all = await listFileRows(db, jobId);
  const file = all.find((f) => f.id === fileId);
  if (!file) return { ok: false, status: 404, error: "File not found." };
  const targets = [file, ...all.filter((f) => f.derived_from === file.id)].filter((f) => f.status !== "cancelled");
  await discardStorage(bucket, targets);
  const at = nowIso();
  await db.batch([
    ...targets.flatMap((f) => [
      db.prepare("UPDATE import_files SET status = 'cancelled', upload_id = NULL WHERE id = ?").bind(f.id),
      db.prepare("DELETE FROM import_file_parts WHERE file_id = ?").bind(f.id),
    ]),
    auditStatement(db, { actor: actor.email, action: "import_file.removed", targetType: "import_job", targetId: jobId, ip: actor.ip, detail: { fileIds: targets.map((t) => t.id) } }, at),
  ]);
  return { ok: true };
}

async function discardStorage(bucket: BucketLike, files: FileRow[]) {
  for (const f of files) {
    if (f.status === "uploading" && f.upload_id) await bucket.resumeMultipartUpload(f.r2_key, f.upload_id).abort().catch(() => undefined);
    else if (f.status === "uploaded") await bucket.delete(f.r2_key);
  }
}

/**
 * The admin is done adding files: draft → uploaded. Needs at least one file, nothing
 * still uploading, and every Excel file accompanied by its converted CSV.
 */
export async function finishUploads(db: Db, jobId: string, actor: Actor, expectedVersion?: number) {
  const files = (await listFileRows(db, jobId)).filter((f) => f.status !== "cancelled" && f.status !== "failed");
  if (files.length === 0) return { ok: false as const, status: 400 as const, error: "Upload at least one file first." };
  if (files.some((f) => f.status === "uploading")) return { ok: false as const, status: 409 as const, error: "Some files are still uploading." };
  const missingCsv = files.filter((f) => f.format === "xlsx" && !files.some((c) => c.derived_from === f.id));
  if (missingCsv.length) return { ok: false as const, status: 409 as const, error: `${missingCsv[0].original_name} hasn't been converted to CSV yet.` };
  const res = await transitionJob(db, { jobId, to: "uploaded", actor, expectedVersion });
  return res.ok ? { ok: true as const } : { ok: false as const, status: 409 as const, error: "The job has changed. Reload the page." };
}

/**
 * Cancels a whole job. Before any records were written, uploads are aborted and
 * stored files deleted. Once an import has started, the files are kept: staged
 * records point at them and imports must stay repeatable from the raw files.
 */
export async function cancelJob(db: Db, bucket: BucketLike, jobId: string, actor: Actor, reason?: string) {
  const job = await jobInfo(db, jobId);
  const recordsWritten = job?.status === "processing" || job?.status === "failed";
  const files = (await listFileRows(db, jobId)).filter((f) => f.status === "uploading" || (!recordsWritten && f.status === "uploaded"));
  const res = await transitionJob(db, { jobId, to: "cancelled", actor, reason: reason ?? (recordsWritten ? "Cancelled by an admin during the import" : "Cancelled by an admin") });
  if (!res.ok) return { ok: false as const, status: res.reason === "not_found" ? (404 as const) : (409 as const), error: "This job can't be cancelled now." };
  await discardStorage(bucket, files);
  await db.batch(files.map((f) => db.prepare("UPDATE import_files SET status = 'cancelled', upload_id = NULL WHERE id = ?").bind(f.id)));
  return { ok: true as const };
}
