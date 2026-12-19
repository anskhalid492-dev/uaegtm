// Email verification on reveal (C-80) on a published synthetic batch. A fake provider only: no real
// provider is ever called. The rule under test: no credits move unless verification passed.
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
import { generateB2B } from "@/lib/synthetic/b2b";
import type { Actor } from "@/lib/workspaces/model";
import { createWorkspace } from "@/lib/workspaces/service";
import { DEFAULT_EV, EMPTY_MAPPING, type EvSettings } from "@/lib/verification/settings";
import type { VerifyDeps } from "@/lib/verification/service";
import { confirmReveal, contactFieldViews, previewReveal, type RevealDeps } from "./reveals";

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
  const { csv } = generateB2B({ people: 80, seed: 51 });
  const imp = await importCsvForTest(csv, { name: "Synthetic B2B verification", product: "b2b" });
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
  const { results } = await identity.prepare("SELECT DISTINCT owner_ref FROM contact_links WHERE role = 'work_email' ORDER BY owner_ref LIMIT 30").all<{ owner_ref: string }>();
  people = results.map((r) => r.owner_ref);
}, 120_000);


// ---------- a fake provider: answers by mode; counts calls ----------
let mode = "deliverable";
let calls = 0;
const fake = async (_url: string, init: RequestInit): Promise<Response> => {
  calls++;
  if (mode === "hang") return new Promise((_, reject) => init.signal?.addEventListener("abort", () => reject(new Error("aborted"))));
  if (mode === "401") return new Response("{}", { status: 401 });
  if (mode === "429") return new Response("{}", { status: 429 });
  if (mode === "500") return new Response("{}", { status: 500 });
  if (mode === "weird") return new Response(JSON.stringify({ nope: true }), { status: 200 });
  await new Promise((r) => setTimeout(r, 30));
  return new Response(JSON.stringify({ status: mode, disposable: mode === "disposable_flag" }), { status: 200 });
};
const settings = (over: Partial<EvSettings> = {}): EvSettings => ({
  ...DEFAULT_EV,
  enabled: true,
  providerName: "Test verifier",
  endpoint: "https://api.verifier.example/v1",
  mapping: { ...EMPTY_MAPPING, statusPath: "status", disposablePath: "disposable", values: [{ provider: "deliverable", status: "valid" }, { provider: "undeliverable", status: "invalid" }, { provider: "disposable", status: "disposable" }, { provider: "accept_all", status: "catch_all" }, { provider: "unknown", status: "unknown" }] },
  timeoutMs: 2000,
  key: { enc: "x", version: 1, setAt: "", setBy: "" },
  ...over,
});
let clock = new Date();
const vdeps = (over: Partial<EvSettings> = {}, apiKey: string | null = "test-key"): RevealDeps => {
  const verify: VerifyDeps = { core: deps.core, keys: deps.privacy.keys, settings: settings(over), apiKey: async () => apiKey, fetcher: fake, now: () => clock, waitMs: 4000 };
  return { ...deps, verify };
};
const ledger = async () => (await deps.core.prepare("SELECT COUNT(*) AS n FROM credit_ledger").first<{ n: number }>())!.n;
let next = 0;
/** A person not yet revealed by `ws`. */
const fresh = () => people[next++];
async function reveal(d: RevealDeps, ref: string, w = ws, fields = ["email"]) {
  const p = await previewReveal(d, w, { refs: [ref], fields });
  if (!p.ok) return p;
  return confirmReveal(d, w, w === ws ? "u-a" : "u-b", { refs: [ref], fields }, p.preview.quote.token, key());
}
async function noChargePath(d: RevealDeps, ref: string, expected: string) {
  const [b, l] = [await balance(ws), await ledger()];
  const r = await reveal(d, ref);
  expect(r).toMatchObject({ ok: false, code: expected });
  expect(await balance(ws)).toBe(b);
  expect(await ledger()).toBe(l);
  expect((await contactFieldViews(d, ws, ref)).find((v) => v.field === "email")!.state).toBe("locked");
}

describe("email verification on reveal", () => {
  it("valid: verified first, then revealed and charged once; shown as Verified", async () => {
    mode = "deliverable";
    calls = 0;
    const ref = fresh();
    const b = await balance(ws);
    const r = await reveal(vdeps(), ref);
    expect(r).toMatchObject({ ok: true });
    expect(calls).toBe(1);
    expect(await balance(ws)).toBe(b - 1);
    const v = (await contactFieldViews(vdeps(), ws, ref)).find((x) => x.field === "email")!;
    expect(v).toMatchObject({ state: "unlocked", verification: "valid" });
  });

  it("invalid, disposable (status or flag), unknown: blocked, never charged, reason given", async () => {
    for (const [m, label] of [["undeliverable", "invalid"], ["disposable", "disposable"], ["disposable_flag", "disposable"], ["unknown", "unknown"], ["some_new_value", "unknown"]] as const) {
      mode = m;
      const ref = fresh();
      const [b, l] = [await balance(ws), await ledger()];
      const r = await reveal(vdeps(), ref);
      expect(r).toMatchObject({ ok: false, code: "verification_failed" });
      expect((r as { message: string }).message).toContain(label);
      expect(await balance(ws)).toBe(b);
      expect(await ledger()).toBe(l);
      // The failure is cached: the next preview already leaves it out (no provider call).
      calls = 0;
      expect(await previewReveal(vdeps(), ws, { refs: [ref], fields: ["email"] })).toMatchObject({ ok: false, code: "verification_failed" });
      expect(calls).toBe(0);
    }
  });

  it("catch-all: blocked by default, allowed when the admin allows it", async () => {
    mode = "accept_all";
    await noChargePath(vdeps(), fresh(), "verification_failed");
    const ref = fresh();
    expect(await reveal(vdeps({ allowCatchAll: true }), ref)).toMatchObject({ ok: true });
  });

  it.each([
    ["hang", "timeout"],
    ["401", "invalid key"],
    ["429", "rate limit"],
    ["500", "server error"],
    ["weird", "unrecognised response"],
  ])("provider %s (%s): nothing revealed, charged or marked verified", async (m) => {
    mode = m;
    const ref = fresh();
    await noChargePath(vdeps({ timeoutMs: 2000 }), ref, "verification_unavailable");
    mode = "deliverable";
    // Nothing was cached: the next attempt calls the provider and succeeds.
    calls = 0;
    expect(await reveal(vdeps(), ref)).toMatchObject({ ok: true });
    expect(calls).toBe(1);
  }, 20_000);

  it("no key (not configured or undecryptable): fail closed", async () => {
    mode = "deliverable";
    await noChargePath(vdeps({}, null), fresh(), "verification_unavailable");
  });

  it("repeated clicks: one provider call, one charge", async () => {
    mode = "deliverable";
    calls = 0;
    const ref = fresh();
    const d = vdeps();
    const p = await previewReveal(d, ws, { refs: [ref], fields: ["email"] });
    if (!p.ok) throw new Error(p.message);
    const k = key();
    const b = await balance(ws);
    const [a, c] = [await confirmReveal(d, ws, "u-a", { refs: [ref], fields: ["email"] }, p.preview.quote.token, k), await confirmReveal(d, ws, "u-a", { refs: [ref], fields: ["email"] }, p.preview.quote.token, k)];
    // The second click either replays the first or (as before verification existed) is told the cost
    // is now 0 because the field is already unlocked: never a second charge or provider call.
    expect(a.ok).toBe(true);
    expect(c.ok || (c as { code: string }).code === "quote_changed").toBe(true);
    expect(calls).toBe(1);
    expect(await balance(ws)).toBe(b - 1);
  });

  it("simultaneous requests: one provider call, one charge", async () => {
    mode = "deliverable";
    calls = 0;
    const ref = fresh();
    const d = vdeps();
    const p = await previewReveal(d, ws, { refs: [ref], fields: ["email"] });
    if (!p.ok) throw new Error(p.message);
    const b = await balance(ws);
    const rs = await Promise.all([0, 1, 2].map(() => confirmReveal(d, ws, "u-a", { refs: [ref], fields: ["email"] }, p.preview.quote.token, key())));
    expect(rs.filter((r) => r.ok).length).toBeGreaterThanOrEqual(1);
    expect(calls).toBe(1);
    expect(await balance(ws)).toBe(b - 1);
  });

  it("an expired result is checked again; it can't authorise a reveal", async () => {
    mode = "undeliverable";
    const ref = fresh();
    await noChargePath(vdeps({ validityDays: 1 }), ref, "verification_failed");
    clock = new Date(Date.now() + 2 * 86_400_000);
    mode = "deliverable";
    calls = 0;
    expect(await reveal(vdeps({ validityDays: 1 }), ref)).toMatchObject({ ok: true });
    expect(calls).toBe(1);
    clock = new Date();
  });

  it("workspaces stay separate: a shared cache entry never unlocks for another workspace", async () => {
    mode = "deliverable";
    const ref = fresh();
    expect(await reveal(vdeps(), ref)).toMatchObject({ ok: true });
    // ws2 sees it locked, and pays for its own reveal (verification reused from the cache).
    expect((await contactFieldViews(vdeps(), ws2, ref)).find((v) => v.field === "email")!.state).toBe("locked");
    calls = 0;
    const b2 = await balance(ws2);
    expect(await reveal(vdeps(), ref, ws2)).toMatchObject({ ok: true });
    expect(calls).toBe(0);
    expect(await balance(ws2)).toBe(b2 - 1);
  });

  it("insufficient credits: no provider call, nothing charged", async () => {
    mode = "deliverable";
    calls = 0;
    const ref = fresh();
    await changePrice(deps.core, ADMIN, "b2b.email_reveal", { credits: 500, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Expensive" });
    await noChargePath(vdeps(), ref, "insufficient_credits");
    expect(calls).toBe(0);
    await changePrice(deps.core, ADMIN, "b2b.email_reveal", { credits: 1, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Back" });
  });

  it("a reveal that fails after a successful verification charges nothing; the retry reuses the result", async () => {
    mode = "deliverable";
    calls = 0;
    const ref = fresh();
    const d = vdeps();
    const p = await previewReveal(d, ws, { refs: [ref], fields: ["email"] });
    if (!p.ok) throw new Error(p.message);
    // The price moves after the preview: verification passes, then the charge is refused.
    await changePrice(deps.core, ADMIN, "b2b.email_reveal", { credits: 2, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Change" });
    const b = await balance(ws);
    expect(await confirmReveal(d, ws, "u-a", { refs: [ref], fields: ["email"] }, p.preview.quote.token, key())).toMatchObject({ ok: false, code: "quote_changed" });
    expect(await balance(ws)).toBe(b);
    expect(calls).toBe(1);
    expect(await reveal(d, ref)).toMatchObject({ ok: true });
    expect(calls).toBe(1);
    await changePrice(deps.core, ADMIN, "b2b.email_reveal", { credits: 1, description: "Test value", enabled: true, isTest: true, effectiveAt: "", reason: "Back" });
  });

  it("a newly failed email in a bulk reveal is left out: new quote, nothing charged; phones unaffected", async () => {
    mode = "undeliverable";
    const ref = fresh();
    const d = vdeps();
    const p = await previewReveal(d, ws, { refs: [ref], fields: ["email", "phone"] });
    if (!p.ok) throw new Error(p.message);
    const hasPhone = p.preview.lines.some((l) => l.field === "phone");
    const b = await balance(ws);
    const c = await confirmReveal(d, ws, "u-a", { refs: [ref], fields: ["email", "phone"] }, p.preview.quote.token, key());
    if (!hasPhone) {
      expect(c).toMatchObject({ ok: false, code: "verification_failed" });
      return;
    }
    expect(c).toMatchObject({ ok: false, code: "verification_excluded" });
    expect(await balance(ws)).toBe(b);
    const p2 = await previewReveal(d, ws, { refs: [ref], fields: ["email", "phone"] });
    if (!p2.ok) throw new Error(p2.message);
    expect(p2.preview.lines.find((l) => l.field === "email")).toMatchObject({ state: "failed_verification", verification: "invalid" });
    expect(await confirmReveal(d, ws, "u-a", { refs: [ref], fields: ["email", "phone"] }, p2.preview.quote.token, key())).toMatchObject({ ok: true });
    expect(await balance(ws)).toBe(b - p2.preview.quote.total);
  });

  it("switched off: reveals work exactly as before (no verification)", async () => {
    calls = 0;
    mode = "undeliverable";
    expect(await reveal(deps, fresh())).toMatchObject({ ok: true });
    expect(calls).toBe(0);
  });

  it("the cache stores no address, only a keyed fingerprint", async () => {
    const rows = await deps.core.prepare("SELECT * FROM email_verifications").all<Record<string, unknown>>();
    expect(rows.results.length).toBeGreaterThan(0);
    expect(JSON.stringify(rows.results)).not.toMatch(/@/);
    const ev = await deps.core.prepare("SELECT * FROM email_verification_events").all<Record<string, unknown>>();
    expect(JSON.stringify(ev.results)).not.toMatch(/@/);
  });
});
