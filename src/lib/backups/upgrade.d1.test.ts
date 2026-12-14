// Upgrading a database that already holds data, on the real D1 engine. Table rebuilds (SQLite can't
// alter a CHECK) must keep every row and never break a reference, which only shows when the tables
// aren't empty, as on staging and production. Synthetic data only.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Db } from "@/lib/db/types";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-upgrade-d1-"));
const migrations = join(dir, "core");
const cfg = join(dir, "wrangler.json");
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const wrangler = (...args: string[]) => execFileSync("npx", ["wrangler", "d1", ...args, "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env, stdio: "pipe" });
const copyUpTo = (last: string | null) => {
  for (const f of readdirSync(join(ROOT, "migrations/core")).filter((f) => f.endsWith(".sql")).sort()) if (last === null || f < last) copyFileSync(join(ROOT, "migrations/core", f), join(migrations, f));
};

let proxy: Awaited<ReturnType<typeof getPlatformProxy>> | undefined;
afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

describe("core migrations on a database with history", () => {
  it("0015 keeps backup and restore-drill history and their link", async () => {
    mkdirSync(migrations);
    writeFileSync(cfg, JSON.stringify({ name: "uaegtm-upgrade-test", compatibility_date: "2026-12-01", d1_databases: [{ binding: "DB", database_name: "upgrade", database_id: "00000000-0000-4000-8000-000000000020", migrations_dir: migrations }] }));
    copyUpTo("0015");
    wrangler("migrations", "apply", "DB");
    wrangler("execute", "DB", "--command", "INSERT INTO backup_runs (id, database, trigger, status, started_at, created_by) VALUES ('b1', 'local', 'manual', 'succeeded', '2026-12-13T22:00:00Z', 't'); INSERT INTO restore_drills (id, backup_id, status, started_at, created_by) VALUES ('d1', 'b1', 'passed', '2026-12-13T23:00:00Z', 't');");
    copyUpTo(null);
    wrangler("migrations", "apply", "DB");

    proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
    const db = (proxy.env as { DB: unknown }).DB as Db;
    expect(await db.prepare("SELECT r.id AS drill, b.database FROM restore_drills r JOIN backup_runs b ON b.id = r.backup_id").all()).toMatchObject({ results: [{ drill: "d1", database: "local" }] });
    await db.prepare("INSERT INTO backup_runs (id, database, trigger, status, started_at, created_by) VALUES ('b2', 'identity', 'manual', 'running', '2026-12-14T22:00:00Z', 't')").run();
    // The reference is still enforced after the rebuild.
    await expect(db.prepare("INSERT INTO restore_drills (id, backup_id, status, started_at, created_by) VALUES ('d2', 'missing', 'running', 'x', 't')").run()).rejects.toThrow(/FOREIGN KEY/);
  });
});
