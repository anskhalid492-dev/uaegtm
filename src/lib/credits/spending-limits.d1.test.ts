// Workspace Spending Limits (0037) on the real D1 engine, on a database that already has notifications:
// the rebuilt notification_log keeps its rows; the owner's limit and the admin cap both hold under
// concurrent charges (the lower applies); member limits and pauses hold; every change is in the history
// with its previous value; alerts go out once per level and month. Synthetic data only.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { grant, hold, spend } from "@/lib/credits/ledger";
import { changePrice, listPricedActions } from "@/lib/credits/prices";
import { reconcile } from "@/lib/credits/reports";
import type { Db } from "@/lib/db/types";
import { runNotifications } from "@/lib/notifications/job";
import { setWorkspaceCap } from "@/lib/workspaces/admin-manage";
import { limitHistory, setMemberSpending, setOwnerLimit, workspaceSpending } from "./spending-limits";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-limits-"));
const migrations = join(dir, "core");
const cfg = join(dir, "wrangler.json");
const ADMIN = { email: "ops@uaegtm.example" };
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const apply = () => execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env, stdio: "pipe" });
const copyUpTo = (last: string | null) => {
  for (const f of readdirSync(join(ROOT, "migrations/core")).filter((f) => f.endsWith(".sql")).sort()) if (last === null || f < last) copyFileSync(join(ROOT, "migrations/core", f), join(migrations, f));
};
const open = async () => {
  const p = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  return { p, db: (p.env as { DB: unknown }).DB as Db };
};
const reveal = (db: Db, ws: string, user: string, key: string, quantity = 1) => spend(db, { workspaceId: ws, actor: { type: "customer", id: user }, lines: [{ actionKey: "b2b.email_reveal", quantity }], idempotencyKey: key });

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("0037 spending limits", () => {
  it("keeps notifications, enforces owner, admin and member limits atomically, records history and alerts once", async () => {
    mkdirSync(migrations);
    writeFileSync(cfg, JSON.stringify({ name: "uaegtm-limits", compatibility_date: "2026-12-01", d1_databases: [{ binding: "DB", database_name: "limits", database_id: "00000000-0000-4000-8000-000000000037", migrations_dir: migrations }] }));
    copyUpTo("0037");
    apply();
    let { p, db } = await open();
    const at = new Date().toISOString();
    const ws = "ws-limits-0037";
    for (const u of ["u1", "u2", "u3"]) await db.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).bind(u, `Tester ${u}`, `${u}@example.com`, at, at).run();
    await db.batch([
      db.prepare("INSERT INTO workspaces (id, name, slug, created_by, created_at, updated_at) VALUES (?, 'Limits', 'limits0037', 'u1', ?, ?)").bind(ws, at, at),
      db.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, 'u1', 'owner', ?), (?, 'u2', 'member', ?), (?, 'u3', 'admin', ?)").bind(ws, at, ws, at, ws, at),
      db.prepare("INSERT INTO notification_log (id, dedupe_key, workspace_id, kind, channel, user_id, status, created_at) VALUES ('n1', 'team:old:email:u1', ?, 'team', 'email', 'u1', 'sent', ?)").bind(ws, at),
    ]);
    await p.dispose();

    copyUpTo(null);
    apply();
    ({ p, db } = await open());
    try {
      expect(await db.prepare("SELECT id, dedupe_key, kind, status FROM notification_log").all().then((r) => r.results)).toEqual([{ id: "n1", dedupe_key: "team:old:email:u1", kind: "team", status: "sent" }]);
      for (const a of await listPricedActions(db)) {
        const r = await changePrice(db, ADMIN, a.key, { credits: 1, description: "Test value (limits)", enabled: true, isTest: true, effectiveAt: "", reason: "Enable for limits test" });
        if (!r.ok) throw new Error(r.message);
      }
      await grant(db, { workspaceId: ws, source: "purchase", credits: 200, expiresAt: null, actor: { type: "billing", id: null }, reason: "Limits test", idempotencyKey: "limits-grant-1" });

      // Owner limit 10: twelve concurrent one-credit reveals from three people, exactly ten succeed.
      expect(await setOwnerLimit(db, ws, "u1", "10")).toEqual({ ok: true });
      const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => reveal(db, ws, ["u1", "u2", "u3"][i % 3], `own-${i}`)));
      expect(rs.filter((r) => r.ok)).toHaveLength(10);
      const refused = rs.find((r) => !r.ok);
      expect(refused).toMatchObject({ ok: false, code: "workspace_limit_reached" });
      expect(refused && !refused.ok && refused.message).toContain("Contact your workspace owner or administrator");
      expect(await workspaceSpending(db, ws)).toMatchObject({ limit: 10, used: 10, remaining: 0, percent: 100 });
      // A reservation can't pass it either. Balance and allowance are separate: 190 credits remain.
      expect(await hold(db, { workspaceId: ws, actor: { type: "customer", id: "u1" }, line: { actionKey: "b2b.email_reveal", quantity: 1 }, idempotencyKey: "own-hold", minutes: 15 })).toMatchObject({ ok: false, code: "workspace_limit_reached" });
      expect((await db.prepare("SELECT SUM(remaining) AS n FROM credit_lots WHERE workspace_id = ?").bind(ws).first<{ n: number }>())?.n).toBe(190);

      // The lower of owner limit and admin cap applies.
      expect(await setOwnerLimit(db, ws, "u1", 50)).toEqual({ ok: true });
      expect(await setWorkspaceCap(db, ADMIN, ws, 12, "Limits test admin cap")).toEqual({ ok: true });
      expect(await workspaceSpending(db, ws)).toMatchObject({ ownerLimit: 50, adminLimit: 12, limit: 12, remaining: 2 });
      expect((await Promise.all([reveal(db, ws, "u2", "cap-1"), reveal(db, ws, "u2", "cap-2"), reveal(db, ws, "u2", "cap-3")])).filter((r) => r.ok)).toHaveLength(2);
      await setWorkspaceCap(db, ADMIN, ws, null, "Limits test admin cap off");

      // Member limit and pause.
      expect(await setMemberSpending(db, ws, "u2", "u1", { spendingEnabled: true, monthlyLimit: 6 })).toEqual({ ok: true });
      const used2 = (await db.prepare("SELECT used FROM credit_member_usage WHERE workspace_id = ? AND user_id = 'u2'").bind(ws).first<{ used: number }>())!.used;
      const m = await Promise.all(Array.from({ length: 4 }, (_, i) => reveal(db, ws, "u2", `mem-${i}`)));
      expect(m.filter((r) => r.ok)).toHaveLength(Math.max(0, 6 - used2));
      expect(m.find((r) => !r.ok)).toMatchObject({ code: "member_limit_reached" });
      expect(await setMemberSpending(db, ws, "u3", "u1", { spendingEnabled: false, monthlyLimit: null })).toEqual({ ok: true });
      expect(await reveal(db, ws, "u3", "paused-1")).toMatchObject({ ok: false, code: "member_spending_disabled" });
      expect(await setMemberSpending(db, ws, "u3", "u1", { spendingEnabled: true, monthlyLimit: null })).toEqual({ ok: true });
      expect(await reveal(db, ws, "u3", "resumed-1")).toMatchObject({ ok: true });
      // Removing the owner limit, and invalid values.
      expect(await setOwnerLimit(db, ws, "u1", null)).toEqual({ ok: true });
      expect(await setOwnerLimit(db, ws, "u1", "-3")).toMatchObject({ ok: false, status: 400 });
      expect(await setOwnerLimit(db, ws, "u1", "1.5")).toMatchObject({ ok: false, status: 400 });
      expect((await workspaceSpending(db, ws)).limit).toBeNull();

      // History: every change with its previous value; an unchanged value writes nothing.
      const h = await limitHistory(db, ws);
      const owner = h.filter((x) => x.scope === "workspace_owner").reverse().map((x) => [x.previous, x.value]);
      expect(owner).toEqual([[null, 10], [10, 50], [50, null]]);
      expect(h.filter((x) => x.scope === "workspace_admin").reverse().map((x) => [x.previous, x.value, x.changedBy])).toEqual([[null, 12, "admin:ops@uaegtm.example"], [12, null, "admin:ops@uaegtm.example"]]);
      expect(h.filter((x) => x.scope === "member_spending" && x.userId === "u3").reverse().map((x) => [x.previous, x.value])).toEqual([[1, 0], [0, 1]]);
      expect(h.filter((x) => x.scope === "member_limit" && x.userId === "u3")).toHaveLength(0);
      await expect(db.prepare("DELETE FROM credit_limit_history").run()).rejects.toThrow(/history_append_only/);
      const ev = await db.prepare("SELECT action FROM workspace_events WHERE workspace_id = ? AND action LIKE 'credits.%' ORDER BY created_at").bind(ws).all<{ action: string }>();
      expect(ev.results.map((e) => e.action)).toEqual(expect.arrayContaining(["credits.owner_limit_changed", "credits.owner_limit_removed", "credits.member_spending_paused", "credits.member_spending_resumed", "credits.member_limit_changed"]));

      // Alerts: owner limit at 100% (refused charges exist) → one email per recipient; a second run sends nothing.
      await setOwnerLimit(db, ws, "u1", (await workspaceSpending(db, ws)).used);
      const sent: string[] = [];
      const send = async (_e: unknown, m: { to: string; subject: string }) => { sent.push(`${m.to}|${m.subject}`); return { ok: true as const }; };
      await runNotifications({ core: db, env: { APP_ENV: "production" } as never, send: send as never });
      const wsMail = sent.filter((s) => s.includes("monthly spending limit"));
      expect(wsMail.map((s) => s.split("|")[0]).sort()).toEqual(["u1@example.com", "u3@example.com"]);
      expect(wsMail.every((s) => s.includes("100%"))).toBe(true);
      // u2's allowance (6) is used up: owner, admin and u2 hear about it.
      expect(sent.filter((s) => s.includes("allowance")).map((s) => s.split("|")[0]).sort()).toEqual(["u1@example.com", "u2@example.com", "u3@example.com"]);
      const n = sent.length;
      await runNotifications({ core: db, env: { APP_ENV: "production" } as never, send: send as never });
      expect(sent).toHaveLength(n);
      // 80% was marked done rather than sent.
      expect((await db.prepare("SELECT COUNT(*) AS n FROM notification_log WHERE dedupe_key LIKE 'spending:ws:%:80:%' AND status = 'skipped'").first<{ n: number }>())?.n).toBe(2);

      const [r] = await reconcile(db, ws);
      expect(r).toMatchObject({ ok: true });
    } finally {
      await p.dispose();
    }
  }, 180_000);
});
