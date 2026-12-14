// Database backups: SQL dumps of each D1 database copied into PRIVATE R2.
//
// Layer 1 is D1 Time Travel (automatic, 30 days on Workers Paid, restore to any
// minute). These files are layer 2: point-in-time copies with history, row counts
// and checksums, kept for a configurable number of days, and proven restorable by
// restore drills (drill.ts). They live in the same Cloudflare account, so they are
// not an off-platform copy; an admin can download any backup to keep one.

import { auditStatement } from "../audit/log";
import { newId, nowIso, type Db } from "../db/types";
import type { D1Api } from "./d1-api";
import { InsertCounter } from "./dump";
import { ALWAYS_KEEP, type BackupSettings } from "./settings";

export const DATABASES = ["core", "b2b", "local", "identity"] as const;
export type DatabaseName = (typeof DATABASES)[number];
/** Every environment has these. The identity database (ADR-0009) is backed up where it exists. */
export const REQUIRED_DATABASES = ["core", "b2b", "local"] as const satisfies readonly DatabaseName[];
export const DATABASE_LABELS: Record<DatabaseName, string> = { core: "Core (platform)", b2b: "B2B Intelligence", local: "Local Business Intelligence", identity: "Global identity" };

export type BackupStatus = "running" | "succeeded" | "failed" | "expired";
export type BackupRun = {
  id: string;
  database: DatabaseName;
  trigger: "scheduled" | "manual";
  status: BackupStatus;
  startedAt: string;
  finishedAt: string | null;
  r2Key: string | null;
  sizeBytes: number | null;
  sha256: string | null;
  tables: Record<string, number> | null;
  error: string | null;
  createdBy: string;
};

type Row = {
  id: string;
  database: DatabaseName;
  trigger: BackupRun["trigger"];
  status: BackupStatus;
  started_at: string;
  finished_at: string | null;
  r2_key: string | null;
  size_bytes: number | null;
  sha256: string | null;
  tables: string | null;
  error: string | null;
  created_by: string;
};

const fromRow = (r: Row): BackupRun => ({
  id: r.id,
  database: r.database,
  trigger: r.trigger,
  status: r.status,
  startedAt: r.started_at,
  finishedAt: r.finished_at,
  r2Key: r.r2_key,
  sizeBytes: r.size_bytes,
  sha256: r.sha256,
  tables: r.tables ? (JSON.parse(r.tables) as Record<string, number>) : null,
  error: r.error,
  createdBy: r.created_by,
});

// ── Storage and hashing seams (Workers in production, Node in tests) ──────────

export interface BackupBucket {
  put(key: string, value: ReadableStream | Uint8Array | string, options?: { httpMetadata?: { contentType?: string } }): Promise<unknown>;
  get(key: string): Promise<{ body: ReadableStream<Uint8Array>; size: number } | null>;
  delete(keys: string | string[]): Promise<void>;
}

export type Hasher = { update(chunk: Uint8Array): void; hex(): Promise<string> };
export type HasherFactory = (algorithm: "SHA-256" | "MD5") => Hasher;

/** Streaming hashes in Workers (crypto.DigestStream also supports MD5, needed by the D1 import API). */
export const workersHasher: HasherFactory = (algorithm) => {
  const ds = new (crypto as unknown as { DigestStream: new (a: string) => WritableStream<Uint8Array> & { digest: Promise<ArrayBuffer> } }).DigestStream(algorithm);
  const w = ds.getWriter();
  let pending: Promise<void> = Promise.resolve();
  return {
    update: (c) => {
      pending = pending.then(() => w.write(c));
    },
    hex: async () => {
      await pending;
      await w.close();
      return [...new Uint8Array(await ds.digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    },
  };
};

/** Gives R2 a body of known length (Workers' FixedLengthStream); tests may buffer instead. */
export type BodyAdapter = (stream: ReadableStream<Uint8Array>, length: number) => ReadableStream | Uint8Array | Promise<ReadableStream | Uint8Array>;

export const workersBody: BodyAdapter = (stream, length) => {
  const Fixed = (globalThis as unknown as { FixedLengthStream: new (n: number) => TransformStream<Uint8Array, Uint8Array> }).FixedLengthStream;
  const fixed = new Fixed(length);
  void stream.pipeTo(fixed.writable).catch(() => undefined);
  return fixed.readable;
};

// ── Runs ──────────────────────────────────────────────────────────────────────

export async function createRun(core: Db, database: DatabaseName, trigger: BackupRun["trigger"], actor: string): Promise<string> {
  const id = newId();
  await core
    .prepare("INSERT INTO backup_runs (id, database, trigger, status, started_at, created_by) VALUES (?, ?, ?, 'running', ?, ?)")
    .bind(id, database, trigger, nowIso(), actor)
    .run();
  return id;
}

export async function getRun(core: Db, id: string): Promise<BackupRun | null> {
  const r = await core.prepare("SELECT * FROM backup_runs WHERE id = ?").bind(id).first<Row>();
  return r ? fromRow(r) : null;
}

export async function listRuns(core: Db, limit = 100): Promise<BackupRun[]> {
  const { results } = await core.prepare("SELECT * FROM backup_runs ORDER BY started_at DESC, id DESC LIMIT ?").bind(limit).all<Row>();
  return results.map(fromRow);
}

export async function markSucceeded(core: Db, id: string, r: { r2Key: string; sizeBytes: number; sha256: string; tables: Record<string, number> }) {
  const at = nowIso();
  await core.batch([
    core
      .prepare("UPDATE backup_runs SET status = 'succeeded', finished_at = ?, r2_key = ?, size_bytes = ?, sha256 = ?, tables = ?, error = NULL WHERE id = ?")
      .bind(at, r.r2Key, r.sizeBytes, r.sha256, JSON.stringify(r.tables), id),
    auditStatement(core, { actor: "system", action: "backup.succeeded", targetType: "backup", targetId: id, detail: { sizeBytes: r.sizeBytes } }, at),
  ]);
}

export async function markFailed(core: Db, id: string, error: string) {
  const at = nowIso();
  await core.batch([
    core.prepare("UPDATE backup_runs SET status = 'failed', finished_at = ?, error = ? WHERE id = ? AND status = 'running'").bind(at, error.slice(0, 1000), id),
    auditStatement(core, { actor: "system", action: "backup.failed", targetType: "backup", targetId: id }, at),
  ]);
}

export const backupKey = (env: string, database: DatabaseName, startedAt: string, id: string) =>
  `backups/${env}/${database}/${startedAt.slice(0, 10)}/${startedAt.replace(/[:.]/g, "-")}-${id.slice(0, 8)}.sql`;

// ── Export and copy ───────────────────────────────────────────────────────────

/**
 * Runs a D1 export to completion and returns the dump's signed download URL.
 * The export must be polled continuously or Cloudflare cancels it, and the
 * database can't serve queries while it runs (hence nightly scheduling).
 */
export async function exportDatabase(api: D1Api, databaseId: string, opts: { sleep?: (ms: number) => Promise<void>; intervalMs?: number; timeoutMs?: number } = {}): Promise<string> {
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const deadline = Date.now() + (opts.timeoutMs ?? 14 * 60_000);
  let r = await api.exportStep(databaseId);
  while (r.status === "active") {
    if (Date.now() > deadline) throw new Error("The export took longer than 14 minutes.");
    await sleep(opts.intervalMs ?? 2000);
    r = await api.exportStep(databaseId, r.bookmark);
  }
  if (r.status === "error" || !r.signedUrl) throw new Error(`Export failed: ${r.error ?? "no download link returned"}`);
  return r.signedUrl;
}

/**
 * Streams the dump from its signed URL into R2 while computing its SHA-256 and
 * counting rows per table. One pass, never fully in memory.
 */
export async function copyDump(
  deps: { fetchFn: typeof fetch; bucket: BackupBucket; hasher: HasherFactory; body: BodyAdapter },
  url: string,
  key: string,
): Promise<{ sizeBytes: number; sha256: string; tables: Record<string, number> }> {
  const { fetchFn } = deps; // never call as deps.fetchFn(): Workers' fetch throws "Illegal invocation" when `this` isn't global
  const res = await fetchFn(url);
  if (!res.ok || !res.body) throw new Error(`Downloading the export failed (HTTP ${res.status}).`);
  const length = Number(res.headers.get("content-length"));
  if (!Number.isInteger(length) || length <= 0) throw new Error("The export download has no size.");

  const [toStore, toRead] = res.body.tee();
  const sha = deps.hasher("SHA-256");
  const counter = new InsertCounter();
  let size = 0;
  const read = (async () => {
    const reader = toRead.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      sha.update(value);
      counter.push(decoder.decode(value, { stream: true }));
    }
    counter.push(decoder.decode());
  })();
  await Promise.all([deps.bucket.put(key, await deps.body(toStore, length), { httpMetadata: { contentType: "application/sql" } }), read]);
  if (size !== length) throw new Error(`The export download was incomplete (${size} of ${length} bytes).`);
  return { sizeBytes: size, sha256: await sha.hex(), tables: counter.end() };
}

// ── Retention ─────────────────────────────────────────────────────────────────

/**
 * Deletes backup files older than the retention period, but always keeps the
 * newest ALWAYS_KEEP successful backups of each database. Rows stay as history.
 */
export async function applyRetention(core: Db, bucket: BackupBucket, settings: BackupSettings, now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - settings.retentionDays * 86_400_000).toISOString();
  let expired = 0;
  for (const db of DATABASES) {
    const { results } = await core
      .prepare("SELECT id, r2_key, started_at FROM backup_runs WHERE database = ? AND status = 'succeeded' ORDER BY started_at DESC")
      .bind(db)
      .all<{ id: string; r2_key: string | null; started_at: string }>();
    for (const r of results.slice(ALWAYS_KEEP)) {
      if (r.started_at >= cutoff) continue;
      if (r.r2_key) await bucket.delete(r.r2_key);
      await core.prepare("UPDATE backup_runs SET status = 'expired' WHERE id = ?").bind(r.id).run();
      expired++;
    }
  }
  return expired;
}

// ── Alerts ────────────────────────────────────────────────────────────────────

export async function recentFailures(core: Db, sinceIso: string): Promise<BackupRun[]> {
  const { results } = await core.prepare("SELECT * FROM backup_runs WHERE status = 'failed' AND started_at >= ? ORDER BY started_at DESC").bind(sinceIso).all<Row>();
  return results.map(fromRow);
}

export function failureEmail(env: string, failures: BackupRun[], adminUrl: string) {
  const lines = failures.map((f) => `${DATABASE_LABELS[f.database]}: ${f.error ?? "unknown error"}`);
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  return {
    subject: `UAEGTM ${env}: ${failures.length} database backup${failures.length === 1 ? "" : "s"} failed`,
    text: `These backups failed:\n\n${lines.join("\n")}\n\nDetails: ${adminUrl}\n\nD1 Time Travel still allows restoring to any minute of the last 30 days.`,
    html: `<p>These backups failed:</p><ul>${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul><p><a href="${esc(adminUrl)}">Open Backup management</a></p><p>D1 Time Travel still allows restoring to any minute of the last 30 days.</p>`,
  };
}
