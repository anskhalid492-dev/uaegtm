// Credit integrity on the real Cloudflare D1 engine (local workerd via Wrangler), with the same
// migrations the build applies. Run: npm run test:d1 (also in CI).
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Db } from "@/lib/db/types";
import { createWorkspace } from "@/lib/workspaces/service";
import {
  extendHold,
  grant,
  hold,
  releaseHold,
  setMemberLimit,
  settleHold,
  spend,
  sweepCredits,
} from "./ledger";
import { changePrice, listPricedActions } from "./prices";
import { creditSummary, reconcile } from "./reports";
import {
  confirmUnlock,
  entitledFields,
  quoteUnlock,
  type PrivacyPort,
} from "./unlocks";
import { testPrivacyKeys } from "@/lib/privacy/keys";
import { memoryJournal } from "@/lib/privacy/journal";
import { unlockPrivacy } from "@/lib/privacy/adapters";
import {
  applySuppression,
  suppressedIdentifiers,
  type PrivacyCtx,
} from "@/lib/privacy/suppression";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-d1-"));
let proxy: Awaited<ReturnType<typeof getPlatformProxy>>;
let db: Db;
const ADMIN = { email: "test-admin@example.com" };
let n = 0;
const key = () => `d1-${++n}`;
const none: PrivacyPort = { check: async () => new Map() };

async function workspace() {
  const id = `user${++n}`;
  const at = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, 'Tester', ?, 1, ?, ?)`,
    )
    .bind(id, `${id}@example.com`, at, at)
    .run();
  const w = await createWorkspace(
    db,
    { userId: id, email: `${id}@example.com`, emailVerified: true },
    {
      name: `Workspace ${n}`,
      website: null,
      industry: null,
      companySize: null,
      primaryUse: "sales",
    },
  );
  if (!w.ok) throw new Error(w.error);
  return { ws: w.workspace.id, user: { type: "customer" as const, id } };
}
const give = (ws: string, credits: number, expiresAt: string | null = null) =>
  grant(db, {
    workspaceId: ws,
    source: "admin_grant",
    credits,
    expiresAt,
    actor: { type: "admin", id: ADMIN.email },
    reason: "D1 test grant",
    idempotencyKey: key(),
  });
const ok = async (ws: string) =>
  expect((await reconcile(db, ws))[0]).toMatchObject({ ok: true });

beforeAll(async () => {
  const cfg = join(dir, "wrangler.json");
  writeFileSync(
    cfg,
    JSON.stringify({
      name: "uaegtm-credits-d1-test",
      compatibility_date: "2026-12-01",
      d1_databases: [
        {
          binding: "DB",
          database_name: "credits-d1-test",
          database_id: "00000000-0000-4000-8000-000000000000",
          migrations_dir: join(ROOT, "migrations/core"),
        },
        // Stands in for a database restored from before the privacy tests ran.
        {
          binding: "RESTORED",
          database_name: "restored-d1-test",
          database_id: "00000000-0000-4000-8000-000000000001",
          migrations_dir: join(ROOT, "migrations/core"),
        },
      ],
    }),
  );
  for (const b of ["DB", "RESTORED"])
    execFileSync(
      "npx",
      [
        "wrangler",
        "d1",
        "migrations",
        "apply",
        b,
        "--local",
        "--persist-to",
        join(dir, "state"),
        "-c",
        cfg,
      ],
      {
        cwd: ROOT,
        env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
        stdio: "pipe",
      },
    );
  proxy = await getPlatformProxy({
    configPath: cfg,
    persist: { path: join(dir, "state", "v3") },
  });
  db = (proxy.env as { DB: unknown }).DB as Db;
  for (const a of await listPricedActions(db)) {
    const r = await changePrice(db, ADMIN, a.key, {
      credits: 1,
      description: "Test value (D1 tests)",
      enabled: true,
      isTest: true,
      effectiveAt: "",
      reason: "Enable for D1 tests",
    });
    if (!r.ok) throw new Error(r.message);
  }
});

afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

describe("credits on the real D1 engine", () => {
  it("applies the same migrations; history tables reject edits and deletes", async () => {
    const { ws } = await workspace();
    await give(ws, 3);
    await expect(
      db.prepare("UPDATE credit_ledger SET amount = 999").run(),
    ).rejects.toThrow(/ledger_append_only/);
    await expect(
      db.prepare("DELETE FROM credit_lot_moves").run(),
    ).rejects.toThrow(/ledger_append_only/);
    await expect(
      db.prepare("UPDATE credit_prices SET credits = 0").run(),
    ).rejects.toThrow(/prices_append_only/);
    await ok(ws);
  });

  it("20 simultaneous spends against 5 credits: exactly 5 succeed, never negative", async () => {
    const { ws, user } = await workspace();
    await give(ws, 5);
    const rs = await Promise.all(
      Array.from({ length: 20 }, () =>
        spend(db, {
          workspaceId: ws,
          actor: user,
          lines: [{ actionKey: "b2b.email_reveal", quantity: 1 }],
          idempotencyKey: key(),
        }),
      ),
    );
    expect(rs.filter((r) => r.ok)).toHaveLength(5);
    expect((await creditSummary(db, ws)).available).toBe(0);
    await ok(ws);
  });

  it("duplicate requests are charged once; a reused key with different parameters is refused", async () => {
    const { ws, user } = await workspace();
    await give(ws, 10);
    const k = key();
    const rs = await Promise.all(
      Array.from({ length: 5 }, () =>
        spend(db, {
          workspaceId: ws,
          actor: user,
          lines: [{ actionKey: "b2b.email_reveal", quantity: 2 }],
          idempotencyKey: k,
        }),
      ),
    );
    expect(rs.every((r) => r.ok)).toBe(true);
    expect((await creditSummary(db, ws)).available).toBe(8);
    expect(
      await spend(db, {
        workspaceId: ws,
        actor: user,
        lines: [{ actionKey: "b2b.email_reveal", quantity: 3 }],
        idempotencyKey: k,
      }),
    ).toMatchObject({ ok: false, code: "idempotency_mismatch" });
    await ok(ws);
  });

  it("a failing statement rolls back the whole batch (atomic)", async () => {
    const { ws, user } = await workspace();
    await give(ws, 3);
    await expect(
      spend(db, {
        workspaceId: ws,
        actor: user,
        lines: [{ actionKey: "b2b.email_reveal", quantity: 1 }],
        idempotencyKey: key(),
        after: () => [
          db
            .prepare(
              "INSERT INTO unlocks (workspace_id, product, record_type, record_id, field, entry_id, unlocked_at) VALUES (?, 'b2b', 'person', 'p', 'email', 'no-such-entry', 'x')",
            )
            .bind(ws),
        ],
      }),
    ).rejects.toThrow(/FOREIGN KEY/);
    expect((await creditSummary(db, ws)).available).toBe(3);
    await ok(ws);
  });

  it("simultaneous unlocks of the same fields charge once", async () => {
    const { ws, user } = await workspace();
    await give(ws, 10);
    const items = ["a", "b", "c"].map((id) => ({
      product: "b2b",
      recordType: "person",
      recordId: id,
      fields: ["email"],
    }));
    const q = (await quoteUnlock(db, ws, items, none)) as {
      quote: { token: string };
    };
    const rs = await Promise.all(
      Array.from({ length: 4 }, () =>
        confirmUnlock(db, user, ws, items, q.quote.token, key(), none),
      ),
    );
    expect(rs.every((r) => r.ok)).toBe(true);
    expect((await creditSummary(db, ws)).available).toBe(7);
    expect(
      await db
        .prepare("SELECT COUNT(*) AS n FROM unlocks WHERE workspace_id = ?")
        .bind(ws)
        .first(),
    ).toEqual({ n: 3 });
    await ok(ws);
  });

  it("contact-point reveals (product identity): double clicks charge once, and the unlock stays in its workspace", async () => {
    const a = await workspace();
    const b = await workspace();
    await give(a.ws, 10);
    await give(b.ws, 10);
    const items = [
      {
        product: "identity" as const,
        recordType: "cp",
        recordId: "cp_aaaaaaaaaaaaaaaaaaaaaaaa",
        fields: ["email"],
      },
      {
        product: "identity" as const,
        recordType: "cp",
        recordId: "cp_bbbbbbbbbbbbbbbbbbbbbbbb",
        fields: ["phone"],
      },
    ];
    const q = (await quoteUnlock(db, a.ws, items, none)) as {
      quote: { token: string; total: number };
    };
    expect(q.quote.total).toBe(2);
    const rs = await Promise.all(
      Array.from({ length: 5 }, () =>
        confirmUnlock(db, a.user, a.ws, items, q.quote.token, key(), none),
      ),
    );
    expect(rs.every((r) => r.ok)).toBe(true);
    expect((await creditSummary(db, a.ws)).available).toBe(8);
    // Workspace B has unlocked nothing and is charged in full for the same contact points.
    const refs = items.map(({ product, recordType, recordId }) => ({
      product,
      recordType,
      recordId,
    }));
    expect((await entitledFields(db, a.ws, refs, none)).size).toBe(2);
    expect((await entitledFields(db, b.ws, refs, none)).size).toBe(0);
    const qb = (await quoteUnlock(db, b.ws, items, none)) as {
      quote: { total: number };
    };
    expect(qb.quote.total).toBe(2);
    await ok(a.ws);
    await ok(b.ws);
  });

  it("settle and release racing on one hold: exactly one wins", async () => {
    const { ws, user } = await workspace();
    await give(ws, 10);
    const h = (await hold(db, {
      workspaceId: ws,
      actor: user,
      line: { actionKey: "b2b.email_reveal", quantity: 4 },
      idempotencyKey: key(),
      minutes: 15,
    })) as { holdId: string };
    const rs = await Promise.all([
      settleHold(db, h.holdId, 2),
      releaseHold(db, h.holdId, "failed"),
      releaseHold(db, h.holdId, "failed"),
    ]);
    expect(rs.filter((r) => r.ok && !r.replayed).length).toBe(1);
    expect((await creditSummary(db, ws)).reserved).toBe(0);
    await ok(ws);
  });

  it("expired allocations: never spendable, and releases into them are forfeited", async () => {
    const { ws, user } = await workspace();
    const soon = (await give(
      ws,
      4,
      new Date(Date.now() + 86_400_000).toISOString(),
    )) as { lotId: string };
    await give(ws, 5);
    const h = (await hold(db, {
      workspaceId: ws,
      actor: user,
      line: { actionKey: "b2b.email_reveal", quantity: 6 },
      idempotencyKey: key(),
      minutes: 15,
    })) as { holdId: string };
    await db
      .prepare("UPDATE credit_lots SET expires_at = ? WHERE id = ?")
      .bind(new Date(Date.now() - 1000).toISOString(), soon.lotId)
      .run();
    expect(await releaseHold(db, h.holdId, "failed")).toMatchObject({
      ok: true,
      returned: 2,
      forfeited: 4,
    });
    expect((await creditSummary(db, ws)).available).toBe(5);
    await ok(ws);
  });

  it("cleanup leaves running jobs alone and releases abandoned ones", async () => {
    const { ws, user } = await workspace();
    await give(ws, 10);
    const running = (await hold(db, {
      workspaceId: ws,
      actor: user,
      line: { actionKey: "b2b.email_reveal", quantity: 1 },
      idempotencyKey: key(),
      minutes: 1,
    })) as { holdId: string };
    const abandoned = (await hold(db, {
      workspaceId: ws,
      actor: user,
      line: { actionKey: "b2b.email_reveal", quantity: 1 },
      idempotencyKey: key(),
      minutes: 1,
    })) as { holdId: string };
    await extendHold(db, running.holdId, 60);
    await sweepCredits(db, {
      graceMinutes: 5,
      now: new Date(Date.now() + 10 * 60_000),
    });
    expect(
      await db
        .prepare("SELECT status FROM credit_holds WHERE id = ?")
        .bind(running.holdId)
        .first(),
    ).toEqual({ status: "held" });
    expect(
      await db
        .prepare("SELECT status FROM credit_holds WHERE id = ?")
        .bind(abandoned.holdId)
        .first(),
    ).toEqual({ status: "timed_out" });
    await ok(ws);
  });

  it("regression: 15 simultaneous charges never take a member past a monthly limit of 4", async () => {
    const { ws, user } = await workspace();
    await give(ws, 50);
    await setMemberLimit(db, ws, user.id, "owner", {
      spendingEnabled: true,
      monthlyLimit: 4,
    });
    const rs = await Promise.all(
      Array.from({ length: 15 }, () =>
        spend(db, {
          workspaceId: ws,
          actor: user,
          lines: [{ actionKey: "b2b.email_reveal", quantity: 1 }],
          idempotencyKey: key(),
        }),
      ),
    );
    expect(rs.filter((r) => r.ok)).toHaveLength(4);
    expect(
      rs
        .filter((r) => !r.ok)
        .every((r) => !r.ok && r.code === "member_limit_reached"),
    ).toBe(true);
    expect(
      await db
        .prepare(
          "SELECT used FROM credit_member_usage WHERE workspace_id = ? AND user_id = ?",
        )
        .bind(ws, user.id)
        .first(),
    ).toEqual({ used: 4 });
    await ok(ws);
  });

  it("suspended workspaces can't spend", async () => {
    const { ws, user } = await workspace();
    await give(ws, 3);
    await db
      .prepare("UPDATE workspaces SET status = 'suspended' WHERE id = ?")
      .bind(ws)
      .run();
    expect(
      await spend(db, {
        workspaceId: ws,
        actor: user,
        lines: [{ actionKey: "b2b.email_reveal", quantity: 1 }],
        idempotencyKey: key(),
      }),
    ).toMatchObject({ ok: false, code: "forbidden" });
  });
});

describe("privacy (2.6a) on real D1", () => {
  let ctx: PrivacyCtx;
  beforeAll(async () => {
    ctx = {
      core: db,
      keys: await testPrivacyKeys("d1"),
      journal: memoryJournal(),
    };
  });
  const person = (id: string, fields = ["email"]) => ({
    product: "b2b",
    recordType: "person",
    recordId: id,
    fields,
  });

  it("a removal racing a reveal: nothing suppressed is ever unlocked, and nothing is charged for it", async () => {
    for (let round = 0; round < 5; round++) {
      const { ws, user } = await workspace();
      await give(ws, 10);
      const port = unlockPrivacy(ctx);
      const id = `race-${round}`;
      const q = (await quoteUnlock(db, ws, [person(id)], port)) as {
        quote: { token: string };
      };
      const [reveal] = await Promise.all([
        confirmUnlock(db, user, ws, [person(id)], q.quote.token, key(), port),
        applySuppression(
          ctx,
          {
            target: { kind: "contact_id", ref: `b2b:person:${id}` },
            effect: "suppress",
            basis: "removal_request",
            reason: "Synthetic race",
          },
          "d1-test",
        ),
      ]);
      const unlocked = (await db
        .prepare("SELECT COUNT(*) AS n FROM unlocks WHERE workspace_id = ?")
        .bind(ws)
        .first<{ n: number }>())!.n;
      const charged = 10 - (await creditSummary(db, ws)).available;
      // Either the reveal committed first (then it is hidden from now on) or it was refused/charged nothing.
      expect(charged).toBe(unlocked);
      if (!reveal.ok) expect(unlocked).toBe(0);
      expect(
        await entitledFields(
          db,
          ws,
          [{ product: "b2b", recordType: "person", recordId: id }],
          port,
        ),
      ).toEqual(new Set());
      await ok(ws);
    }
  });

  it("suppression applies to every workspace, including ones that unlocked earlier", async () => {
    const a = await workspace();
    const b = await workspace();
    await give(a.ws, 5);
    await give(b.ws, 5);
    const port = unlockPrivacy(ctx);
    const qa = (await quoteUnlock(db, a.ws, [person("shared")], port)) as {
      quote: { token: string };
    };
    expect(
      await confirmUnlock(
        db,
        a.user,
        a.ws,
        [person("shared")],
        qa.quote.token,
        key(),
        port,
      ),
    ).toMatchObject({ ok: true });
    await applySuppression(
      ctx,
      {
        target: { kind: "contact_id", ref: "b2b:person:shared" },
        effect: "suppress",
        basis: "objection",
        reason: "Synthetic objection",
      },
      "d1-test",
    );
    expect(
      await entitledFields(
        db,
        a.ws,
        [{ product: "b2b", recordType: "person", recordId: "shared" }],
        port,
      ),
    ).toEqual(new Set());
    const qb = (await quoteUnlock(db, b.ws, [person("shared")], port)) as {
      quote: { total: number; unavailable: number };
    };
    expect(qb.quote).toMatchObject({ total: 0, unavailable: 1 });
  });

  it("an import racing a removal: whichever wins, the record is either not imported or blocked on every read", async () => {
    for (let i = 0; i < 5; i++) {
      const email = `race-import-${i}@example.test`;
      const [seen] = await Promise.all([
        suppressedIdentifiers(ctx, [{ kind: "email", value: email }]),
        applySuppression(
          ctx,
          {
            target: { kind: "email", value: email },
            effect: "suppress",
            basis: "removal_request",
            reason: "Synthetic race",
          },
          "d1-test",
        ),
      ]);
      // If the import checked first it stages the row (unpublished, never searchable); every later read is blocked.
      expect(seen.size <= 1).toBe(true);
      expect(
        (await suppressedIdentifiers(ctx, [{ kind: "email", value: email }]))
          .size,
      ).toBe(1);
    }
  });

  it("restore on the real engine: a restored database reconciles before serving, and an unacknowledged suppression is never reported as done", async () => {
    const restored = (proxy.env as { RESTORED: unknown }).RESTORED as Db;
    const journal = memoryJournal();
    const live = { ...ctx, journal };
    expect(
      await applySuppression(
        live,
        {
          target: { kind: "email", value: "restore-d1@example.test" },
          effect: "suppress",
          basis: "removal_request",
          reason: "Synthetic",
        },
        "d1-test",
      ),
    ).toMatchObject({ ok: true });
    journal.failWrites = true;
    expect(
      await applySuppression(
        live,
        {
          target: { kind: "email", value: "unacked-d1@example.test" },
          effect: "suppress",
          basis: "removal_request",
          reason: "Synthetic",
        },
        "d1-test",
      ),
    ).toMatchObject({ ok: false, code: "not_durable" });
    journal.failWrites = false;
    const rctx = { ...ctx, core: restored, journal };
    expect(
      (
        await suppressedIdentifiers(rctx, [
          { kind: "email", value: "restore-d1@example.test" },
        ])
      ).size,
    ).toBe(1);
    // Retry acknowledges it (now journalled), and from then on a restore keeps it too.
    expect(
      await applySuppression(
        live,
        {
          target: { kind: "email", value: "unacked-d1@example.test" },
          effect: "suppress",
          basis: "removal_request",
          reason: "Retry",
        },
        "d1-test",
      ),
    ).toMatchObject({ ok: true });
    expect(
      (
        await suppressedIdentifiers(rctx, [
          { kind: "email", value: "unacked-d1@example.test" },
        ])
      ).size,
    ).toBe(1);
    // Journal unreadable → fail closed on the real engine as well.
    journal.failReads = true;
    await expect(
      suppressedIdentifiers(rctx, [{ kind: "email", value: "x@example.test" }]),
    ).rejects.toThrow(/unavailable/);
    journal.failReads = false;
  });

  it("a suppressed identifier is blocked on re-import", async () => {
    await applySuppression(
      ctx,
      {
        target: { kind: "email", value: "reimport@example.test" },
        effect: "suppress",
        basis: "removal_request",
        reason: "Synthetic",
      },
      "d1-test",
    );
    const hit = await suppressedIdentifiers(ctx, [
      { kind: "email", value: "REIMPORT@example.test" },
      { kind: "email", value: "fine@example.test" },
    ]);
    expect([...hit]).toEqual(["email:REIMPORT@example.test"]);
  });
});
