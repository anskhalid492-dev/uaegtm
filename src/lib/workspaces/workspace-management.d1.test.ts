// Migration 0032 (workspace management) on a database that already has workspaces, members, credits
// and spending, on the real D1 engine: nothing existing changes, existing member usage seeds the new
// workspace counter, and then the cap, the restriction and the admin change guard work. Synthetic data.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { grant, hold, releaseHold, spend } from "@/lib/credits/ledger";
import { changePrice, listPricedActions } from "@/lib/credits/prices";
import { creditSummary, reconcile } from "@/lib/credits/reports";
import type { Db } from "@/lib/db/types";
import { adminTransferOwnership, getWorkspaceCap, setRestriction, setWorkspaceCap } from "./admin-manage";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-wsm-upgrade-"));
const migrations = join(dir, "core");
const cfg = join(dir, "wrangler.json");
const ADMIN = { email: "ops@uaegtm.example" };
const WHY = "Upgrade test on real D1 engine";
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const apply = () => execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env, stdio: "pipe" });
const copyUpTo = (last: string | null) => {
  for (const f of readdirSync(join(ROOT, "migrations/core")).filter((f) => f.endsWith(".sql")).sort()) if (last === null || f < last) copyFileSync(join(ROOT, "migrations/core", f), join(migrations, f));
};
const open = async () => {
  const p = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  return { p, db: (p.env as { DB: unknown }).DB as Db };
};
const EXISTING = ["workspaces", "workspace_members", "credit_member_usage", "workspace_events", "credit_prices"];

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("0032 on a database with members, credits and spending", () => {
  it("keeps existing rows, seeds workspace usage, then enforces the cap, restriction and guard atomically", async () => {
    mkdirSync(migrations);
    writeFileSync(cfg, JSON.stringify({ name: "uaegtm-wsm-upgrade", compatibility_date: "2026-12-01", d1_databases: [{ binding: "DB", database_name: "wsm-upgrade", database_id: "00000000-0000-4000-8000-000000000032", migrations_dir: migrations }] }));
    copyUpTo("0032");
    apply();

    let { p, db } = await open();
    // Data as the app wrote it before 0032 (written as rows: today's code already reads the new columns).
    const at = new Date().toISOString();
    const month = new Date(Date.now() + 4 * 3_600_000).toISOString().slice(0, 7);
    const ws = "ws-upgrade-0032";
    for (const u of ["u1", "u2", "u3"]) await db.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, 'Tester', ?, 1, ?, ?)`).bind(u, `${u}@example.com`, at, at).run();
    await db.batch([
      db.prepare("INSERT INTO workspaces (id, name, slug, created_by, created_at, updated_at) VALUES (?, 'Upgrade', 'upgrade0032', 'u1', ?, ?)").bind(ws, at, at),
      db.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, 'u1', 'owner', ?), (?, 'u2', 'member', ?), (?, 'u3', 'admin', ?)").bind(ws, at, ws, at, ws, at),
      db.prepare("INSERT INTO credit_member_usage (workspace_id, user_id, month, used, updated_at) VALUES (?, 'u1', ?, 4, ?), (?, 'u2', ?, 3, ?), (?, 'u2', '2026-01', 9, ?)").bind(ws, month, at, ws, month, at, ws, at),
      db.prepare("INSERT INTO workspace_events (id, workspace_id, actor_id, action, target, detail, created_at) VALUES ('ev1', ?, 'u1', 'workspace.created', NULL, NULL, ?)").bind(ws, at),
    ]);
    for (const a of await listPricedActions(db)) {
      const r = await changePrice(db, ADMIN, a.key, { credits: 1, description: "Test value (upgrade)", enabled: true, isTest: true, effectiveAt: "", reason: "Enable for upgrade test" });
      if (!r.ok) throw new Error(r.message);
    }
    const snapshot = async () => Object.fromEntries(await Promise.all(EXISTING.map(async (t) => [t, (await db.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()).results])));
    const before = await snapshot();
    await p.dispose();

    copyUpTo(null);
    apply();
    ({ p, db } = await open());
    try {
      // Existing values unchanged; the three new workspace columns are empty.
      const after = await snapshot();
      for (const t of EXISTING) {
        const rows = after[t] as Record<string, unknown>[];
        const old = before[t] as Record<string, unknown>[];
        expect(rows.length, t).toBe(old.length);
        rows.forEach((r, i) => {
          for (const [k, v] of Object.entries(old[i])) expect(r[k], `${t}.${k}`).toEqual(v);
          for (const k of Object.keys(r).filter((k) => !(k in old[i]))) expect(r[k], `${t}.${k} (new)`).toBeNull();
        });
      }
      // The workspace counter starts from the member counters: 4 + 3 this month (January kept apart).
      expect((await getWorkspaceCap(db, ws)).used).toBe(7);
      expect(await db.prepare("SELECT used FROM credit_workspace_usage WHERE workspace_id = ? AND month = '2026-01'").bind(ws).first()).toEqual({ used: 9 });
      await grant(db, { workspaceId: ws, source: "purchase", credits: 100, expiresAt: null, actor: { type: "billing", id: null }, reason: "After 0032", idempotencyKey: "upgrade-grant-1" });
      expect(await creditSummary(db, ws)).toMatchObject({ available: 100 });

      // Cap on the real engine, with concurrent charges from three members.
      expect(await setWorkspaceCap(db, ADMIN, ws, 12, WHY)).toEqual({ ok: true });
      const users = ["u1", "u2", "u3"];
      const rs = await Promise.all(Array.from({ length: 9 }, (_, i) => spend(db, { workspaceId: ws, actor: { type: "customer", id: users[i % 3] }, lines: [{ actionKey: "b2b.email_reveal", quantity: 1 }], idempotencyKey: `cap-${i}` })));
      expect(rs.filter((r) => r.ok)).toHaveLength(5);
      expect(rs.filter((r) => !r.ok).every((r) => !r.ok && r.code === "workspace_limit_reached")).toBe(true);
      expect((await getWorkspaceCap(db, ws)).used).toBe(12);
      // A reservation can't pass it either; lifting the cap and releasing work.
      expect(await hold(db, { workspaceId: ws, actor: { type: "customer", id: "u1" }, line: { actionKey: "b2b.email_reveal", quantity: 1 }, idempotencyKey: "cap-hold-1", minutes: 15 })).toMatchObject({ ok: false, code: "workspace_limit_reached" });
      await setWorkspaceCap(db, ADMIN, ws, null, WHY);
      const h = (await hold(db, { workspaceId: ws, actor: { type: "customer", id: "u1" }, line: { actionKey: "b2b.email_reveal", quantity: 2 }, idempotencyKey: "cap-hold-2", minutes: 15 })) as { ok: boolean; holdId: string };
      expect(h.ok).toBe(true);
      expect((await getWorkspaceCap(db, ws)).used).toBe(14);
      await releaseHold(db, h.holdId, "Job failed");
      expect((await getWorkspaceCap(db, ws)).used).toBe(12);

      // Restriction: the trigger refuses a customer charge even written straight to the ledger.
      expect(await setRestriction(db, ADMIN, ws, true, WHY)).toEqual({ ok: true });
      expect(await spend(db, { workspaceId: ws, actor: { type: "customer", id: "u2" }, lines: [{ actionKey: "b2b.email_reveal", quantity: 1 }], idempotencyKey: "restricted-1" })).toMatchObject({ ok: false, code: "workspace_restricted" });
      await expect(
        db
          .prepare("INSERT INTO credit_ledger (id, workspace_id, type, amount, charged, balance_after, held_after, actor_type, actor_id, created_at, request_hash, idempotency_key) VALUES ('direct', ?, 'spend', -1, 1, 0, 0, 'customer', 'u2', ?, 'h', 'direct-1')")
          .bind(ws, new Date().toISOString())
          .run(),
      ).rejects.toThrow(/workspace_restricted/);
      expect(await setRestriction(db, ADMIN, ws, false, WHY)).toEqual({ ok: true });

      // Concurrent ownership transfers: exactly one owner afterwards, no half-applied batch.
      const t = await Promise.all([adminTransferOwnership(db, ADMIN, ws, "u1", "u2", WHY), adminTransferOwnership(db, ADMIN, ws, "u1", "u3", WHY)]);
      expect(t.filter((r) => r.ok)).toHaveLength(1);
      const owners = await db.prepare("SELECT user_id FROM workspace_members WHERE workspace_id = ? AND role = 'owner'").bind(ws).all<{ user_id: string }>();
      expect(owners.results).toHaveLength(1);
      expect((await db.prepare("SELECT role FROM workspace_members WHERE workspace_id = ? AND user_id = 'u1'").bind(ws).first<{ role: string }>())?.role).toBe("admin");
      const audits = await db.prepare("SELECT COUNT(*) AS n FROM admin_audit_log WHERE action = 'workspace.ownership_transferred' AND target_id = ?").bind(ws).first<{ n: number }>();
      expect(audits?.n).toBe(1);
      expect(await db.prepare("SELECT COUNT(*) AS n FROM admin_change_guard").first()).toEqual({ n: 0 });
      const [r] = await reconcile(db, ws);
      expect(r).toMatchObject({ ok: true });
    } finally {
      await p.dispose();
    }
  }, 240_000);
});
