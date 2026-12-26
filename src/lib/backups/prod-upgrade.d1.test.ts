// Production-upgrade rehearsal (release audit, 2026-12-20), on the real D1 engine.
//
// Production runs commit 5bd9086: core migrations ≤ 0012, b2b ≤ 0001, local ≤ 0001 (shipped
// migrations are never edited, so today's files up to those numbers ARE production's schema). Every
// table is filled with synthetic rows (fixtures/prod-5bd9086-*.sql, from scripts/release/
// seed-prod-shape.py), then every pending migration is applied the way the production build does.
// Nothing may be lost: each table keeps every row, references and integrity still check out, and the
// rows the new migrations transform come out as intended.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../../..");
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
/** The last migration production has applied, per database (commit 5bd9086). */
const PRODUCTION_AT: Record<"core" | "b2b" | "local", string> = { core: "0012", b2b: "0001", local: "0001" };
const dirs: string[] = [];
afterAll(() => {
  for (const d of dirs) rmSync(d, { recursive: true, force: true });
});

function rehearsal(db: keyof typeof PRODUCTION_AT) {
  const dir = mkdtempSync(join(tmpdir(), `uaegtm-prod-upgrade-${db}-`));
  dirs.push(dir);
  const migrations = join(dir, "migrations");
  const cfg = join(dir, "wrangler.json");
  mkdirSync(migrations);
  writeFileSync(cfg, JSON.stringify({ name: `prod-upgrade-${db}`, compatibility_date: "2026-12-01", d1_databases: [{ binding: "DB", database_name: `prod-upgrade-${db}`, database_id: `00000000-0000-4000-8000-0000000005${db.length}0`, migrations_dir: migrations }] }));
  const wrangler = (...args: string[]) => execFileSync("npx", ["wrangler", "d1", ...args, "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env, stdio: "pipe", maxBuffer: 64 * 1024 * 1024 }).toString();
  const query = <T,>(sql: string): T[] => {
    const out = JSON.parse(wrangler("execute", "DB", "--json", "--command", sql)) as { results: T[] }[];
    return out[0].results;
  };
  const copy = (upTo: string | null) => {
    for (const f of readdirSync(join(ROOT, "migrations", db)).filter((f) => f.endsWith(".sql")).sort()) if (upTo === null || f.slice(0, 4) <= upTo) copyFileSync(join(ROOT, "migrations", db, f), join(migrations, f));
  };
  const counts = () => {
    const tables = query<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' AND name <> 'd1_migrations' ORDER BY name").map((r) => r.name);
    // D1 returns at most 100 columns per row, so count in groups of 50 tables.
    const row: Record<string, number> = {};
    for (let i = 0; i < tables.length; i += 50) Object.assign(row, query<Record<string, number>>(`SELECT ${tables.slice(i, i + 50).map((t) => `(SELECT COUNT(*) FROM "${t}") AS "${t}"`).join(", ")}`)[0]);
    return row;
  };
  return { wrangler, query, copy, counts };
}

describe("production upgrade rehearsal: 5bd9086 with data → today's migrations", () => {
  for (const db of ["core", "b2b", "local"] as const) {
    it(`${db}: every row and reference survives`, () => {
      const r = rehearsal(db);
      r.copy(PRODUCTION_AT[db]);
      r.wrangler("migrations", "apply", "DB");
      r.wrangler("execute", "DB", "--file", join(ROOT, "src/lib/backups/fixtures", `prod-5bd9086-${db}.sql`));
      const before = r.counts();
      // Every table production has holds rows (privacy_guard never keeps any, by design).
      const empty = Object.entries(before).filter(([t, n]) => n === 0 && t !== "privacy_guard");
      expect(empty).toEqual([]);

      r.copy(null);
      r.wrangler("migrations", "apply", "DB");
      const after = r.counts();
      for (const [t, n] of Object.entries(before)) expect({ table: t, rows: after[t] }).toEqual({ table: t, rows: n });
      expect(r.query("PRAGMA foreign_key_check")).toEqual([]);
      expect(r.query<{ quick_check: string }>("PRAGMA quick_check")).toEqual([{ quick_check: "ok" }]);

      if (db === "core") {
        // 0016: sources registered before data kinds existed are real data (the safe default).
        expect(r.query<{ k: string }>("SELECT DISTINCT data_kind AS k FROM data_sources")).toEqual([{ k: "real" }]);
        // 0022: the admin audit log is append-only from now on.
        expect(() => r.query("DELETE FROM admin_audit_log")).toThrow();
        // Ledger and suppression history stay append-only and intact.
        expect(() => r.query("DELETE FROM credit_ledger")).toThrow();
        expect(() => r.query("DELETE FROM suppression_registry")).toThrow();
        // 0032: existing workspaces are not restricted by the upgrade.
        expect(r.query<{ n: number }>("SELECT COUNT(*) AS n FROM workspaces WHERE restricted_at IS NOT NULL")).toEqual([{ n: 0 }]);
      }
    }, 240_000);
  }
});
