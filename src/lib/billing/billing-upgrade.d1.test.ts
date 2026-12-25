// Migration 0021 (billing) on a database that already has workspaces, credits and spending, on the
// real D1 engine: nothing existing changes, and billing then works on top of it. Synthetic data.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { grant, spend } from "@/lib/credits/ledger";
import { changePrice, listPricedActions } from "@/lib/credits/prices";
import { reconcile } from "@/lib/credits/reports";
import type { Db } from "@/lib/db/types";
import { createWorkspace } from "@/lib/workspaces/service";
import { fakeProvider, newWorld, signedRequest, stripeEvent, WEBHOOK_SECRET } from "./billing.testutil";
import { intakeWebhook, processEvent } from "./core";
import { startCheckout } from "./orders";
import { saveBilling } from "./settings";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-billing-upgrade-"));
const migrations = join(dir, "core");
const cfg = join(dir, "wrangler.json");
const ADMIN = { email: "test-admin@example.com" };
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const apply = () => execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "DB", "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env, stdio: "pipe" });
const copyUpTo = (last: string | null) => {
  for (const f of readdirSync(join(ROOT, "migrations/core")).filter((f) => f.endsWith(".sql")).sort()) if (last === null || f < last) copyFileSync(join(ROOT, "migrations/core", f), join(migrations, f));
};
const open = async () => {
  const p = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  return { p, db: (p.env as { DB: unknown }).DB as Db };
};
const EXISTING = ["workspaces", "workspace_members", "credit_accounts", "credit_ledger", "credit_lots", "credit_lot_moves", "credit_prices", "admin_audit_log"];

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("0021 on a database with credit history", () => {
  it("leaves existing rows unchanged, then sells credits on top of them", async () => {
    mkdirSync(migrations);
    writeFileSync(cfg, JSON.stringify({ name: "uaegtm-billing-upgrade", compatibility_date: "2026-12-01", d1_databases: [{ binding: "DB", database_name: "billing-upgrade", database_id: "00000000-0000-4000-8000-000000000041", migrations_dir: migrations }] }));
    copyUpTo("0021");
    apply();

    let { p, db } = await open();
    // Today's workspace and credit code reads workspaces.restricted_at and the workspace cap counters
    // (core/0032, owner limit 0037). Production applies migrations before new code runs; to write history "as the app did"
    // on this older schema, add those for the setup and drop them again before anything is compared.
    await db.batch([
      db.prepare("ALTER TABLE workspaces ADD COLUMN restricted_at TEXT"),
      db.prepare("CREATE TABLE credit_workspace_limits (workspace_id TEXT PRIMARY KEY, monthly_limit INTEGER, updated_by TEXT, updated_at TEXT)"),
      db.prepare("CREATE TABLE credit_workspace_usage (workspace_id TEXT NOT NULL, month TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0, updated_at TEXT, PRIMARY KEY (workspace_id, month))"),
      db.prepare("CREATE TABLE credit_workspace_owner_limits (workspace_id TEXT PRIMARY KEY, monthly_limit INTEGER, updated_by TEXT, updated_at TEXT)"), // core/0037
    ]);
    for (const a of await listPricedActions(db)) {
      const r = await changePrice(db, ADMIN, a.key, { credits: 1, description: "Test value (upgrade)", enabled: true, isTest: true, effectiveAt: "", reason: "Enable for upgrade test" });
      if (!r.ok) throw new Error(r.message);
    }
    const at = new Date().toISOString();
    await db.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('u1', 'Tester', 'u1@example.com', 1, ?, ?)`).bind(at, at).run();
    const owner = { userId: "u1", email: "u1@example.com", emailVerified: true };
    const w = await createWorkspace(db, owner, { name: "Upgrade", website: null, industry: null, companySize: null, primaryUse: "sales" });
    if (!w.ok) throw new Error(w.error);
    const ws = w.workspace.id;
    await grant(db, { workspaceId: ws, source: "admin_grant", credits: 50, expiresAt: null, actor: { type: "admin", id: ADMIN.email }, reason: "Before billing", idempotencyKey: "upgrade-grant-1" });
    expect((await spend(db, { workspaceId: ws, actor: { type: "customer", id: "u1" }, lines: [{ actionKey: "b2b.email_reveal", quantity: 7 }], idempotencyKey: "upgrade-spend-1" })).ok).toBe(true);
    const snapshot = async () => Object.fromEntries(await Promise.all(EXISTING.map(async (t) => [t, (await db.prepare(`SELECT * FROM "${t}" ORDER BY rowid`).all()).results])));
    await db.batch([db.prepare("ALTER TABLE workspaces DROP COLUMN restricted_at"), db.prepare("DROP TABLE credit_workspace_limits"), db.prepare("DROP TABLE credit_workspace_usage"), db.prepare("DROP TABLE credit_workspace_owner_limits")]);
    const before = await snapshot();
    expect(await db.prepare("SELECT name FROM sqlite_master WHERE name LIKE 'billing_%'").all()).toMatchObject({ results: [] });
    await p.dispose();

    copyUpTo(null);
    apply();
    ({ p, db } = await open());
    try {
      // Later migrations may add columns (e.g. 0025 adds workspaces.logo_key, NULL for old rows):
      // every value that existed before must be unchanged, and any added column must be empty.
      const after = await snapshot();
      for (const t of EXISTING) {
        const rows = after[t] as Record<string, unknown>[];
        const old = before[t] as Record<string, unknown>[];
        expect(rows.length).toBe(old.length);
        rows.forEach((r, i) => {
          for (const [k, v] of Object.entries(r)) if (!(k in old[i])) expect(v).toBeNull();
          expect(Object.fromEntries(Object.keys(old[i]).map((k) => [k, r[k]]))).toEqual(old[i]);
        });
      }
      expect(((await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table' AND name LIKE 'billing_%'").first()) as { n: number }).n).toBe(9);
      // Seeded packs and prices are test-only.
      expect(await db.prepare("SELECT COUNT(*) AS n FROM billing_prices WHERE is_test <> 1").first()).toEqual({ n: 0 });
      expect(await db.prepare("SELECT pack_id, amount_minor, currency, is_test FROM billing_prices WHERE pack_id IN ('pack_100', 'pack_500', 'pack_1000') ORDER BY amount_minor").all()).toMatchObject({
        results: [
          { pack_id: "pack_100", amount_minor: 1000, currency: "AED", is_test: 1 },
          { pack_id: "pack_500", amount_minor: 4500, currency: "AED", is_test: 1 },
          { pack_id: "pack_1000", amount_minor: 8000, currency: "AED", is_test: 1 },
        ],
      });
      // Billing works on the upgraded database and leaves the earlier history intact.
      const world = newWorld();
      const deps = { core: db, appEnv: "staging", providers: { stripe: fakeProvider(world) } };
      await saveBilling(db, { enabled: true, providers: { stripe: { enabled: true }, dodo: { enabled: false } }, defaultProvider: "stripe" }, ADMIN);
      // The original test pack (hidden by core/0029) is switched back on for this check.
      await db.prepare("UPDATE billing_packs SET active = 1 WHERE id = 'pack_100'").run();
      const c = await startCheckout(deps, { actor: owner }, ws, { packId: "pack_100", idempotencyKey: "upgrade-checkout-0001" }, "https://staging.test");
      if (!c.ok) throw new Error(c.error);
      const s = [...world.sessions.values()][0];
      Object.assign(s, { status: "paid", providerPaymentId: "pi_upgrade" });
      const r = await intakeWebhook(db, deps.providers.stripe!, signedRequest(stripeEvent("checkout.session.completed", s.sessionId)), [WEBHOOK_SECRET], new Date());
      expect(await processEvent(deps, r.eventRowId!)).toEqual({ status: "processed", detail: "granted" });
      expect(((await db.prepare("SELECT balance FROM credit_accounts WHERE workspace_id = ?").bind(ws).first()) as { balance: number }).balance).toBe(143);
      expect((await reconcile(db, ws))[0]).toMatchObject({ ok: true });
    } finally {
      await p.dispose();
    }
  });
});
