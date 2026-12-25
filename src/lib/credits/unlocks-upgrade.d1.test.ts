// Migration 0019 rebuilds `unlocks` (to allow product 'identity'). On staging and production the
// table may already hold rows, so this upgrades a database with real history on the real D1 engine:
// every unlock must survive, its ledger reference must still be enforced, and the workspace must
// reconcile afterwards. Synthetic data only.
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Db } from "@/lib/db/types";
import { createWorkspace } from "@/lib/workspaces/service";
import { grant } from "./ledger";
import { changePrice, listPricedActions } from "./prices";
import { reconcile } from "./reports";
import { confirmUnlock, quoteUnlock, type PrivacyPort } from "./unlocks";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-unlocks-upgrade-"));
const migrations = join(dir, "core");
const cfg = join(dir, "wrangler.json");
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const apply = () =>
  execFileSync(
    "npx",
    [
      "wrangler",
      "d1",
      "migrations",
      "apply",
      "DB",
      "--local",
      "--persist-to",
      join(dir, "state"),
      "-c",
      cfg,
    ],
    { cwd: ROOT, env, stdio: "pipe" },
  );
const copyUpTo = (last: string | null) => {
  for (const f of readdirSync(join(ROOT, "migrations/core"))
    .filter((f) => f.endsWith(".sql"))
    .sort())
    if (last === null || f < last)
      copyFileSync(join(ROOT, "migrations/core", f), join(migrations, f));
};
const open = async () => {
  const p = await getPlatformProxy({
    configPath: cfg,
    persist: { path: join(dir, "state", "v3") },
  });
  return { p, db: (p.env as { DB: unknown }).DB as Db };
};
const none: PrivacyPort = { check: async () => new Map() };
const ADMIN = { email: "test-admin@example.com" };

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("0019 on a database with unlocks", () => {
  it("keeps every unlock and its ledger link, then accepts identity unlocks", async () => {
    mkdirSync(migrations);
    writeFileSync(
      cfg,
      JSON.stringify({
        name: "uaegtm-unlocks-upgrade",
        compatibility_date: "2026-12-01",
        d1_databases: [
          {
            binding: "DB",
            database_name: "unlocks-upgrade",
            database_id: "00000000-0000-4000-8000-000000000030",
            migrations_dir: migrations,
          },
        ],
      }),
    );
    copyUpTo("0019");
    apply();

    // History before the upgrade: a workspace that unlocked two b2b fields.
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
      const r = await changePrice(db, ADMIN, a.key, {
        credits: 1,
        description: "Test value (upgrade test)",
        enabled: true,
        isTest: true,
        effectiveAt: "",
        reason: "Enable for upgrade test",
      });
      if (!r.ok) throw new Error(r.message);
    }
    const at = new Date().toISOString();
    await db
      .prepare(
        `INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES ('u1', 'Tester', 'u1@example.com', 1, ?, ?)`,
      )
      .bind(at, at)
      .run();
    const w = await createWorkspace(
      db,
      { userId: "u1", email: "u1@example.com", emailVerified: true },
      {
        name: "Upgrade",
        website: null,
        industry: null,
        companySize: null,
        primaryUse: "sales",
      },
    );
    if (!w.ok) throw new Error(w.error);
    const ws = w.workspace.id;
    const user = { type: "customer" as const, id: "u1" };
    await grant(db, {
      workspaceId: ws,
      source: "admin_grant",
      credits: 10,
      expiresAt: null,
      actor: { type: "admin", id: ADMIN.email },
      reason: "upgrade test",
      idempotencyKey: "g1",
    });
    const before = [
      {
        product: "b2b" as const,
        recordType: "person",
        recordId: "p1",
        fields: ["email", "phone"],
      },
    ];
    const q1 = (await quoteUnlock(db, ws, before, none)) as {
      quote: { token: string };
    };
    expect(
      (await confirmUnlock(db, user, ws, before, q1.quote.token, "k1", none))
        .ok,
    ).toBe(true);
    const rowsBefore = await db
      .prepare("SELECT * FROM unlocks ORDER BY field")
      .all();
    await db.batch([db.prepare("ALTER TABLE workspaces DROP COLUMN restricted_at"), db.prepare("DROP TABLE credit_workspace_limits"), db.prepare("DROP TABLE credit_workspace_usage"), db.prepare("DROP TABLE credit_workspace_owner_limits")]);
    await p.dispose();

    copyUpTo(null);
    apply();
    ({ p, db } = await open());
    try {
      expect(
        (await db.prepare("SELECT * FROM unlocks ORDER BY field").all())
          .results,
      ).toEqual(rowsBefore.results);
      await expect(
        db
          .prepare(
            "INSERT INTO unlocks (workspace_id, product, record_type, record_id, field, entry_id, unlocked_at) VALUES (?, 'identity', 'cp', 'x', 'email', 'missing', ?)",
          )
          .bind(ws, at)
          .run(),
      ).rejects.toThrow(/FOREIGN KEY/);
      const after = [
        {
          product: "identity" as const,
          recordType: "cp",
          recordId: "cp_cccccccccccccccccccccccc",
          fields: ["email"],
        },
      ];
      const q2 = (await quoteUnlock(db, ws, after, none)) as {
        quote: { token: string };
      };
      expect(
        (await confirmUnlock(db, user, ws, after, q2.quote.token, "k2", none))
          .ok,
      ).toBe(true);
      expect(
        await db.prepare("SELECT COUNT(*) AS n FROM unlocks").first(),
      ).toEqual({ n: 3 });
      expect((await reconcile(db, ws))[0]).toMatchObject({ ok: true });
    } finally {
      await p.dispose();
    }
  });
});
