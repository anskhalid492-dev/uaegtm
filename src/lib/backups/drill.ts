// Restore drills: proof that a backup file actually restores.
//
// A drill empties the dedicated drill database (RESTORE_DRILL_DB, never a live
// one), imports the backup's SQL through the D1 import API, then compares every
// table's row count with the counts recorded from the backup file itself.

import { auditStatement } from "../audit/log";
import { newId, nowIso, type Db } from "../db/types";
import { getRun, type BackupBucket, type HasherFactory } from "./backup";
import type { D1Api, ImportPoll } from "./d1-api";
import { isInternalTable } from "./dump";

export type DrillStatus = "running" | "passed" | "failed";
export type DrillDetail = Record<string, { expected: number; actual: number | null }>;
export type RestoreDrill = {
  id: string;
  backupId: string;
  status: DrillStatus;
  startedAt: string;
  finishedAt: string | null;
  detail: DrillDetail | null;
  error: string | null;
  createdBy: string;
};

type Row = { id: string; backup_id: string; status: DrillStatus; started_at: string; finished_at: string | null; detail: string | null; error: string | null; created_by: string };
const fromRow = (r: Row): RestoreDrill => ({
  id: r.id,
  backupId: r.backup_id,
  status: r.status,
  startedAt: r.started_at,
  finishedAt: r.finished_at,
  detail: r.detail ? (JSON.parse(r.detail) as DrillDetail) : null,
  error: r.error,
  createdBy: r.created_by,
});

export async function listDrills(core: Db, limit = 50): Promise<RestoreDrill[]> {
  const { results } = await core.prepare("SELECT * FROM restore_drills ORDER BY started_at DESC LIMIT ?").bind(limit).all<Row>();
  return results.map(fromRow);
}

export async function createDrill(core: Db, backupId: string, actor: { email: string; ip?: string | null }): Promise<{ ok: true; id: string } | { ok: false; status: 404 | 409; error: string }> {
  const b = await getRun(core, backupId);
  if (!b) return { ok: false, status: 404, error: "Backup not found." };
  if (b.status !== "succeeded" || !b.r2Key || !b.tables) return { ok: false, status: 409, error: "Only an available, successful backup can be drilled." };
  const running = await core.prepare("SELECT 1 AS x FROM restore_drills WHERE status = 'running'").first();
  if (running) return { ok: false, status: 409, error: "A restore drill is already running." };
  const id = newId();
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO restore_drills (id, backup_id, status, started_at, created_by) VALUES (?, ?, 'running', ?, ?)").bind(id, backupId, at, actor.email),
    auditStatement(core, { actor: actor.email, action: "backup.drill_started", targetType: "backup", targetId: backupId, ip: actor.ip, detail: { drillId: id } }, at),
  ]);
  return { ok: true, id };
}

/**
 * Empties the RESTORE-DRILL database (never a live one: the workflow passes only cfg.drill.db, whose id
 * backupConfig() refuses to match any live database) so the import starts from nothing.
 *
 * A restored copy brings its own triggers along, including the protective ones (e.g. core's
 * `last_owner` rule). With foreign keys on, DROP TABLE first deletes the table's rows, and those
 * deletes cascade into child tables, where the copied triggers fire and abort the cleanup
 * (SQLITE_CONSTRAINT_TRIGGER, release audit 2026-12-21). So the copy's triggers and views are dropped
 * first, then its tables, in one batch. Live databases and their migrations are untouched.
 */
export async function emptyDatabase(db: Db): Promise<number> {
  const list = async () =>
    (
      await db
        .prepare("SELECT type, name FROM sqlite_master WHERE type IN ('trigger', 'view', 'table') AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'")
        .all<{ type: "trigger" | "view" | "table"; name: string }>()
    ).results;
  const objects = await list();
  const q = (n: string) => `"${n.replace(/"/g, '""')}"`;
  const of = (type: string) => objects.filter((o) => o.type === type).map((o) => o.name);
  if (objects.length === 0) return 0;
  // Drop referencing tables before the tables they point to: with foreign keys on, dropping a child
  // after its parent fails ("no such table"). Cycles (rare) fall back to the remaining order.
  const remaining = new Set(of("table"));
  const parents = new Map<string, string[]>();
  for (const t of remaining) {
    const { results } = await db.prepare(`SELECT "table" AS parent FROM pragma_foreign_key_list(?)`).bind(t).all<{ parent: string }>();
    parents.set(t, results.map((r) => r.parent).filter((p) => p !== t));
  }
  const tables: string[] = [];
  while (remaining.size) {
    const leaves = [...remaining].filter((t) => ![...remaining].some((o) => o !== t && parents.get(o)?.includes(t)));
    const next = leaves.length ? leaves : [...remaining];
    for (const t of next) {
      tables.push(t);
      remaining.delete(t);
    }
  }
  await db.batch([
    db.prepare("PRAGMA defer_foreign_keys = true"),
    ...of("trigger").map((n) => db.prepare(`DROP TRIGGER IF EXISTS ${q(n)}`)),
    ...of("view").map((n) => db.prepare(`DROP VIEW IF EXISTS ${q(n)}`)),
    ...tables.map((n) => db.prepare(`DROP TABLE IF EXISTS ${q(n)}`)),
  ]);
  const left = await list();
  if (left.length) throw new Error(`The drill database still has ${left.length} object(s) after emptying.`);
  return tables.length;
}

/**
 * Hashes the stored backup (MD5, required by the import API), uploads it, starts the import.
 * If Cloudflare already holds a valid file with exactly this MD5 for the drill database (the same
 * backup drilled again), it skips the upload and has already started importing that copy.
 */
export async function startImport(
  deps: { api: D1Api; bucket: BackupBucket; hasher: HasherFactory; fetchFn: typeof fetch },
  drillDatabaseId: string,
  r2Key: string,
): Promise<ImportPoll> {
  const first = await deps.bucket.get(r2Key);
  if (!first) throw new Error("The backup file is missing from storage.");
  const md5 = deps.hasher("MD5");
  const reader = first.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    md5.update(value);
  }
  const etag = await md5.hex();

  const init = await deps.api.importInit(drillDatabaseId, etag);
  if (init.kind === "already_uploaded") return init.first;
  const { uploadUrl, filename } = init;
  const second = await deps.bucket.get(r2Key);
  if (!second) throw new Error("The backup file is missing from storage.");
  const { fetchFn } = deps; // see copyDump: never call as a method
  const put = await fetchFn(uploadUrl, { method: "PUT", body: second.body, headers: { "Content-Length": String(second.size) }, duplex: "half" } as RequestInit);
  if (!put.ok) throw new Error(`Uploading the backup for import failed (HTTP ${put.status}).`);
  const returned = put.headers.get("etag")?.replace(/"/g, "");
  if (returned && returned !== etag) throw new Error("The uploaded file's checksum doesn't match the backup.");
  return deps.api.importIngest(drillDatabaseId, etag, filename);
}

export async function waitForImport(api: D1Api, drillDatabaseId: string, first: ImportPoll, opts: { sleep?: (ms: number) => Promise<void>; timeoutMs?: number } = {}) {
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const deadline = Date.now() + (opts.timeoutMs ?? 14 * 60_000);
  let r = first;
  while (r.status === "active") {
    if (!r.bookmark) throw new Error("The import gave no progress bookmark.");
    if (Date.now() > deadline) throw new Error("The import took longer than 14 minutes.");
    await sleep(2000);
    r = await api.importPoll(drillDatabaseId, r.bookmark);
  }
  if (r.status === "error") throw new Error(`Import failed: ${r.error ?? "unknown error"}`);
  return r;
}

/**
 * Compares the drill database's row counts with the backup's own counts, and checks that every
 * restored reference still points at a row (PRAGMA foreign_key_check). Both must hold to pass.
 */
export async function verifyCounts(db: Db, expected: Record<string, number>): Promise<{ passed: boolean; detail: DrillDetail; brokenReferences: number }> {
  const detail: DrillDetail = {};
  let passed = true;
  for (const [table, n] of Object.entries(expected)) {
    if (isInternalTable(table)) continue;
    let actual: number | null = null;
    try {
      actual = (await db.prepare(`SELECT count(*) AS c FROM "${table.replace(/"/g, '""')}"`).first<{ c: number }>())?.c ?? 0;
    } catch {
      actual = null; // table missing after restore
    }
    detail[table] = { expected: n, actual };
    if (actual !== n) passed = false;
  }
  const brokenReferences = (await db.prepare("PRAGMA foreign_key_check").all()).results.length;
  if (brokenReferences > 0) passed = false;
  return { passed, detail, brokenReferences };
}

export async function finishDrill(core: Db, id: string, r: { passed: boolean; detail?: DrillDetail; error?: string }) {
  const at = nowIso();
  await core.batch([
    core
      .prepare("UPDATE restore_drills SET status = ?, finished_at = ?, detail = ?, error = ? WHERE id = ? AND status = 'running'")
      .bind(r.passed ? "passed" : "failed", at, r.detail ? JSON.stringify(r.detail) : null, r.error?.slice(0, 1000) ?? null, id),
    auditStatement(core, { actor: "system", action: r.passed ? "backup.drill_passed" : "backup.drill_failed", targetType: "restore_drill", targetId: id }, at),
  ]);
}
