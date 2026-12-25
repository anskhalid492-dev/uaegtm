// Team Usage Reports on the real D1 engine: every figure reconciles with the ledger. Charges, a settled
// reservation (charged to the member who started it), a released one (nothing), a live one (reserved, not
// consumed) and a refund (subtracted from the member it belongs to); another workspace never leaks in.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { grant, hold, refund, releaseHold, settleHold, spend } from "@/lib/credits/ledger";
import { changePrice, listPricedActions } from "@/lib/credits/prices";
import type { Db } from "@/lib/db/types";
import { periodOf, usageActivity, usageReport } from "./usage-report";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-usage-"));
const migrations = join(dir, "core");
const cfg = join(dir, "wrangler.json");
const ADMIN = { email: "ops@uaegtm.example" };
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("team usage report", () => {
  it("reconciles with the ledger, attributes refunds and settled holds, keeps reservations apart and workspaces separate", async () => {
    mkdirSync(migrations);
    for (const f of readdirSync(join(ROOT, "migrations/core")).filter((f) => f.endsWith(".sql"))) copyFileSync(join(ROOT, "migrations/core", f), join(migrations, f));
    writeFileSync(cfg, JSON.stringify({ name: "uaegtm-usage", compatibility_date: "2026-12-01", d1_databases: [{ binding: "DB", database_name: "usage", database_id: "00000000-0000-4000-8000-000000000038", migrations_dir: migrations }] }));
    execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env, stdio: "pipe" });
    const p = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
    const db = (p.env as { DB: unknown }).DB as Db;
    try {
      const at = new Date().toISOString();
      for (const u of ["a", "b", "c", "x"]) await db.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).bind(u, `User ${u}`, `${u}@example.com`, at, at).run();
      await db.batch([
        db.prepare("INSERT INTO workspaces (id, name, slug, created_by, created_at, updated_at) VALUES ('w1', 'One', 'one', 'a', ?, ?), ('w2', 'Two', 'two', 'x', ?, ?)").bind(at, at, at, at),
        db.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES ('w1', 'a', 'owner', ?), ('w1', 'b', 'member', ?), ('w1', 'c', 'admin', ?), ('w2', 'x', 'owner', ?)").bind(at, at, at, at),
      ]);
      const prices: Record<string, number> = { "b2b.email_reveal": 1, "b2b.phone_reveal": 2 };
      for (const a of await listPricedActions(db)) {
        const r = await changePrice(db, ADMIN, a.key, { credits: prices[a.key] ?? 3, description: "Test value (usage)", enabled: true, isTest: true, effectiveAt: "", reason: "Enable for usage test" });
        if (!r.ok) throw new Error(r.message);
      }
      for (const w of ["w1", "w2"]) await grant(db, { workspaceId: w, source: "purchase", credits: 500, expiresAt: null, actor: { type: "billing", id: null }, reason: "Usage test", idempotencyKey: `g-${w}` });
      const sp = (w: string, u: string, action: string, q: number, key: string) => spend(db, { workspaceId: w, actor: { type: "customer", id: u }, lines: [{ actionKey: action, quantity: q }], idempotencyKey: key });
      // a: 3 email (3) + 2 phone (4); b: 5 email (5) of which one entry of 2 is refunded; w2: x spends 50.
      expect(await sp("w1", "a", "b2b.email_reveal", 3, "a1")).toMatchObject({ ok: true });
      expect(await sp("w1", "a", "b2b.phone_reveal", 2, "a2")).toMatchObject({ ok: true });
      expect(await sp("w1", "b", "b2b.email_reveal", 3, "b1")).toMatchObject({ ok: true });
      const b2 = await sp("w1", "b", "b2b.email_reveal", 2, "b2");
      if (!b2.ok) throw new Error("spend failed");
      expect(await refund(db, ADMIN, "w1", b2.entryIds[0], "Duplicate reveal", "r1")).toMatchObject({ ok: true });
      expect(await sp("w2", "x", "b2b.email_reveal", 50, "x1")).toMatchObject({ ok: true });
      // c: a reservation settled for 4 of 6, one released, one still live (3).
      const h1 = await hold(db, { workspaceId: "w1", actor: { type: "customer", id: "c" }, line: { actionKey: "platform.csv_export", quantity: 2 }, idempotencyKey: "h1", minutes: 15 });
      const h2 = await hold(db, { workspaceId: "w1", actor: { type: "customer", id: "c" }, line: { actionKey: "platform.csv_export", quantity: 1 }, idempotencyKey: "h2", minutes: 15 });
      const h3 = await hold(db, { workspaceId: "w1", actor: { type: "customer", id: "c" }, line: { actionKey: "platform.csv_export", quantity: 1 }, idempotencyKey: "h3", minutes: 15 });
      if (!h1.ok || !h2.ok || !h3.ok) throw new Error("hold failed");
      expect(await settleHold(db, h1.holdId!, 4)).toMatchObject({ ok: true });
      expect(await releaseHold(db, h2.holdId!, "Export failed")).toMatchObject({ ok: true });

      const per = periodOf(null, null);
      const r = await usageReport(db, "w1", { from: per.from, to: per.to }, "day");
      // The ledger's own sum of charged credits for customers in w1.
      const ledger = (await db.prepare("SELECT SUM(charged) AS n FROM credit_ledger WHERE workspace_id = 'w1'").first<{ n: number }>())!.n;
      expect(r.totals.consumed).toBe(ledger);
      expect(r.totals.consumed).toBe(7 + 3 + 4); // a 7, b 5 − 2 refunded, c 4
      expect(r.allTime).toBe(ledger);
      const by = Object.fromEntries(r.members.map((m) => [m.userId, m]));
      expect(by.a).toMatchObject({ total: 7, email_: 3, phone: 4, share: 50 });
      expect(by.b).toMatchObject({ total: 3, email_: 3, phone: 0 });
      expect(by.c).toMatchObject({ total: 4, other: 4, reserved: 3 });
      expect(r.reservedNow).toBe(3);
      expect(r.totals).toMatchObject({ email: 6, phone: 4, other: 4, refunds: 1 });
      expect(r.members.map((m) => m.userId)).not.toContain("x");
      expect(r.series.reduce((s, x) => s + x.credits, 0)).toBe(ledger);
      expect(r.actions.reduce((s, x) => s + x.credits, 0)).toBe(ledger);
      expect(r).toMatchObject({ activeMembers: 3, memberCount: 3 });

      // Filters: one member, a role, an action; each still adds up.
      expect((await usageReport(db, "w1", { from: per.from, to: per.to, userId: "b" }, "week")).totals.consumed).toBe(3);
      expect((await usageReport(db, "w1", { from: per.from, to: per.to, role: "owner" }, "month")).totals.consumed).toBe(7);
      expect((await usageReport(db, "w1", { from: per.from, to: per.to, action: "b2b.phone_reveal" }, "day")).totals.consumed).toBe(4);
      // A period that ended before the activity shows nothing.
      const old = periodOf("2025-01-01", "2025-01-31");
      expect((await usageReport(db, "w1", { from: old.from, to: old.to }, "day")).totals.consumed).toBe(0);

      // Activity: each charged entry once; the refunded one is marked; the refund belongs to b.
      const act = await usageActivity(db, "w1", { from: per.from, to: per.to }, { limit: 3 });
      const all = [...act.rows, ...(await usageActivity(db, "w1", { from: per.from, to: per.to }, { before: act.nextBefore })).rows];
      expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
      expect(all.reduce((s, x) => s + x.credits, 0)).toBe(ledger);
      expect(all.find((x) => x.status === "Refund")).toMatchObject({ userId: "b", credits: -2 });
      expect(all.filter((x) => x.status === "Charged, later refunded")).toHaveLength(1);
    } finally {
      await p.dispose();
    }
  }, 180_000);
});
