// Restore-drill cleanup of a LARGE restore on the real D1 engine (release audit H-4, 2026-12-21).
//
// On staging, emptying the drill database after a 43 MB B2B restore in one call exceeded D1's per-call
// CPU limit ("D1 DB exceeded its CPU time limit and was reset") on every retry. emptyDatabase() now
// works incrementally: triggers/views first, then each table's rows in bounded chunks (one call each),
// then each table dropped on its own, children first. This test restores a synthetic B2B-shaped
// database of about 43 MB (B2B migrations, synthetic example values only, self-references included),
// checks no cleanup call touches more than one chunk of rows, interrupts a cleanup part-way and checks
// the retry resumes, then restores local and core (twice) into the cleared database, verifying each.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Db } from "@/lib/db/types";
import { DRILL_CLEANUP_CHUNK_ROWS, emptyDatabase, verifyCounts } from "./drill";

const ROOT = resolve(__dirname, "../../..");
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const dir = mkdtempSync(join(tmpdir(), "uaegtm-drill-large-"));
const cfg = join(dir, "wrangler.json");
writeFileSync(cfg, JSON.stringify({ name: "uaegtm-drill-large", compatibility_date: "2026-12-01", d1_databases: [{ binding: "DB", database_name: "drill", database_id: "00000000-0000-4000-8000-0000000000d2" }] }));
const exec = (...args: string[]) => execFileSync("npx", ["wrangler", "d1", "execute", "DB", ...args, "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env, stdio: "pipe", maxBuffer: 64 * 1024 * 1024 });
const migrations = (db: string, upTo: string) =>
  readdirSync(join(ROOT, "migrations", db))
    .filter((f) => f.endsWith(".sql") && f.slice(0, 4) <= upTo)
    .sort()
    .map((f) => readFileSync(join(ROOT, "migrations", db, f), "utf8"))
    .join("\n");
const restore = (db: "core" | "local" | "b2b", upTo: string, rows: string) => {
  const file = join(dir, `${db}-${upTo}-${Date.now()}.sql`);
  writeFileSync(file, `${migrations(db, upTo)}\n${rows}`);
  exec("--file", file);
};
const fixture = (db: string) => readFileSync(join(ROOT, "src/lib/backups/fixtures", `prod-5bd9086-${db}.sql`), "utf8");
const countsIn = (sql: string) => JSON.parse(sql.slice(sql.lastIndexOf("-- counts ") + 10).trim()) as Record<string, number>;

/** Records each single-statement call (rows changed) and can fail a chosen call, as an interrupted step would. */
function watched(inner: Db, failAt?: number) {
  const calls: Array<{ sql: string; changes: number }> = [];
  const unwrap = new WeakMap<object, ReturnType<Db["prepare"]>>();
  const wrap = (st: ReturnType<Db["prepare"]>, sql: string): ReturnType<Db["prepare"]> => {
    const w = {
      bind: (...v: unknown[]) => wrap(st.bind(...v), sql),
      first: <T,>() => st.first<T>(),
      all: <T,>() => st.all<T>(),
      run: async () => {
        if (failAt !== undefined && calls.length >= failAt) throw new Error("Network connection lost.");
        const r = await st.run();
        calls.push({ sql, changes: r.meta.changes ?? 0 });
        return r;
      },
    };
    unwrap.set(w, st);
    return w;
  };
  return { db: { prepare: (sql: string) => wrap(inner.prepare(sql), sql), batch: (sts: Array<ReturnType<Db["prepare"]>>) => inner.batch(sts.map((s) => unwrap.get(s) ?? s)) } as Db, calls };
}

let proxy: Awaited<ReturnType<typeof getPlatformProxy>> | undefined;
afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

describe("restore drill cleanup of a large restore (real D1)", () => {
  it("clears a ~43 MB B2B restore in bounded chunks, survives an interruption, then restores local and core twice", async () => {
    // A restored B2B copy at today's schema; rows are added below through the D1 binding.
    restore("b2b", "9999", "");
    proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
    const db = (proxy.env as { DB: unknown }).DB as Db;
    const at = "2026-12-21T10:00:00.000Z";
    const seq = (n: number) => `WITH RECURSIVE s(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM s WHERE i < ${n}) SELECT i FROM s`;
    const text = (chars: number) => `substr(hex(randomblob(${Math.ceil(chars / 2)})), 1, ${chars})`;
    // Synthetic only: example names, example.com domains, random text. Chains of duplicate_of
    // (self-references) on both companies and contacts, as merges produce.
    await db.prepare(
      `INSERT INTO companies (id, name, name_normalized, domain, description, duplicate_of, rule_version, created_at, updated_at)
       SELECT 'co_' || i, 'Example Co ' || i, 'example co ' || i, 'co' || i || '.example.com', ${text(4000)},
              CASE WHEN i % 10 = 0 THEN 'co_' || (i - 1) END, 1, '${at}', '${at}' FROM (${seq(2000)})`,
    ).run();
    for (let part = 0; part < 4; part++) {
      await db.prepare(
        `INSERT INTO contacts (id, full_name, name_normalized, company_id, title, city, duplicate_of, role_seen_from, first_seen_at, last_seen_at, origin_source_id, origin_record_key, rule_version, created_at, updated_at)
         SELECT 'ct_' || (i + ${part * 2000}), 'Example Person ' || i, 'example person ' || i, 'co_' || (1 + i % 2000), ${text(3000)}, ${text(500)},
                CASE WHEN i % 7 = 0 AND i > 1 THEN 'ct_' || (i - 1 + ${part * 2000}) END, '${at}', '${at}', '${at}', 'src00001', 'k' || (i + ${part * 2000}), 1, '${at}', '${at}' FROM (${seq(2000)})`,
      ).run();
    }
    await db.prepare(
      `INSERT INTO employment_history (contact_id, seen_from, seen_until, company_id, title, source_id)
       SELECT 'ct_' || i, '2025-01-01', '2025-12-31', 'co_' || (1 + i % 2000), ${text(800)}, 'src00001' FROM (${seq(8000)})`,
    ).run();
    const tableRows = { companies: 2000, contacts: 8000, employment_history: 8000 };

    const size = (((await db.prepare("SELECT 1").run()) as unknown as { meta: { size_after?: number } }).meta.size_after ?? 0) / 1e6;
    expect(size).toBeGreaterThan(40); // about the size of staging's B2B restore (43 MB)
    const b2b = await verifyCounts(db, tableRows);
    expect(b2b).toMatchObject({ passed: true, brokenReferences: 0 });

    // An interrupted cleanup (the step fails part-way): what's left is consistent and smaller.
    const first = watched(db, 20);
    await expect(emptyDatabase(first.db)).rejects.toThrow(/Network connection lost/);
    expect(Math.max(...first.calls.map((c) => c.changes))).toBeLessThanOrEqual(DRILL_CLEANUP_CHUNK_ROWS);
    expect((await db.prepare("PRAGMA foreign_key_check").all()).results).toEqual([]);
    let rowsLeft = 0;
    for (const t of Object.keys(tableRows)) {
      const exists = (await db.prepare("SELECT count(*) AS n FROM sqlite_master WHERE name = ?").bind(t).first<{ n: number }>())!.n;
      if (exists) rowsLeft += (await db.prepare(`SELECT count(*) AS n FROM "${t}"`).first<{ n: number }>())!.n;
    }
    expect(rowsLeft).toBeGreaterThan(0);
    expect(rowsLeft).toBeLessThan(18000); // partly cleared, and those deletions stayed done

    // The retry resumes and finishes, again one bounded chunk per call, each table dropped on its own.
    const retry = watched(db);
    expect(await emptyDatabase(retry.db)).toBeGreaterThan(0);
    expect(Math.max(...retry.calls.map((c) => c.changes))).toBeLessThanOrEqual(DRILL_CLEANUP_CHUNK_ROWS);
    expect(retry.calls.filter((c) => c.sql.startsWith("DROP TABLE")).every((c) => c.changes <= DRILL_CLEANUP_CHUNK_ROWS)).toBe(true);
    const objects = async () => (await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type IN ('table','trigger','view') AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").first<{ n: number }>())!.n;
    expect(await objects()).toBe(0);

    // Next drill: LOCAL (production's schema + rows in every table) into the cleared database.
    const local = fixture("local");
    restore("local", "0001", local);
    expect(await verifyCounts(db, countsIn(local))).toMatchObject({ passed: true, brokenReferences: 0 });

    // Then CORE twice in a row, with a cleanup before each.
    const coreRows = fixture("core");
    const coreCounts = Object.fromEntries(Object.entries(countsIn(coreRows)).filter(([t]) => t !== "privacy_guard"));
    for (let run = 1; run <= 2; run++) {
      expect(await emptyDatabase(db)).toBeGreaterThan(0);
      expect(await objects()).toBe(0);
      restore("core", "0012", coreRows);
      expect(await verifyCounts(db, coreCounts)).toMatchObject({ passed: true, brokenReferences: 0 });
    }
    expect(await emptyDatabase(db)).toBeGreaterThan(0);
    expect(await emptyDatabase(db)).toBe(0);
  }, 600_000);
});
