// Contact reveals on a published synthetic batch (C-56 §1). Synthetic values only.
import { beforeAll, describe, expect, it } from "vitest";
import { saveAccess, DEFAULT_ACCESS } from "@/lib/access/settings";
import { grant } from "@/lib/credits/ledger";
import { changePrice } from "@/lib/credits/prices";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { normalizeB2BChunk, startB2BNormalize } from "@/lib/normalize/b2b-batch";
import { b2bPublicationReadiness, publishB2BBatch } from "@/lib/normalize/b2b-publish";
import { memoryHistory } from "@/lib/normalize/history.testutil";
import { applySuppression } from "@/lib/privacy/suppression";
import { generateB2B } from "@/lib/synthetic/b2b";
import type { Actor } from "@/lib/workspaces/model";
import { setRestriction } from "@/lib/workspaces/admin-manage";
import { createWorkspace } from "@/lib/workspaces/service";
import { confirmReveal, contactFieldViews, mask, previewReveal, type RevealDeps } from "./reveals";

const ADMIN = { email: "admin@example.com" };
let deps: RevealDeps;
let ws: string;
let ws2: string;
let people: string[];
const balance = async (w: string) => (await deps.core.prepare("SELECT COALESCE(SUM(remaining), 0) AS n FROM credit_lots WHERE workspace_id = ? AND status = 'active'").bind(w).first<{ n: number }>())!.n;
const key = () => crypto.randomUUID().replace(/-/g, "");

function user(core: Db & { raw: { prepare(s: string): { run(...a: unknown[]): unknown } } }, email: string): Actor {
  const now = new Date().toISOString();
  const id = `u-${email.replace(/[^a-z0-9]/gi, "")}`;
  core.raw.prepare(`INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt) VALUES (?, ?, ?, 1, ?, ?)`).run(id, email, email, now, now);
  return { userId: id, email, emailVerified: true };
}

beforeAll(async () => {
  const { csv } = generateB2B({ people: 60, seed: 33 });
  const imp = await importCsvForTest(csv, { name: "Synthetic B2B reveals", product: "b2b" });
  const identity = createTestDb("identity");
  const contactKeys = await testContactKeys();
  const nd = { core: imp.core, b2b: imp.intake, identity, contactKeys, privacy: imp.privacy, history: memoryHistory(), actor: "test" };
  const s = await startB2BNormalize(nd, imp.jobId, "test");
  if (!s.ok) throw new Error(s.error);
  for (let i = 0; i < 20; i++) if ((await normalizeB2BChunk(nd, s.batchId)).done) break;
  const ready = await b2bPublicationReadiness({ core: imp.core, b2b: imp.intake, identity, appEnv: "staging" }, s.batchId);
  await publishB2BBatch({ core: imp.core, b2b: imp.intake, identity, privacy: imp.privacy }, s.batchId, "test", ready);
  deps = { core: imp.core, b2b: imp.intake, identity, contactKeys, privacy: imp.privacy, appEnv: "staging" };
  for (const [k, c] of [["b2b.email_reveal", 1], ["b2b.phone_reveal", 3]] as const) await changePrice(imp.core, ADMIN, k, { credits: c, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Enable for tests" });
  await saveAccess(imp.core, { ...DEFAULT_ACCESS, revealsEnabled: true }, ADMIN);
  const a = user(imp.core, "a@example.com");
  const b = user(imp.core, "b@example.com");
  const w1 = await createWorkspace(imp.core, a, { name: "Alpha", website: null, industry: null, companySize: null, primaryUse: "sales" });
  const w2 = await createWorkspace(imp.core, b, { name: "Beta", website: null, industry: null, companySize: null, primaryUse: "sales" });
  if (!w1.ok || !w2.ok) throw new Error();
  ws = w1.workspace.id;
  ws2 = w2.workspace.id;
  for (const w of [ws, ws2]) await grant(imp.core, { workspaceId: w, source: "admin_grant", credits: 50, expiresAt: null, actor: { type: "admin", id: ADMIN.email }, reason: "Test grant", idempotencyKey: key(), audit: ADMIN });
  // People who have a work email (generic mailboxes belong to the company).
  const { results } = await identity.prepare("SELECT DISTINCT owner_ref FROM contact_links WHERE role = 'work_email' ORDER BY owner_ref LIMIT 10").all<{ owner_ref: string }>();
  people = results.map((r) => r.owner_ref);
}, 120_000);

describe("masking", () => {
  it("is recognisable but never usable", () => {
    expect(mask("email", "sara.example@co5.example")).toBe("s•••@co5.example");
    expect(mask("phone", "+97145550112")).toBe("+971 4• ••• ••12");
    expect(mask("phone", "+971505550123")).toBe("+971 5• ••• ••23");
    expect(mask("phone", "+12125550199")).toBe("+12 ••• ••99");
  });
});

describe("reveals", () => {
  it("before an unlock only masked values reach the caller; after it, only that workspace sees the value", async () => {
    const ref = people[0];
    const before = await contactFieldViews(deps, ws, ref);
    const email = before.find((v) => v.field === "email")!;
    expect(email.state).toBe("locked");
    const value = await deps.identity
      .prepare("SELECT c.value_enc, c.enc_key_version FROM contact_links l JOIN contact_points c ON c.id = l.contact_point_id WHERE l.owner_ref = ? AND l.role = 'work_email'")
      .bind(ref)
      .first<{ value_enc: string }>();
    expect(JSON.stringify(before)).not.toContain(value!.value_enc);
    expect(JSON.stringify(before)).not.toMatch(/[a-z]{2,}\.[a-z]+@/); // no full address

    const p = await previewReveal(deps, ws, { refs: [ref], fields: ["email"] });
    if (!p.ok) throw new Error(p.message);
    expect(p.preview.quote).toMatchObject({ newFields: 1, total: 1, balance: 50, balanceAfter: 49 });
    const k = key();
    const [c1, c2] = await Promise.all([confirmReveal(deps, ws, "u-a", { refs: [ref], fields: ["email"] }, p.preview.quote.token, k), confirmReveal(deps, ws, "u-a", { refs: [ref], fields: ["email"] }, p.preview.quote.token, k)]);
    expect(c1.ok && c2.ok).toBe(true);
    expect(await balance(ws)).toBe(49); // a double click charges once
    const after = await contactFieldViews(deps, ws, ref);
    expect(after.find((v) => v.field === "email")).toMatchObject({ state: "unlocked", value: expect.stringMatching(/@/) });
    expect((await contactFieldViews(deps, ws2, ref)).find((v) => v.field === "email")?.state).toBe("locked"); // never across workspaces
    // Already unlocked: free.
    const again = await previewReveal(deps, ws, { refs: [ref], fields: ["email"] });
    expect(again.ok && again.preview.quote.total).toBe(0);
  });

  it("bulk: shows already unlocked, new fields, cost and balance; charges exactly the preview", async () => {
    const refs = people.slice(0, 4);
    const p = await previewReveal(deps, ws, { refs, fields: ["email", "phone"] });
    if (!p.ok) throw new Error(p.message);
    expect(p.preview.selected).toBe(4);
    expect(p.preview.lines.filter((l) => l.state === "unlocked").length).toBe(1); // people[0] from the previous test
    const b = await balance(ws);
    const c = await confirmReveal(deps, ws, "u-a", { refs, fields: ["email", "phone"] }, p.preview.quote.token, key());
    expect(c.ok).toBe(true);
    expect(await balance(ws)).toBe(b - p.preview.quote.total);
  });

  it("a price change between preview and confirm is refused, nothing charged", async () => {
    const ref = people[5];
    const p = await previewReveal(deps, ws, { refs: [ref], fields: ["email"] });
    if (!p.ok) throw new Error(p.message);
    await changePrice(deps.core, ADMIN, "b2b.email_reveal", { credits: 2, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Change" });
    const b = await balance(ws);
    const c = await confirmReveal(deps, ws, "u-a", { refs: [ref], fields: ["email"] }, p.preview.quote.token, key());
    expect(c).toMatchObject({ ok: false, code: "quote_changed" });
    expect(await balance(ws)).toBe(b);
  });

  it("a removal between preview and confirm: no charge, no unlock", async () => {
    const ref = people[6];
    const p = await previewReveal(deps, ws, { refs: [ref], fields: ["email"] });
    if (!p.ok) throw new Error(p.message);
    await applySuppression(deps.privacy, { target: { kind: "contact_id", ref: `b2b:contact:${ref.slice(4)}` }, effect: "suppress", basis: "removal_request", reason: "Synthetic removal" }, "admin");
    const b = await balance(ws);
    const c = await confirmReveal(deps, ws, "u-a", { refs: [ref], fields: ["email"] }, p.preview.quote.token, key());
    expect(c.ok).toBe(false);
    expect(await balance(ws)).toBe(b);
    expect(await contactFieldViews(deps, ws, ref)).toEqual([]);
  });

  it("not enough credits: refused, nothing charged", async () => {
    const refs = people.slice(7, 10);
    await changePrice(deps.core, ADMIN, "b2b.email_reveal", { credits: 40, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Expensive" });
    const p = await previewReveal(deps, ws, { refs, fields: ["email"] });
    if (!p.ok) throw new Error(p.message);
    expect(p.preview.quote.enough).toBe(false);
    const b = await balance(ws);
    const c = await confirmReveal(deps, ws, "u-a", { refs, fields: ["email"] }, p.preview.quote.token, key());
    expect(c).toMatchObject({ ok: false, code: "insufficient_credits" });
    expect(await balance(ws)).toBe(b);
  });

  it("restricted workspace (core/0032): the charge is refused by the credit ledger, nothing unlocked or charged", async () => {
    const refs = people.slice(-2);
    await changePrice(deps.core, ADMIN, "b2b.email_reveal", { credits: 1, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Back to normal" });
    const p = await previewReveal(deps, ws, { refs, fields: ["email"] });
    if (!p.ok) throw new Error(p.message);
    const WHY = "Abuse review, ticket 77 in progress";
    expect(await setRestriction(deps.core, ADMIN, ws, true, WHY)).toEqual({ ok: true });
    const b = await balance(ws);
    try {
      const c = await confirmReveal(deps, ws, "u-a", { refs, fields: ["email"] }, p.preview.quote.token, key());
      expect(c).toMatchObject({ ok: false, code: "workspace_restricted" });
      expect(await balance(ws)).toBe(b);
      const views = await contactFieldViews(deps, ws, refs[0]);
      expect(views.find((v) => v.field === "email")?.state).toBe("locked");
    } finally {
      await setRestriction(deps.core, ADMIN, ws, false, WHY);
    }
  });

  it("switches: off by setting, always off in production or an unknown environment, real data refused", async () => {
    const sel = { refs: [people[1]], fields: ["email"] };
    expect(await previewReveal({ ...deps, appEnv: "production" }, ws, sel)).toMatchObject({ ok: false, code: "action_disabled" });
    expect(await previewReveal({ ...deps, appEnv: undefined }, ws, sel)).toMatchObject({ ok: false, code: "action_disabled" });
    await saveAccess(deps.core, { ...DEFAULT_ACCESS, revealsEnabled: false }, ADMIN);
    expect(await previewReveal(deps, ws, sel)).toMatchObject({ ok: false, code: "action_disabled" });
    await saveAccess(deps.core, { ...DEFAULT_ACCESS, revealsEnabled: true }, ADMIN);
    // data_kind can't change in the product (a trigger); the test drops that guard to simulate a real source.
    await deps.core.prepare("DROP TRIGGER data_sources_data_kind_fixed").run();
    await deps.core.prepare("UPDATE data_sources SET data_kind = 'real'").run();
    expect(await previewReveal(deps, ws, sel)).toMatchObject({ ok: false, code: "action_disabled" });
    await deps.core.prepare("UPDATE data_sources SET data_kind = 'synthetic'").run();
    expect(await previewReveal(deps, ws, { refs: ["b2b:ct_x"], fields: ["email"] })).toMatchObject({ ok: false, code: "invalid" });
  });
});
