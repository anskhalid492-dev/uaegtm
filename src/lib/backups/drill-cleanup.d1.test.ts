// Restore-drill cleanup on the real D1 engine (release audit 2026-12-21).
//
// Staging's drill of the local backup failed with `last_owner` (SQLITE_CONSTRAINT_TRIGGER): the drill
// database still held a restored CORE copy with a workspace and its only owner; dropping its tables
// cascaded deletes into workspace_members, where the copied `last_owner` trigger aborted the cleanup.
// emptyDatabase() now drops the copy's triggers and views before its tables. This test rebuilds that
// exact state, shows the old cleanup fails on it, and runs core restore → cleanup → local restore →
// cleanup → core restore, checking row counts and references after every restore.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Db } from "@/lib/db/types";
import { emptyDatabase, verifyCounts } from "./drill";

const ROOT = resolve(__dirname, "../../..");
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const dir = mkdtempSync(join(tmpdir(), "uaegtm-drill-cleanup-"));
const cfg = join(dir, "wrangler.json");
writeFileSync(cfg, JSON.stringify({ name: "uaegtm-drill-cleanup", compatibility_date: "2026-12-01", d1_databases: [{ binding: "DB", database_name: "drill", database_id: "00000000-0000-4000-8000-0000000000d1" }] }));
const exec = (...args: string[]) => execFileSync("npx", ["wrangler", "d1", "execute", "DB", ...args, "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env, stdio: "pipe", maxBuffer: 64 * 1024 * 1024 });
/** "Restores" a database into the drill database: its schema (migrations up to `upTo`) and rows. */
const restore = (db: "core" | "local", upTo: string, rows: string) => {
  const sql = readdirSync(join(ROOT, "migrations", db))
    .filter((f) => f.endsWith(".sql") && f.slice(0, 4) <= upTo)
    .sort()
    .map((f) => readFileSync(join(ROOT, "migrations", db, f), "utf8"))
    .join("\n");
  const file = join(dir, `${db}-${upTo}.sql`);
  writeFileSync(file, `${sql}\n${rows}`);
  exec("--file", file);
};
const fixture = (db: string) => readFileSync(join(ROOT, "src/lib/backups/fixtures", `prod-5bd9086-${db}.sql`), "utf8");
const countsIn = (sql: string) => JSON.parse(sql.slice(sql.lastIndexOf("-- counts ") + 10).trim()) as Record<string, number>;

let proxy: Awaited<ReturnType<typeof getPlatformProxy>> | undefined;
afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

describe("restore drill cleanup (real D1)", () => {
  it("clears a restored core with a workspace owner, then restores local and core again, verifying each", async () => {
    // A restored CORE copy, at today's schema, holding a workspace and its only owner.
    const at = "2026-12-21T10:00:00.000Z";
    restore(
      "core",
      "9999",
      `INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('u_owner', 'Owner', 'owner@example.com', 1, '${at}', '${at}');
       INSERT INTO workspaces (id, name, slug, created_by, created_at, updated_at) VALUES ('ws_drill', 'Drill', 'drill-test', 'u_owner', '${at}', '${at}');
       INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES ('ws_drill', 'u_owner', 'owner', '${at}');`,
    );
    proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
    const db = (proxy.env as { DB: unknown }).DB as Db;
    const objects = async () => (await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type IN ('table','trigger','view') AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").first<{ n: number }>())!.n;

    // The restored core verifies: counts match and every reference resolves.
    const core = await verifyCounts(db, { user: 1, workspaces: 1, workspace_members: 1 });
    expect(core).toMatchObject({ passed: true, brokenReferences: 0 });

    // Root cause: the old cleanup (tables only) is refused by the copied last_owner trigger, as a whole.
    const { results: tables } = await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%'").all<{ name: string }>();
    await expect(db.batch([db.prepare("PRAGMA defer_foreign_keys = true"), ...tables.map((t) => db.prepare(`DROP TABLE IF EXISTS "${t.name}"`))])).rejects.toThrow(/last_owner/);
    expect((await db.prepare("SELECT COUNT(*) AS n FROM workspace_members").first<{ n: number }>())!.n).toBe(1);

    // The fixed cleanup empties it completely.
    expect(await emptyDatabase(db)).toBe(tables.length);
    expect(await objects()).toBe(0);

    // Next drill: a LOCAL restore into the now-empty drill database (production's schema + rows in every table).
    const local = fixture("local");
    restore("local", "0001", local);
    const localCheck = await verifyCounts(db, countsIn(local));
    expect(localCheck.passed).toBe(true);
    expect(localCheck.brokenReferences).toBe(0);
    expect(Object.values(localCheck.detail).every((d) => d.actual === d.expected && d.expected > 0)).toBe(true);

    // And back to a CORE restore (production's schema with rows in every table, incl. ledger triggers).
    expect(await emptyDatabase(db)).toBeGreaterThan(0);
    expect(await objects()).toBe(0);
    const coreRows = fixture("core");
    restore("core", "0012", coreRows);
    const coreCheck = await verifyCounts(
      db,
      Object.fromEntries(Object.entries(countsIn(coreRows)).filter(([t]) => t !== "privacy_guard")),
    );
    expect(coreCheck).toMatchObject({ passed: true, brokenReferences: 0 });

    // Cleaning an already-empty drill database is a no-op.
    expect(await emptyDatabase(db)).toBeGreaterThan(0);
    expect(await emptyDatabase(db)).toBe(0);
  }, 240_000);
});
