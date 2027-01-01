// Streamed exports and their settlement (C-56 §2, C-57) on a published synthetic batch. Covers the
// founder's required cases: interrupted downloads, repeated retries, expiry after 7 days, suppression
// changes between attempts, workspace isolation and concurrent download requests. Synthetic values only.
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_ACCESS,
  saveAccess,
  type AccessSettings,
} from "@/lib/access/settings";
import { grant } from "@/lib/credits/ledger";
import { changePrice } from "@/lib/credits/prices";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { addItems, createList } from "@/lib/lists/service";
import {
  normalizeB2BChunk,
  startB2BNormalize,
} from "@/lib/normalize/b2b-batch";
import {
  b2bPublicationReadiness,
  publishB2BBatch,
} from "@/lib/normalize/b2b-publish";
import { memoryHistory } from "@/lib/normalize/history.testutil";
import { applySuppression } from "@/lib/privacy/suppression";
import { generateB2B } from "@/lib/synthetic/b2b";
import type { Actor } from "@/lib/workspaces/model";
import { setRestriction } from "@/lib/workspaces/admin-manage";
import { createWorkspace } from "@/lib/workspaces/service";
import {
  confirmExport,
  expireExports,
  previewExport,
  startDownload,
  type ExportDeps,
} from "./exports";
import { contactFieldViews } from "./reveals";

const ADMIN = { email: "admin@example.com" };
let deps: ExportDeps;
let a: Actor;
let b: Actor;
let ws: string;
let ws2: string;
let people: string[];
let companies: string[];
type Raw = Db & {
  raw: {
    prepare(s: string): {
      run(...a: unknown[]): unknown;
      all(...a: unknown[]): unknown[];
    };
  };
};
const balance = async (w: string) =>
  (await deps.core
    .prepare(
      "SELECT COALESCE(SUM(remaining), 0) AS n FROM credit_lots WHERE workspace_id = ? AND status = 'active'",
    )
    .bind(w)
    .first<{ n: number }>())!.n;
const key = () => crypto.randomUUID().replace(/-/g, "");
const access = (s: Partial<AccessSettings>) =>
  saveAccess(
    deps.core,
    {
      ...DEFAULT_ACCESS,
      revealsEnabled: true,
      exportsEnabled: true,
      exportRequestsPerMinute: 60,
      exportsPerUserPerDay: 1000,
      ...s,
    },
    ADMIN,
  );

function user(core: Raw, email: string): Actor {
  const now = new Date().toISOString();
  const id = `u-${email.replace(/[^a-z0-9]/gi, "")}`;
  core.raw
    .prepare(
      `INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`,
    )
    .run(id, email, email, now, now);
  return { userId: id, email, emailVerified: true };
}

async function exportOf(
  actor: Actor,
  w: string,
  sel: Record<string, unknown>,
  d: ExportDeps = deps,
) {
  const p = await previewExport(d, actor, w, sel);
  if (!p.ok) throw new Error(p.message);
  const k = key();
  const c = await confirmExport(d, actor, w, sel, p.preview.quote.token, k);
  if (!c.ok) throw new Error(c.message);
  return {
    preview: p.preview,
    export: c.export,
    key: k,
    token: p.preview.quote.token,
  };
}

async function drain(s: ReadableStream<Uint8Array>): Promise<string> {
  return new Response(s).text();
}
const rows = (csv: string) => csv.replace(/^﻿/, "").trim().split("\r\n");
const download = (id: string) =>
  deps.core
    .prepare(
      "SELECT outcome, rows_written, rows_suppressed FROM export_downloads WHERE export_id = ? ORDER BY started_at, rowid",
    )
    .bind(id)
    .all<{ outcome: string; rows_written: number; rows_suppressed: number }>();

beforeAll(async () => {
  const { csv } = generateB2B({ people: 60, seed: 41 });
  const imp = await importCsvForTest(csv, {
    name: "Synthetic B2B exports",
    product: "b2b",
  });
  const identity = createTestDb("identity");
  const contactKeys = await testContactKeys();
  const nd = {
    core: imp.core,
    b2b: imp.intake,
    identity,
    contactKeys,
    privacy: imp.privacy,
    history: memoryHistory(),
    actor: "test",
  };
  const s = await startB2BNormalize(nd, imp.jobId, "test");
  if (!s.ok) throw new Error(s.error);
  for (let i = 0; i < 20; i++)
    if ((await normalizeB2BChunk(nd, s.batchId)).done) break;
  const ready = await b2bPublicationReadiness(
    { core: imp.core, b2b: imp.intake, identity, appEnv: "staging" },
    s.batchId,
  );
  await publishB2BBatch(
    { core: imp.core, b2b: imp.intake, identity, privacy: imp.privacy },
    s.batchId,
    "test",
    ready,
  );
  deps = {
    core: imp.core,
    b2b: imp.intake,
    identity,
    contactKeys,
    privacy: imp.privacy,
    appEnv: "staging",
  };
  for (const [k, c] of [
    ["b2b.email_reveal", 1],
    ["b2b.phone_reveal", 3],
  ] as const)
    await changePrice(imp.core, ADMIN, k, {
      credits: c,
      description: "Test value",
      enabled: true,
      isTest: true,
      effectiveAt: "",
      reason: "Enable for tests",
    });
  a = user(imp.core as Raw, "a@example.com");
  b = user(imp.core as Raw, "b@example.com");
  const w1 = await createWorkspace(imp.core, a, {
    name: "Alpha",
    website: null,
    industry: null,
    companySize: null,
    primaryUse: "sales",
  });
  const w2 = await createWorkspace(imp.core, b, {
    name: "Beta",
    website: null,
    industry: null,
    companySize: null,
    primaryUse: "sales",
  });
  if (!w1.ok || !w2.ok) throw new Error();
  ws = w1.workspace.id;
  ws2 = w2.workspace.id;
  for (const w of [ws, ws2])
    await grant(imp.core, {
      workspaceId: w,
      source: "admin_grant",
      credits: 500,
      expiresAt: null,
      actor: { type: "admin", id: ADMIN.email },
      reason: "Test grant",
      idempotencyKey: key(),
      audit: ADMIN,
    });
  const { results } = await identity
    .prepare(
      "SELECT DISTINCT owner_ref FROM contact_links WHERE role = 'work_email' ORDER BY owner_ref",
    )
    .all<{ owner_ref: string }>();
  people = results.map((r) => r.owner_ref);
  const { results: cs } = await identity
    .prepare(
      "SELECT DISTINCT owner_ref FROM contact_links WHERE role = 'switchboard' ORDER BY owner_ref LIMIT 6",
    )
    .all<{ owner_ref: string }>();
  companies = cs.map((r) => r.owner_ref);
}, 120_000);

beforeEach(async () => {
  await access({});
  // Each test starts with no download still holding a slot.
  await deps.core
    .prepare(
      "UPDATE export_downloads SET outcome = 'interrupted' WHERE outcome = 'streaming'",
    )
    .run();
});

describe("exports: confirm and settlement", () => {
  it("preview shows the cost; confirm charges once (double click), unlocks permanently and stores ids only", async () => {
    const refs = people.slice(0, 5);
    const sel = { kind: "people", refs, fields: ["email"] };
    const p = await previewExport(deps, a, ws, sel);
    if (!p.ok) throw new Error(p.message);
    expect(p.preview).toMatchObject({
      requested: 5,
      included: 5,
      excluded: 0,
      quote: { newFields: 5, total: 5 },
    });
    const before = await balance(ws);
    const k = key();
    const [c1, c2] = await Promise.all([
      confirmExport(deps, a, ws, sel, p.preview.quote.token, k),
      confirmExport(deps, a, ws, sel, p.preview.quote.token, k),
    ]);
    if (!c1.ok || !c2.ok) throw new Error("confirm failed");
    expect(c1.export.id).toBe(c2.export.id);
    expect(await balance(ws)).toBe(before - 5);
    const row = await deps.core
      .prepare(
        "SELECT record_ids, credits_charged, ledger_entry_id, fields FROM exports WHERE id = ?",
      )
      .bind(c1.export.id)
      .first<{
        record_ids: string;
        credits_charged: number;
        ledger_entry_id: string;
        fields: string;
      }>();
    expect(JSON.parse(row!.record_ids).sort()).toEqual(
      refs.map((r) => r.slice(4)).sort(),
    );
    expect(row!.record_ids).not.toMatch(/@|\+971/);
    expect(row).toMatchObject({ credits_charged: 5, fields: '["email"]' });
    expect(row!.ledger_entry_id).toBeTruthy();
    // Permanent workspace unlock: visible on the profile without any download.
    expect(
      (await contactFieldViews(deps, ws, refs[0])).find(
        (v) => v.field === "email",
      )?.state,
    ).toBe("unlocked");
  });

  it("a price change between preview and confirm is refused; nothing charged, no export", async () => {
    const sel = { kind: "people", refs: people.slice(5, 7), fields: ["email"] };
    const p = await previewExport(deps, a, ws, sel);
    if (!p.ok) throw new Error(p.message);
    await changePrice(deps.core, ADMIN, "b2b.email_reveal", {
      credits: 2,
      description: "Test value",
      enabled: true,
      isTest: true,
      effectiveAt: "",
      reason: "Change",
    });
    const before = await balance(ws);
    const k = key();
    expect(
      await confirmExport(deps, a, ws, sel, p.preview.quote.token, k),
    ).toMatchObject({ ok: false, code: "quote_changed" });
    expect(await balance(ws)).toBe(before);
    expect(
      await deps.core
        .prepare("SELECT COUNT(*) AS n FROM exports WHERE idempotency_key = ?")
        .bind(k)
        .first(),
    ).toEqual({ n: 0 });
    await changePrice(deps.core, ADMIN, "b2b.email_reveal", {
      credits: 1,
      description: "Test value",
      enabled: true,
      isTest: true,
      effectiveAt: "",
      reason: "Back",
    });
  });
});

describe("exports: downloads", () => {
  it("streams every row with unlocked values, ends completed; repeated downloads are free and identical", async () => {
    const { export: e } = await exportOf(a, ws, {
      kind: "people",
      refs: people.slice(10, 16),
      fields: ["email"],
    });
    const before = await balance(ws);
    const texts: string[] = [];
    for (let i = 0; i < 3; i++) {
      const d = await startDownload(deps, a, e.id);
      if (!d.ok) throw new Error(d.message);
      texts.push(await drain(d.stream));
    }
    const lines = rows(texts[0]);
    expect(lines[0]).toBe(
      "UAEGTM ID,Full name,First name,Last name,Title,Seniority,Function,Company,Company domain,Department,LinkedIn,City,Emirate,Country,Company revenue (as reported),Company technologies,Email",
    );
    expect(lines).toHaveLength(7);
    expect(lines.slice(1).every((l) => /@/.test(l.split(",").at(-1)!))).toBe(
      true,
    );
    expect(texts[1]).toBe(texts[0]);
    expect(texts[2]).toBe(texts[0]);
    expect(await balance(ws)).toBe(before); // retries never charge
    expect(
      (await download(e.id)).results.map((r) => [r.outcome, r.rows_written]),
    ).toEqual([
      ["completed", 6],
      ["completed", 6],
      ["completed", 6],
    ]);
    expect(
      await deps.core
        .prepare("SELECT status FROM exports WHERE id = ?")
        .bind(e.id)
        .first(),
    ).toEqual({ status: "downloaded" });
  });

  it("restricted workspace (core/0032): no preview, no confirm and no free re-download; nothing charged or deleted", async () => {
    const { export: e } = await exportOf(a, ws, { kind: "people", refs: people.slice(50, 52), fields: ["email"] });
    const before = await balance(ws);
    const WHY = "Chargeback investigation, ticket 9";
    expect(await setRestriction(deps.core, ADMIN, ws, true, WHY)).toEqual({ ok: true });
    try {
      expect(await previewExport(deps, a, ws, { kind: "people", refs: people.slice(52, 54), fields: ["email"] })).toMatchObject({ ok: false, code: "workspace_restricted", status: 403 });
      expect(await confirmExport(deps, a, ws, { kind: "people", refs: people.slice(52, 54), fields: ["email"] }, "tok", crypto.randomUUID().replace(/-/g, ""))).toMatchObject({ ok: false, code: "workspace_restricted" });
      expect(await startDownload(deps, a, e.id)).toMatchObject({ ok: false, code: "workspace_restricted" });
      expect(await balance(ws)).toBe(before);
      expect(await deps.core.prepare("SELECT status FROM exports WHERE id = ?").bind(e.id).first()).toMatchObject({ status: expect.any(String) });
    } finally {
      expect(await setRestriction(deps.core, ADMIN, ws, false, WHY)).toEqual({ ok: true });
    }
    const d = await startDownload(deps, a, e.id);
    expect(d.ok).toBe(true);
    if (d.ok) await drain(d.stream);
  });

  it("an interrupted download stays interrupted; the original charge stands and the retry is free", async () => {
    const { export: e } = await exportOf(a, ws, {
      kind: "people",
      refs: people.slice(16, 22),
      fields: ["email"],
    });
    const before = await balance(ws);
    const d = await startDownload(deps, a, e.id);
    if (!d.ok) throw new Error(d.message);
    const reader = d.stream.getReader();
    await reader.read(); // the header, then the browser goes away
    await reader.cancel();
    const retry = await startDownload(deps, a, e.id);
    if (!retry.ok) throw new Error(retry.message);
    expect(rows(await drain(retry.stream))).toHaveLength(7);
    expect((await download(e.id)).results.map((r) => r.outcome)).toEqual([
      "interrupted",
      "completed",
    ]);
    expect(await balance(ws)).toBe(before);
    expect(e.credits).toBe(6);
  });

  it("a Worker that stops mid-download (lease runs out) is marked interrupted by the cron, never completed", async () => {
    const { export: e } = await exportOf(a, ws, {
      kind: "people",
      refs: people.slice(22, 24),
      fields: [],
    });
    const d = await startDownload(deps, a, e.id);
    if (!d.ok) throw new Error(d.message);
    await d.stream.getReader().read(); // started, then abandoned without cancel or close
    await expireExports(deps.core, new Date(Date.now() + 2 * 60_000));
    expect((await download(e.id)).results.map((r) => r.outcome)).toEqual([
      "interrupted",
    ]);
  });

  it("suppression applied between attempts: the next download leaves the person out", async () => {
    const refs = people.slice(24, 28);
    const { export: e } = await exportOf(a, ws, {
      kind: "people",
      refs,
      fields: ["email"],
    });
    const first = await startDownload(deps, a, e.id);
    if (!first.ok) throw new Error(first.message);
    const firstText = await drain(first.stream);
    expect(rows(firstText)).toHaveLength(5);
    const gone = refs[1].slice(4);
    const email = rows(firstText)
      .find((l) => l.startsWith(gone))!
      .split(",")
      .at(-1)!;
    await applySuppression(
      deps.privacy,
      {
        target: { kind: "contact_id", ref: `b2b:contact:${gone}` },
        effect: "suppress",
        basis: "removal_request",
        reason: "Synthetic removal",
      },
      "admin",
    );
    const second = await startDownload(deps, a, e.id);
    if (!second.ok) throw new Error(second.message);
    const secondText = await drain(second.stream);
    expect(rows(secondText)).toHaveLength(4);
    expect(secondText).not.toContain(gone);
    expect(secondText).not.toContain(email);
    expect((await download(e.id)).results.at(-1)).toMatchObject({
      outcome: "completed",
      rows_written: 3,
      rows_suppressed: 1,
    });

    // An identifier removal (the email itself) also takes the whole record out.
    const byEmail = rows(secondText)[1];
    await applySuppression(
      deps.privacy,
      {
        target: { kind: "email", value: byEmail.split(",").at(-1)! },
        effect: "suppress",
        basis: "removal_request",
        reason: "Synthetic removal",
      },
      "admin",
    );
    const third = await startDownload(deps, a, e.id);
    if (!third.ok) throw new Error(third.message);
    const thirdText = await drain(third.stream);
    expect(thirdText).not.toContain(byEmail.split(",")[0]);
    expect(rows(thirdText)).toHaveLength(3);
  });

  it("workspace isolation: only the creator in the owning workspace can download; lists don't cross workspaces", async () => {
    const list = await createList(deps.core, a, ws, {
      name: "Targets",
      kind: "people",
      visibility: "workspace",
    });
    if (!list.ok) throw new Error();
    await addItems(
      deps.core,
      a,
      ws,
      list.list.id,
      people.slice(28, 31),
      async (r) => new Set(r),
    );
    const { export: e } = await exportOf(a, ws, {
      kind: "people",
      listId: list.list.id,
      fields: ["email"],
    });
    expect(e.records).toBe(3);
    expect(await startDownload(deps, b, e.id)).toMatchObject({
      ok: false,
      status: 404,
    });
    expect(
      await previewExport(deps, b, ws2, {
        kind: "people",
        listId: list.list.id,
        fields: ["email"],
      }),
    ).toMatchObject({ ok: false, status: 404 });
    expect(
      await previewExport(deps, b, ws, {
        kind: "people",
        refs: people.slice(0, 1),
        fields: ["email"],
      }),
    ).toMatchObject({ ok: false });
    // The same records in workspace B are charged in full: A's unlocks don't carry over.
    const other = await previewExport(deps, b, ws2, {
      kind: "people",
      listId: undefined,
      refs: people.slice(28, 31),
      fields: ["email"],
    });
    expect(other.ok && other.preview.quote.total).toBe(3);
  });

  it("concurrent download requests: one slot per user; the next starts once it is free", async () => {
    await access({
      concurrentDownloadsPerUser: 1,
      concurrentDownloadsPerWorkspace: 3,
    });
    const { export: e } = await exportOf(a, ws, {
      kind: "companies",
      refs: companies.slice(0, 3),
      fields: ["phone"],
    });
    const starts = await Promise.all(
      [1, 2, 3].map(() => startDownload(deps, a, e.id)),
    );
    expect(starts.filter((s) => s.ok)).toHaveLength(1);
    expect(
      starts.filter((s) => !s.ok).every((s) => !s.ok && s.status === 429),
    ).toBe(true);
    const running = starts.find((s) => s.ok)!;
    if (!running.ok) throw new Error();
    const text = await drain(running.stream);
    expect(rows(text)[0]).toMatch(/Main phone$/);
    expect(text).not.toMatch(/,AE-[A-Z]{2},/); // emirates by name, not code
    expect(
      rows(text)
        .slice(1)
        .every((l) => /^\+\d{8,15}$/.test(l.split(",").at(-1)!)),
    ).toBe(true);
    const next = await startDownload(deps, a, e.id);
    expect(next.ok).toBe(true);
    if (next.ok) await next.stream.cancel();
  });
});

describe("exports: expiry, limits and switches", () => {
  it("after 7 days: download refused, identifiers deleted, a new export is free for unlocked fields", async () => {
    const sel = {
      kind: "people",
      refs: people.slice(31, 34),
      fields: ["email"],
    };
    const { export: e } = await exportOf(a, ws, sel);
    expect(e.credits).toBe(3);
    const later: ExportDeps = {
      ...deps,
      now: () => new Date(Date.now() + 7 * 86_400_000 + 60_000),
    };
    expect(await startDownload(later, a, e.id)).toMatchObject({
      ok: false,
      status: 410,
      code: "expired",
    });
    const r = await expireExports(deps.core, later.now!());
    expect(r.expired).toBeGreaterThanOrEqual(1);
    expect(
      await deps.core
        .prepare("SELECT record_ids, status FROM exports WHERE id = ?")
        .bind(e.id)
        .first(),
    ).toEqual({ record_ids: null, status: "expired" });
    expect(await startDownload(deps, a, e.id)).toMatchObject({
      ok: false,
      status: 410,
    });
    const before = await balance(ws);
    const again = await exportOf(a, ws, sel);
    expect(again.preview.quote.total).toBe(0);
    expect(again.export.credits).toBe(0);
    expect(await balance(ws)).toBe(before);
  });

  it("limits and switches are enforced on the server", async () => {
    await access({
      exportRequestsPerMinute: 1,
      exportsPerWorkspacePerDay: 1000,
    });
    const sel = { kind: "people", refs: people.slice(34, 35), fields: [] };
    await exportOf(a, ws, sel).catch(() => undefined); // may hit the minute limit from earlier tests
    const p = await previewExport(deps, a, ws, sel);
    if (!p.ok) throw new Error(p.message);
    expect(
      await confirmExport(deps, a, ws, sel, p.preview.quote.token, key()),
    ).toMatchObject({ ok: false, status: 429 });
    await access({ maxExportRecords: 2 });
    expect(
      await previewExport(deps, a, ws, {
        kind: "people",
        refs: people.slice(0, 3),
        fields: [],
      }),
    ).toMatchObject({ ok: false, code: "invalid" });
    await access({ exportsEnabled: false });
    expect(await previewExport(deps, a, ws, sel)).toMatchObject({
      ok: false,
      code: "action_disabled",
    });
    await access({});
    // C-148: production follows the switch; an unknown environment never runs.
    expect(await previewExport({ ...deps, appEnv: undefined }, a, ws, sel)).toMatchObject({ ok: false, code: "action_disabled" });
    expect(
      await previewExport(deps, a, ws, {
        kind: "people",
        refs: companies.slice(0, 1),
        fields: [],
      }),
    ).toMatchObject({ ok: false, code: "invalid" });
  });

  it("nothing of the file is stored: no table changed by an export holds an exported value or CSV line", async () => {
    const dbs = [deps.core, deps.identity, deps.b2b] as Raw[];
    const snapshot = () =>
      new Map(
        dbs.flatMap((db, i) =>
          (
            db.raw
              .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
              .all() as { name: string }[]
          ).map(
            ({ name }) =>
              [
                `${i}:${name}`,
                JSON.stringify(db.raw.prepare(`SELECT * FROM "${name}"`).all()),
              ] as const,
          ),
        ),
      );
    const before = snapshot();
    const { export: e } = await exportOf(a, ws, {
      kind: "people",
      refs: people.slice(36, 40),
      fields: ["email"],
    });
    const d = await startDownload(deps, a, e.id);
    if (!d.ok) throw new Error(d.message);
    const csv = await drain(d.stream);
    const emails = rows(csv)
      .slice(1)
      .map((l) => l.split(",").at(-1)!);
    expect(emails.every((v) => v.includes("@"))).toBe(true);
    const after = snapshot();
    const changed = [...after].filter(([t, dump]) => before.get(t) !== dump);
    // The export writes its audit row, download attempt, unlocks and the credit charge: ids and counts only.
    expect(changed.map(([t]) => t.slice(2)).sort()).toEqual(
      expect.arrayContaining([
        "credit_ledger",
        "export_downloads",
        "exports",
        "unlocks",
      ]),
    );
    for (const [t, dump] of changed) {
      for (const v of emails)
        expect(dump.includes(v), `${t} holds an exported value`).toBe(false);
      for (const line of rows(csv))
        expect(dump.includes(line), `${t} holds a CSV line`).toBe(false);
    }
  });
});

// ── C-91: whole-result exports and Google Sheets delivery (fake Google, synthetic data) ─────────────
import { fakeBooks, fakeExisting, fakeGoogleFetch, fakeSetFailures } from "@/lib/integrations/google/fake";
import { saveConnection } from "@/lib/integrations/google/connections";
import { deliver, parseDestination } from "@/lib/integrations/google/delivery";
import { saveGoogleSheetsSettings } from "@/lib/integrations/google/settings";
import { confirmSheetsExport, retrySheetsExport, type SheetsServiceDeps } from "@/lib/integrations/google/service";

const memSnapshots = () => {
  const m = new Map<string, string>();
  return { put: async (k: string, v: string) => void m.set(k, v), get: async (k: string) => m.get(k) ?? null };
};

describe("exports: the whole search result (C-91 D)", () => {
  it("freezes the record set at preview; confirming exports exactly the quoted records, once", async () => {
    let found = people.slice(0, 7);
    const d: ExportDeps = { ...deps, snapshots: memSnapshots(), searchRefs: async () => found };
    const sel = { kind: "people", search: { text: "x" }, fields: [] };
    const p = await previewExport(d, a, ws, sel);
    if (!p.ok) throw new Error(p.message);
    expect(p.preview.included).toBe(7);
    expect(p.preview.snapshot).toMatch(/^xs_[a-f0-9]{32}$/);
    // Re-running the search at confirmation is refused: it could give a different set.
    expect(await confirmExport(d, a, ws, sel, p.preview.quote.token, key())).toMatchObject({ ok: false, code: "invalid" });
    // The search now finds more, but the frozen set is what's exported.
    found = people.slice(0, 20);
    const c = await confirmExport(d, a, ws, { kind: "people", snapshot: p.preview.snapshot, fields: [] }, p.preview.quote.token, key());
    if (!c.ok) throw new Error(c.message);
    expect(c.export.records).toBe(7);
    expect(c.export.source).toBe("search");
    // Someone else (or another workspace) can't use this snapshot.
    expect(await confirmExport(d, b, ws2, { kind: "people", snapshot: p.preview.snapshot, fields: [] }, "free", key())).toMatchObject({ ok: false, code: "quote_changed" });
  });

  it("refuses a result larger than the export limit instead of exporting part of it", async () => {
    await access({ maxExportRecords: 5 });
    const d: ExportDeps = { ...deps, snapshots: memSnapshots(), searchRefs: async () => people.slice(0, 6) };
    const r = await previewExport(d, a, ws, { kind: "people", search: {}, fields: [] });
    expect(r).toMatchObject({ ok: false, code: "invalid", message: expect.stringContaining("more than 5") });
  });

  it("exports the first N matches the customer asks for, within the limit, never more", async () => {
    await access({ maxExportRecords: 5 });
    let asked = 0;
    const d: ExportDeps = { ...deps, snapshots: memSnapshots(), searchRefs: async (_k, _q, max) => ((asked = max), people.slice(0, Math.min(max + 1, 9))) };
    const p = await previewExport(d, a, ws, { kind: "people", search: {}, take: 3, fields: [] });
    if (!p.ok) throw new Error(p.message);
    expect(asked).toBe(3); // only as many as asked are collected
    expect(p.preview.included).toBe(3);
    const c = await confirmExport(d, a, ws, { kind: "people", snapshot: p.preview.snapshot, fields: [] }, p.preview.quote.token, key());
    if (!c.ok) throw new Error(c.message);
    expect(c.export.records).toBe(3);
    // Asking for more than the limit is refused, never cut silently; nonsense is refused.
    expect(await previewExport(d, a, ws, { kind: "people", search: {}, take: 6, fields: [] })).toMatchObject({ ok: false, code: "invalid", message: expect.stringContaining("at most 5") });
    for (const take of [0, -1, 2.5, "10"]) expect(await previewExport(d, a, ws, { kind: "people", search: {}, take, fields: [] })).toMatchObject({ ok: false, code: "invalid" });
    await access({ maxExportRecords: 10_000 });
  });

  it("business exports of unknown businesses are refused (C-163: contact fields are allowed)", async () => {
    expect(await previewExport(deps, a, ws, { kind: "businesses", refs: ["local:loc_abc"], fields: ["email"] })).toMatchObject({ ok: false, message: "None of these records can be exported." });
  });
});

describe("Google Sheets destination (C-91)", () => {
  const env = { APP_ENV: "staging", GOOGLE_SHEETS_CLIENT_ID: "test-client", GOOGLE_SHEETS_CLIENT_SECRET: "test-secret", AI_CONFIG_KEY_1: btoa(String.fromCharCode(...new Uint8Array(32).fill(5))) };
  const client = { clientId: "test-client", clientSecret: "test-secret", redirectUri: "http://localhost/cb", fetch: fakeGoogleFetch() };
  const queued: string[] = [];
  const sd = (): SheetsServiceDeps => ({ core: deps.core, env, client, kv: { get: async () => null }, enqueue: async (id) => void queued.push(id) });
  const delivered = (id: string) => deps.core.prepare("SELECT * FROM export_deliveries WHERE export_id = ?").bind(id).first<{ id: string; status: string; rows_written: number; last_error: string | null; spreadsheet_id: string; attempts: number }>();
  const run = async (deliveryId: string) => {
    let r;
    for (let i = 0; i < 20; i++) {
      r = await deliver({ core: deps.core, env, client, exports: deps, appEnv: "staging" }, deliveryId);
      if (r.status !== "continue") break;
    }
    return r!;
  };
  async function sheetsExport(dest: unknown, fields: string[] = ["email"], refs = people.slice(10, 14)) {
    const sel = { kind: "people", refs, fields };
    const p = await previewExport(deps, a, ws, sel);
    if (!p.ok) throw new Error(p.message);
    return confirmSheetsExport(sd(), deps, a, ws, { ...sel, destination: dest, token: p.preview.quote.token, idempotencyKey: key() });
  }

  beforeAll(async () => {
    await saveGoogleSheetsSettings(deps.core, ADMIN, { enabled: true }, "Enable for tests (synthetic)");
  });

  it("is refused before any charge when the member hasn't connected Google", async () => {
    const before = await balance(ws);
    expect(await sheetsExport({ mode: "new_spreadsheet" })).toMatchObject({ ok: false, message: expect.stringContaining("Connect Google Sheets") });
    expect(await balance(ws)).toBe(before);
  });

  it("delivers to a new spreadsheet: header, every row, formulas never run; charged once", async () => {
    expect(await saveConnection(deps.core, env, client, ws, a.userId, { refreshToken: "fake-refresh-a", sub: "fake-sub-1", email: "a@example.com", scopes: ["https://www.googleapis.com/auth/drive.file", "openid", "email"] })).toEqual({ ok: true });
    // The stored token is encrypted, never the plain value.
    const row = await deps.core.prepare("SELECT refresh_token_enc FROM google_connections WHERE workspace_id = ? AND user_id = ? AND status = 'active'").bind(ws, a.userId).first<{ refresh_token_enc: string }>();
    expect(row!.refresh_token_enc).not.toContain("fake-refresh-a");
    const before = await balance(ws);
    const c = await sheetsExport({ mode: "new_spreadsheet", spreadsheetTitle: "Synthetic test" });
    if (!c.ok) throw new Error(c.message);
    expect(c.export.format).toBe("google_sheets");
    expect(await balance(ws)).toBe(before - c.export.credits);
    const d = (await delivered(c.export.id))!;
    expect(queued).toContain(d.id);
    expect((await run(d.id)).status).toBe("delivered");
    const book = fakeBooks().find((x) => x.title === "Synthetic test")!;
    const sheetRows = book.sheets[0].rows;
    expect(sheetRows[0][0]).toBe("UAEGTM ID");
    expect(sheetRows.length).toBe(1 + c.export.records);
    expect((await delivered(c.export.id))!.rows_written).toBe(c.export.records);
    // Delivering again does nothing more (and charges nothing).
    expect((await run(d.id)).status).toBe("busy");
    expect(await balance(ws)).toBe(before - c.export.credits);
  });

  it("never overwrites silently: replacing needs confirmation, a taken sheet name is refused, append goes below", async () => {
    const id = fakeExisting("Customer sheet", [["Name", "Note"], ["Kept row", "keep me"]]);
    expect(parseDestination({ mode: "replace", spreadsheetId: id, sheetTitle: "Sheet1" }, "people")).toMatchObject({ ok: false });
    expect(await sheetsExport({ mode: "new_sheet", spreadsheetId: id, sheetTitle: "Sheet1" })).toMatchObject({ ok: false, message: expect.stringContaining("already exists") });
    const c = await sheetsExport({ mode: "append", spreadsheetId: id, sheetTitle: "Sheet1" }, []);
    if (!c.ok) throw new Error(c.message);
    expect((await run((await delivered(c.export.id))!.id)).status).toBe("delivered");
    const rowsNow = fakeBooks().find((x) => x.id === id)!.sheets[0].rows;
    expect(rowsNow[1][1]).toBe("keep me");
    expect(rowsNow.length).toBe(2 + c.export.records); // no second header when appending
  });

  it("Google errors retry with backoff; a permanent failure isn't charged again and can be retried", async () => {
    const c = await sheetsExport({ mode: "new_spreadsheet", spreadsheetTitle: "Flaky" }, []);
    if (!c.ok) throw new Error(c.message);
    const d = (await delivered(c.export.id))!;
    fakeSetFailures(1);
    expect(await deliver({ core: deps.core, env, client, exports: deps, appEnv: "staging" }, d.id)).toMatchObject({ status: "retry" });
    // Not due yet; then due.
    await deps.core.prepare("UPDATE export_deliveries SET next_attempt_at = NULL, attempts = 6 WHERE id = ?").bind(d.id).run();
    fakeSetFailures(1);
    expect(await deliver({ core: deps.core, env, client, exports: deps, appEnv: "staging" }, d.id)).toMatchObject({ status: "failed", error: "google_unavailable" });
    const before = await balance(ws);
    // Another member can't retry it; the owner can, free.
    expect(await retrySheetsExport(sd(), b, ws2, c.export.id)).toMatchObject({ ok: false });
    expect(await retrySheetsExport(sd(), a, ws, c.export.id)).toEqual({ ok: true });
    expect((await run(d.id)).status).toBe("delivered");
    expect(await balance(ws)).toBe(before);
    // The same export also downloads as CSV, free.
    const dl = await startDownload(deps, a, c.export.id);
    if (!dl.ok) throw new Error(dl.message);
    expect(rows(await drain(dl.stream)).length).toBe(1 + c.export.records);
  });

  it("a person removed meanwhile is left out of the rows still to be written", async () => {
    const refs = people.slice(20, 24);
    const c = await sheetsExport({ mode: "new_spreadsheet", spreadsheetTitle: "Removal" }, [], refs);
    if (!c.ok) throw new Error(c.message);
    const ids = JSON.parse((await deps.core.prepare("SELECT record_ids FROM exports WHERE id = ?").bind(c.export.id).first<{ record_ids: string }>())!.record_ids) as string[];
    await applySuppression(deps.privacy, { target: { kind: "contact_id", ref: `b2b:contact:${ids[0]}` }, effect: "suppress", basis: "removal_request", reason: "Synthetic removal" }, "admin");
    const d = (await delivered(c.export.id))!;
    expect((await run(d.id)).status).toBe("delivered");
    const done = await deps.core.prepare("SELECT rows_written, rows_left_out FROM export_deliveries WHERE id = ?").bind(d.id).first<{ rows_written: number; rows_left_out: number }>();
    expect(done).toEqual({ rows_written: c.export.records - 1, rows_left_out: 1 });
    const sheet = fakeBooks().find((x) => x.title === "Removal")!.sheets[0].rows;
    expect(sheet.some((r) => r[0] === ids[0])).toBe(false);
  });
});
