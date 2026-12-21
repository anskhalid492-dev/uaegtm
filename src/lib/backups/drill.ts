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

/** Rows deleted per call when emptying the drill database; halved when D1 reports a time limit. */
export const DRILL_CLEANUP_CHUNK_ROWS = 500;
const MIN_CHUNK_ROWS = 10;
/** D1's messages when one call ran too long (CPU or storage) and the database was reset (rolled back). */
const D1_RESET = /exceeded its CPU time limit|storage operation exceeded timeout|was reset/i;

const q = (n: string) => `"${n.replace(/"/g, '""')}"`;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Empties the restore-drill database before a restore. Only ever called with the drill database
 * (`RESTORE_DRILL_DB`, which backupConfig() refuses if it equals any live database id); never with a
 * live database. Nothing here changes how live databases behave: it only removes the *copies* of
 * triggers, views and tables that an earlier drill restored into the drill database.
 *
 * Incremental, so no single D1 call has to delete a whole large restore (a 43 MB B2B restore in one
 * call exceeded D1's per-call CPU limit on staging, 2026-12-21):
 *  1. drop the copied triggers and views (a restored core's `last_owner` trigger would otherwise
 *     refuse the deletes), in one small call;
 *  2. take tables children-first (a table that references another goes before it);
 *  3. for each table, clear self/cyclic references that block deletes (nullable columns only, in
 *     chunks), delete its rows in chunks of at most `chunkRows` (halved when D1 reports a time limit),
 *     then drop the now-empty table in its own call.
 * Every call commits on its own, so an interrupted cleanup leaves a consistent, smaller database and
 * a retry simply continues. If references can't be cleared that way (a NOT NULL cycle), the tables
 * still left are dropped together, as before.
 * Returns the number of tables dropped.
 */
export async function emptyDatabase(db: Db, opts: { chunkRows?: number } = {}): Promise<number> {
  const list = async () =>
    (
      await db
        .prepare("SELECT type, name, sql FROM sqlite_master WHERE type IN ('trigger', 'view', 'table') AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'")
        .all<{ type: "trigger" | "view" | "table"; name: string; sql: string | null }>()
    ).results;
  const objects = await list();
  if (objects.length === 0) return 0;
  const of = (type: string) => objects.filter((o) => o.type === type);

  const ddl = [...of("trigger").map((o) => `DROP TRIGGER IF EXISTS ${q(o.name)}`), ...of("view").map((o) => `DROP VIEW IF EXISTS ${q(o.name)}`)];
  if (ddl.length) await db.batch(ddl.map((sql) => db.prepare(sql)));

  const tables = await childrenFirst(db, of("table").map((o) => o.name));
  const withoutRowid = new Set(of("table").filter((o) => /\)\s*WITHOUT\s+ROWID\s*;?\s*$/i.test(o.sql ?? "")).map((o) => o.name));
  let chunk = Math.max(MIN_CHUNK_ROWS, opts.chunkRows ?? DRILL_CLEANUP_CHUNK_ROWS);
  for (let i = 0; i < tables.length; i++) {
    const table = tables[i];
    const later = tables.slice(i);
    try {
      chunk = await clearTable(db, table, later, withoutRowid, chunk);
      await db.prepare(`DROP TABLE IF EXISTS ${q(table)}`).run();
    } catch (e) {
      if (!/FOREIGN KEY constraint failed/i.test(msg(e))) throw e; // time limits etc.: the retry resumes
      // A reference cycle that can't be cleared row by row: drop the rest together (deferred checks).
      await db.batch([db.prepare("PRAGMA defer_foreign_keys = true"), ...later.map((t) => db.prepare(`DROP TABLE IF EXISTS ${q(t)}`))]);
      break;
    }
  }
  const left = await list();
  if (left.length) throw new Error(`The drill database still has ${left.length} object(s) after emptying.`);
  return tables.length;
}

/** Referencing tables before the tables they point to. Cycles (rare) fall back to the remaining order. */
async function childrenFirst(db: Db, names: string[]): Promise<string[]> {
  const remaining = new Set(names);
  const parents = new Map<string, string[]>();
  for (const t of remaining) {
    const { results } = await db.prepare(`SELECT "table" AS parent FROM pragma_foreign_key_list(?)`).bind(t).all<{ parent: string }>();
    parents.set(t, results.map((r) => r.parent).filter((p) => p !== t));
  }
  const order: string[] = [];
  while (remaining.size) {
    const leaves = [...remaining].filter((t) => ![...remaining].some((o) => o !== t && parents.get(o)?.includes(t)));
    for (const t of leaves.length ? leaves : [...remaining]) {
      order.push(t);
      remaining.delete(t);
    }
  }
  return order;
}

/** Runs `step(chunk)` until it changes no rows; halves the chunk when D1 reports a time limit. */
async function inChunks(chunk: number, step: (n: number) => Promise<number>): Promise<number> {
  for (;;) {
    let changed: number;
    try {
      changed = await step(chunk);
    } catch (e) {
      if (D1_RESET.test(msg(e)) && chunk > MIN_CHUNK_ROWS) {
        chunk = Math.max(MIN_CHUNK_ROWS, Math.floor(chunk / 2));
        continue;
      }
      throw e;
    }
    if (changed === 0) return chunk;
  }
}

async function clearTable(db: Db, table: string, later: string[], withoutRowid: Set<string>, chunk: number): Promise<number> {
  const keyOf = async (t: string) => {
    if (!withoutRowid.has(t)) return ["rowid"];
    const { results } = await db.prepare("SELECT name FROM pragma_table_info(?) WHERE pk > 0 ORDER BY pk").bind(t).all<{ name: string }>();
    return results.map((r) => q(r.name));
  };
  const pick = (cols: string[], t: string, where: string, n: number) =>
    `${cols.length === 1 ? cols[0] : `(${cols.join(", ")})`} IN (SELECT ${cols.join(", ")} FROM ${q(t)}${where} LIMIT ${n})`;
  const changes = (r: { meta: { changes?: number } }) => r.meta.changes ?? 0;

  // References into this table from itself or a table not yet cleared (cycles): set nullable ones to
  // NULL first, so deleting a row never orphans another. Children-first order leaves none otherwise.
  for (const other of later) {
    const { results: fks } = await db
      .prepare(`SELECT id, "from" AS col FROM pragma_foreign_key_list(?) WHERE "table" = ?`)
      .bind(other, table)
      .all<{ id: number; col: string }>();
    const singleColumn = fks.filter((f) => fks.filter((g) => g.id === f.id).length === 1);
    if (!singleColumn.length) continue;
    const { results: info } = await db.prepare("SELECT name, \"notnull\" AS nn FROM pragma_table_info(?)").bind(other).all<{ name: string; nn: number }>();
    const cols = await keyOf(other);
    for (const f of singleColumn) {
      if (info.find((c) => c.name === f.col)?.nn) continue; // NOT NULL: handled by the cycle fallback
      try {
        chunk = await inChunks(chunk, async (n) =>
          changes(await db.prepare(`UPDATE ${q(other)} SET ${q(f.col)} = NULL WHERE ${pick(cols, other, ` WHERE ${q(f.col)} IS NOT NULL`, n)}`).run()),
        );
      } catch (e) {
        // The copy's own CHECK refuses NULL here: leave it; a blocked delete falls back to the cycle drop.
        if (!/CHECK constraint failed/i.test(msg(e))) throw e;
      }
    }
  }

  const cols = await keyOf(table);
  return inChunks(chunk, async (n) => changes(await db.prepare(`DELETE FROM ${q(table)} WHERE ${pick(cols, table, "", n)}`).run()));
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
