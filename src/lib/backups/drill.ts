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

/** At most this many rows per cleanup call (also bounded by size, below). */
export const DRILL_CLEANUP_CHUNK_ROWS = 500;
/** Cleanup pacing. D1 limits work per call and per rolling 10 s window ("D1 DB is overloaded"). */
export const CLEANUP_LIMITS = {
  /** Estimated bytes one call may touch (rows × estimated row cost). */
  chunkBytes: 512 * 1024,
  /** Estimated bytes all calls together may touch per rolling 10 s window. */
  windowBytes: 8 * 1024 * 1024,
  windowMs: 10_000,
  /** Overloaded/reset answers handled in one run before giving up (the workflow step then retries later). */
  maxOverloads: 8,
  minChunkBytes: 16 * 1024,
  minWindowBytes: 256 * 1024,
} as const;
/** D1's answers when work must slow down: a call ran too long, or too much work in a 10 s window. */
const D1_OVERLOAD = /overloaded|too many resources|exceeded its CPU time limit|storage operation exceeded timeout|was reset/i;

const q = (n: string) => `"${n.replace(/"/g, '""')}"`;
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export type CleanupStats = { tables: number; rows: number; calls: number; overloads: number; waitedMs: number };
export type CleanupOptions = {
  chunkRows?: number;
  chunkBytes?: number;
  windowBytes?: number;
  maxOverloads?: number;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
};

/**
 * Keeps cleanup within D1's limits: each call touches at most `chunkBytes` (estimated), all calls
 * together at most `windowBytes` per rolling window (pausing when the next call would exceed it), and
 * an overloaded/reset answer waits a full window, then halves both. Bounded by `maxOverloads`.
 */
class Pacer {
  chunkBytes: number;
  windowBytes: number;
  private spent: Array<{ at: number; bytes: number }> = [];
  constructor(
    private readonly o: Required<Omit<CleanupOptions, "chunkRows">>,
    readonly stats: CleanupStats,
  ) {
    this.chunkBytes = o.chunkBytes;
    this.windowBytes = o.windowBytes;
  }
  private async wait(ms: number) {
    await this.o.sleep(ms);
    this.stats.waitedMs += ms;
  }
  /** Waits until the rolling window has room for a call touching `bytes`. */
  async before(bytes: number) {
    for (;;) {
      const t = this.o.now();
      this.spent = this.spent.filter((s) => t - s.at < CLEANUP_LIMITS.windowMs);
      const used = this.spent.reduce((a, s) => a + s.bytes, 0);
      if (this.spent.length === 0 || used + bytes <= this.windowBytes) return;
      await this.wait(Math.max(50, CLEANUP_LIMITS.windowMs - (t - this.spent[0].at) + 50));
    }
  }
  record(bytes: number) {
    this.spent.push({ at: this.o.now(), bytes });
  }
  /** D1 said slow down: false once the bound is reached; otherwise waits out a window and halves. */
  async overloaded(): Promise<boolean> {
    this.stats.overloads++;
    if (this.stats.overloads > this.o.maxOverloads) return false;
    // Never below the floor, and never above what was configured (a floor must not raise a small setting).
    this.chunkBytes = Math.max(Math.min(CLEANUP_LIMITS.minChunkBytes, this.o.chunkBytes), Math.floor(this.chunkBytes / 2));
    this.windowBytes = Math.max(Math.min(CLEANUP_LIMITS.minWindowBytes, this.o.windowBytes), Math.floor(this.windowBytes / 2));
    this.spent = [];
    await this.wait(CLEANUP_LIMITS.windowMs + 1000);
    return true;
  }
}

/**
 * Empties the restore-drill database before a restore. Only ever called with the drill database
 * (`RESTORE_DRILL_DB`, which backupConfig() refuses if it equals any live database id); never with a
 * live database. Nothing here changes how live databases behave: it only removes the *copies* of
 * triggers, views and tables that an earlier drill restored into the drill database.
 *
 * Incremental and paced, so neither one call nor one 10 s window has to absorb a whole large restore
 * (staging 2026-12-21: a 43 MB B2B restore hit D1's per-call CPU limit in one call, then the
 * per-window "overloaded" limit with unpaced 500-row chunks):
 *  1. drop the copied triggers and views (a restored core's `last_owner` trigger would otherwise
 *     refuse the deletes), in one small call;
 *  2. take tables children-first (a table that references another goes before it);
 *  3. for each table, clear self/cyclic references that block deletes (nullable columns only), delete
 *     its rows in size-bounded chunks, paced by the Pacer, then drop the now-empty table on its own.
 * Every call commits on its own, so an interrupted cleanup leaves a consistent, smaller database and
 * a retry simply continues. If references can't be cleared that way (a NOT NULL cycle), the tables
 * still left are dropped together.
 */
export async function emptyDrillDatabase(db: Db, opts: CleanupOptions = {}): Promise<CleanupStats> {
  const stats: CleanupStats = { tables: 0, rows: 0, calls: 0, overloads: 0, waitedMs: 0 };
  const pacer = new Pacer(
    {
      chunkBytes: opts.chunkBytes ?? CLEANUP_LIMITS.chunkBytes,
      windowBytes: opts.windowBytes ?? CLEANUP_LIMITS.windowBytes,
      maxOverloads: opts.maxOverloads ?? CLEANUP_LIMITS.maxOverloads,
      sleep: opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms))),
      now: opts.now ?? Date.now,
    },
    stats,
  );
  const maxRows = Math.max(1, opts.chunkRows ?? DRILL_CLEANUP_CHUNK_ROWS);
  const list = async () =>
    (
      await db
        .prepare("SELECT type, name, sql FROM sqlite_master WHERE type IN ('trigger', 'view', 'table') AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'")
        .all<{ type: "trigger" | "view" | "table"; name: string; sql: string | null }>()
    ).results;
  const objects = await list();
  if (objects.length === 0) return stats;
  const of = (type: string) => objects.filter((o) => o.type === type);

  /** One paced call; overloaded/reset answers wait, shrink and retry within the bound. */
  const call = async <T,>(size: number | (() => number), run: () => Promise<T>): Promise<T> => {
    for (;;) {
      const bytes = typeof size === "function" ? size() : size; // recomputed after every slow-down
      await pacer.before(bytes);
      try {
        const r = await run();
        stats.calls++;
        pacer.record(bytes);
        return r;
      } catch (e) {
        if (D1_OVERLOAD.test(msg(e)) && (await pacer.overloaded())) continue;
        throw e;
      }
    }
  };

  const ddl = [...of("trigger").map((o) => `DROP TRIGGER IF EXISTS ${q(o.name)}`), ...of("view").map((o) => `DROP VIEW IF EXISTS ${q(o.name)}`)];
  if (ddl.length) await call(1024, () => db.batch(ddl.map((sql) => db.prepare(sql))));

  const tables = await childrenFirst(db, of("table").map((o) => o.name));
  const withoutRowid = new Set(of("table").filter((o) => /\)\s*WITHOUT\s+ROWID\s*;?\s*$/i.test(o.sql ?? "")).map((o) => o.name));
  const ctx: TableCtx = { db, call, pacer, maxRows, withoutRowid, stats, costs: new Map() };
  for (let i = 0; i < tables.length; i++) {
    const table = tables[i];
    const later = tables.slice(i);
    try {
      await clearTable(ctx, table, later);
      await call(4096, () => db.prepare(`DROP TABLE IF EXISTS ${q(table)}`).run());
      stats.tables++;
    } catch (e) {
      if (!/FOREIGN KEY constraint failed/i.test(msg(e))) throw e; // limits etc.: the step's retry resumes
      // A reference cycle that can't be cleared row by row: drop the rest together (deferred checks).
      await call(pacer.windowBytes, () => db.batch([db.prepare("PRAGMA defer_foreign_keys = true"), ...later.map((t) => db.prepare(`DROP TABLE IF EXISTS ${q(t)}`))]));
      stats.tables += later.length;
      break;
    }
  }
  const left = await list();
  if (left.length) throw new Error(`The drill database still has ${left.length} object(s) after emptying.`);
  return stats;
}

/** As emptyDrillDatabase(), returning the number of tables dropped. */
export async function emptyDatabase(db: Db, opts: CleanupOptions = {}): Promise<number> {
  return (await emptyDrillDatabase(db, opts)).tables;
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

type TableCtx = {
  db: Db;
  call: <T>(size: number | (() => number), run: () => Promise<T>) => Promise<T>;
  pacer: Pacer;
  maxRows: number;
  withoutRowid: Set<string>;
  stats: CleanupStats;
  costs: Map<string, number>;
};

/**
 * Estimated bytes touched per row: average stored size of a sample of rows, doubled for indexes and
 * page overhead. An estimate only; D1's overloaded answer is the backstop.
 */
async function rowCost(ctx: TableCtx, t: string): Promise<number> {
  const known = ctx.costs.get(t);
  if (known) return known;
  const { results: cols } = await ctx.db.prepare("SELECT name FROM pragma_table_info(?)").bind(t).all<{ name: string }>();
  const expr = cols.length ? cols.map((c) => `coalesce(length(CAST(${q(c.name)} AS BLOB)), 0)`).join(" + ") : "0";
  const r = await ctx.call(64 * 1024, () => ctx.db.prepare(`SELECT avg(${expr}) AS b FROM (SELECT * FROM ${q(t)} LIMIT 100)`).first<{ b: number | null }>());
  const cost = Math.max(64, Math.ceil(((r?.b ?? 0) + 32) * 2));
  ctx.costs.set(t, cost);
  return cost;
}

/** Repeats a size-bounded, paced statement until it changes no rows. */
async function inChunks(ctx: TableCtx, cost: number, step: (rows: number) => Promise<number>, countRows: boolean) {
  for (;;) {
    let rows = 1;
    const size = () => {
      rows = Math.max(1, Math.min(ctx.maxRows, Math.floor(ctx.pacer.chunkBytes / cost)));
      return rows * cost;
    };
    const changed = await ctx.call(size, () => step(rows));
    if (countRows) ctx.stats.rows += changed;
    if (changed === 0) return;
  }
}

async function clearTable(ctx: TableCtx, table: string, later: string[]) {
  const { db } = ctx;
  const keyOf = async (t: string) => {
    if (!ctx.withoutRowid.has(t)) return ["rowid"];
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
    const { results: info } = await db.prepare('SELECT name, "notnull" AS nn FROM pragma_table_info(?)').bind(other).all<{ name: string; nn: number }>();
    const cols = await keyOf(other);
    const cost = await rowCost(ctx, other);
    for (const f of singleColumn) {
      if (info.find((c) => c.name === f.col)?.nn) continue; // NOT NULL: handled by the cycle fallback
      try {
        await inChunks(ctx, cost, async (n) => changes(await db.prepare(`UPDATE ${q(other)} SET ${q(f.col)} = NULL WHERE ${pick(cols, other, ` WHERE ${q(f.col)} IS NOT NULL`, n)}`).run()), false);
      } catch (e) {
        // The copy's own CHECK refuses NULL here: leave it; a blocked delete falls back to the cycle drop.
        if (!/CHECK constraint failed/i.test(msg(e))) throw e;
      }
    }
  }

  const cols = await keyOf(table);
  const cost = await rowCost(ctx, table);
  await inChunks(ctx, cost, async (n) => changes(await db.prepare(`DELETE FROM ${q(table)} WHERE ${pick(cols, table, "", n)}`).run()), true);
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
