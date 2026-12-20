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

describe("0034 Google Sheets on a database with export history", () => {
  // Its own database, so the 0015 case above is unaffected.
  const d2 = mkdtempSync(join(tmpdir(), "uaegtm-upgrade-0034-"));
  const mig2 = join(d2, "core");
  const cfg2 = join(d2, "wrangler.json");
  const w2 = (...args: string[]) => execFileSync("npx", ["wrangler", "d1", ...args, "--local", "--persist-to", join(d2, "state"), "-c", cfg2], { cwd: ROOT, env, stdio: "pipe" });
  const copy2 = (last: string | null) => {
    for (const f of readdirSync(join(ROOT, "migrations/core")).filter((f) => f.endsWith(".sql")).sort()) if (last === null || f < last) copyFileSync(join(ROOT, "migrations/core", f), join(mig2, f));
  };
  let p2: Awaited<ReturnType<typeof getPlatformProxy>> | undefined;
  afterAll(async () => {
    await p2?.dispose();
    rmSync(d2, { recursive: true, force: true });
  });

  it("keeps every export, every download and their link, and still enforces it", async () => {
    mkdirSync(mig2);
    writeFileSync(cfg2, JSON.stringify({ name: "uaegtm-upgrade-0034", compatibility_date: "2026-12-01", d1_databases: [{ binding: "DB", database_name: "upgrade34", database_id: "00000000-0000-4000-8000-000000000034", migrations_dir: mig2 }] }));
    copy2("0034");
    w2("migrations", "apply", "DB");
    const at = "2026-12-14T10:00:00.000Z";
    w2(
      "execute",
      "DB",
      "--command",
      `INSERT INTO workspaces (id, name, slug, created_by, created_at, updated_at) VALUES ('ws_up34', 'Upgrade', 'upgrade0034', 'u1', '${at}', '${at}');
       INSERT INTO exports (id, workspace_id, user_id, idempotency_key, format, kind, source, fields, records_requested, records_included, records_excluded, record_ids, order_seed, credits_charged, ledger_entry_id, status, created_at, valid_until)
         VALUES ('exp_${"a".repeat(24)}', 'ws_up34', 'u1', 'key-one-aaaaaaaaaaaa', 'csv', 'people', 'list:lst_${"b".repeat(24)}', '["email"]', 3, 3, 0, '["ct_1","ct_2","ct_3"]', 42, 2, 'led_1', 'downloaded', '${at}', '2026-12-21T10:00:00.000Z'),
                ('exp_${"c".repeat(24)}', 'ws_up34', 'u1', 'key-two-cccccccccccc', 'csv', 'companies', 'selection', '[]', 2, 1, 1, NULL, 7, 0, NULL, 'expired', '${at}', '${at}');
       INSERT INTO export_downloads (id, export_id, workspace_id, user_id, started_at, lease_until, ended_at, rows_written, rows_suppressed, outcome)
         VALUES ('dl_1', 'exp_${"a".repeat(24)}', 'ws_up34', 'u1', '${at}', '${at}', '${at}', 3, 0, 'completed'),
                ('dl_2', 'exp_${"a".repeat(24)}', 'ws_up34', 'u1', '${at}', '${at}', NULL, 1, 0, 'interrupted');`,
    );
    copy2(null);
    w2("migrations", "apply", "DB");

    p2 = await getPlatformProxy({ configPath: cfg2, persist: { path: join(d2, "state", "v3") } });
    const db = (p2.env as { DB: unknown }).DB as Db;
    // Every row and value survives unchanged; the new refund marker starts empty.
    const { results: ex } = await db.prepare("SELECT id, format, kind, source, fields, record_ids, order_seed, credits_charged, ledger_entry_id, status, valid_until, refunded_at FROM exports ORDER BY id").all();
    expect(ex).toEqual([
      { id: `exp_${"a".repeat(24)}`, format: "csv", kind: "people", source: `list:lst_${"b".repeat(24)}`, fields: '["email"]', record_ids: '["ct_1","ct_2","ct_3"]', order_seed: 42, credits_charged: 2, ledger_entry_id: "led_1", status: "downloaded", valid_until: "2026-12-21T10:00:00.000Z", refunded_at: null },
      { id: `exp_${"c".repeat(24)}`, format: "csv", kind: "companies", source: "selection", fields: "[]", record_ids: null, order_seed: 7, credits_charged: 0, ledger_entry_id: null, status: "expired", valid_until: at, refunded_at: null },
    ]);
    const { results: dl } = await db.prepare("SELECT d.id, d.outcome, d.rows_written, e.kind FROM export_downloads d JOIN exports e ON e.id = d.export_id ORDER BY d.id").all();
    expect(dl).toEqual([
      { id: "dl_1", outcome: "completed", rows_written: 3, kind: "people" },
      { id: "dl_2", outcome: "interrupted", rows_written: 1, kind: "people" },
    ]);
    // The rebuilt reference points at the new exports table and is still enforced.
    const fk = await db.prepare("SELECT \"table\" AS t FROM pragma_foreign_key_list('export_downloads')").all<{ t: string }>();
    expect(fk.results.map((r) => r.t)).toEqual(["exports"]);
    await expect(db.prepare("INSERT INTO export_downloads (id, export_id, workspace_id, user_id, started_at, lease_until) VALUES ('dl_x', 'exp_missing', 'ws_up34', 'u1', 'x', 'x')").run()).rejects.toThrow(/FOREIGN KEY/);
    // Every index is back, and no leftover tables remain.
    const { results: idx } = await db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name IN ('exports','export_downloads') AND name NOT LIKE 'sqlite_%' ORDER BY name").all<{ name: string }>();
    expect(idx.map((r) => r.name)).toEqual(["export_downloads_active", "export_downloads_export", "export_downloads_user_active", "exports_user", "exports_valid_until", "exports_workspace"]);
    expect((await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE name LIKE '%_v2'").first<{ n: number }>())?.n).toBe(0);
    // The new values are accepted; idempotency keys are still unique per workspace.
    await db.prepare(`INSERT INTO exports (id, workspace_id, user_id, idempotency_key, format, kind, source, fields, records_requested, records_included, order_seed, status, created_at, valid_until) VALUES ('exp_${"d".repeat(24)}', 'ws_up34', 'u1', 'key-three-dddddddddd', 'google_sheets', 'businesses', 'search', '[]', 1, 1, 1, 'confirmed', ?, ?)`).bind(at, at).run();
    await expect(db.prepare(`INSERT INTO exports (id, workspace_id, user_id, idempotency_key, format, kind, source, fields, records_requested, records_included, order_seed, status, created_at, valid_until) VALUES ('exp_${"e".repeat(24)}', 'ws_up34', 'u1', 'key-one-aaaaaaaaaaaa', 'csv', 'people', 'selection', '[]', 1, 1, 1, 'confirmed', ?, ?)`).bind(at, at).run()).rejects.toThrow(/UNIQUE/);
    await expect(db.prepare(`INSERT INTO exports (id, workspace_id, user_id, idempotency_key, format, kind, source, fields, records_requested, records_included, order_seed, status, created_at, valid_until) VALUES ('exp_${"f".repeat(24)}', 'ws_up34', 'u1', 'key-four-ffffffffffff', 'xlsx', 'people', 'selection', '[]', 1, 1, 1, 'confirmed', ?, ?)`).bind(at, at).run()).rejects.toThrow(/CHECK/);
  });
});
