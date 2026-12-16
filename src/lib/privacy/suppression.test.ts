// Phase 2.6a: global suppression service. Synthetic identifiers only.
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb, wrapTestDb } from "../db/sqlite-d1.testutil";
import type { Db } from "../db/types";
import { loadPrivacyKeys, sha256Hex, testPrivacyKeys } from "./keys";
import { HEAD_KEY, journalPending, memoryJournal, PrivacyUnavailable, replayJournal, JOURNAL_PREFIX, startHeadRead } from "./journal";
import { applySuppression, checkSubjects, guardStatement, isBlocked, liftSuppression, suppressedIdentifiers, type PrivacyCtx } from "./suppression";

let core: Db & { raw: DatabaseSync };
let ctx: PrivacyCtx & { journal: ReturnType<typeof memoryJournal> };

beforeEach(async () => {
  core = createTestDb("core");
  ctx = { core, keys: await testPrivacyKeys(), journal: memoryJournal() };
});

const sub = (email: string) => new Map([["s", { identifiers: [{ kind: "email" as const, value: email }] }]]);

describe("keys", () => {
  it("fail closed on missing, malformed or short keys; the highest version is current", async () => {
    const k = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
    expect(await loadPrivacyKeys({})).toMatchObject({ ok: false });
    expect(await loadPrivacyKeys({ PRIVACY_HASH_KEY_1: "not base64!" })).toMatchObject({ ok: false });
    expect(await loadPrivacyKeys({ PRIVACY_HASH_KEY_1: btoa("short") })).toMatchObject({ ok: false });
    const r = await loadPrivacyKeys({ PRIVACY_HASH_KEY_1: k, PRIVACY_HASH_KEY_2: k, OTHER: "x" });
    expect(r).toMatchObject({ ok: true, versions: [1, 2] });
    expect(r.ok && r.keys.current).toBe(2);
  });

  it("after rotation, entries made with the old key still match", async () => {
    const k1 = btoa(String.fromCharCode(...new Uint8Array(32).fill(1)));
    const k2 = btoa(String.fromCharCode(...new Uint8Array(32).fill(2)));
    const before = await loadPrivacyKeys({ PRIVACY_HASH_KEY_1: k1 });
    const after = await loadPrivacyKeys({ PRIVACY_HASH_KEY_1: k1, PRIVACY_HASH_KEY_2: k2 });
    if (!before.ok || !after.ok) throw new Error("keys");
    await applySuppression({ ...ctx, keys: before.keys }, { target: { kind: "email", value: "rot@example.test" }, effect: "suppress", basis: "opt_out", reason: "Synthetic" }, "a");
    expect((await checkSubjects({ ...ctx, keys: after.keys }, sub("rot@example.test"))).size).toBe(1);
  });
});

describe("suppression registry", () => {
  it("stores only keyed hashes, matches every spelling of the same address, and journals the change", async () => {
    const r = await applySuppression(ctx, { target: { kind: "email", value: "Person.One@Example.TEST" }, effect: "suppress", basis: "removal_request", reason: "Synthetic removal" }, "admin@uaegtm.test");
    expect(r).toMatchObject({ ok: true, existing: false });
    const row = await core.prepare("SELECT scheme, key_version, value_hash FROM suppression_registry").first<{ scheme: string; key_version: number; value_hash: string }>();
    expect(row).toMatchObject({ scheme: "hmac", key_version: 1 });
    expect(row!.value_hash).not.toBe(await sha256Hex("person.one@example.test")); // not an unsalted hash
    const dump = JSON.stringify(core.raw.prepare("SELECT * FROM suppression_registry").all()) + JSON.stringify(core.raw.prepare("SELECT * FROM suppression_events").all()) + JSON.stringify(core.raw.prepare("SELECT * FROM admin_audit_log").all()) + [...ctx.journal.data.values()].join();
    expect(dump.toLowerCase()).not.toContain("person.one");
    expect(isBlocked((await checkSubjects(ctx, sub(" person.one@example.test "))).get("s"))).toBe(true);
    expect((await checkSubjects(ctx, sub("someone.else@example.test"))).size).toBe(0);
    expect([...ctx.journal.data.keys()].filter((k) => k.startsWith(JOURNAL_PREFIX))).toHaveLength(1);
    // Idempotent.
    expect(await applySuppression(ctx, { target: { kind: "email", value: "person.one@example.test" }, effect: "suppress", basis: "removal_request", reason: "Again" }, "a")).toMatchObject({ ok: true, existing: true });
  });

  it("can't be edited or deleted; lifting needs a basis and is recorded", async () => {
    const r = (await applySuppression(ctx, { target: { kind: "phone", value: "+971501234567" }, effect: "suppress", basis: "objection", reason: "Synthetic" }, "a")) as { id: string };
    await expect(core.prepare("DELETE FROM suppression_registry").run()).rejects.toThrow(/suppression_no_delete/);
    await expect(core.prepare("UPDATE suppression_registry SET value_hash = ?").bind("0".repeat(64)).run()).rejects.toThrow(/suppression_immutable/);
    expect(await liftSuppression(ctx, r.id, "", "x", "a")).toMatchObject({ ok: false, code: "invalid" });
    expect(await liftSuppression(ctx, r.id, "Data subject withdrew the objection (ticket PR-1)", "Confirmed by email", "a")).toEqual({ ok: true });
    expect(await liftSuppression(ctx, r.id, "Again basis", "Again", "a")).toMatchObject({ ok: false, code: "conflict" });
    expect((await checkSubjects(ctx, new Map([["s", { identifiers: [{ kind: "phone" as const, value: "050 123 4567" }] }]]))).size).toBe(0);
    const ev = await core.prepare("SELECT action FROM suppression_events ORDER BY seq").all<{ action: string }>();
    expect(ev.results.map((e) => e.action)).toEqual(["applied", "lifted"]);
  });

  it("field-level and temporary restrictions", async () => {
    await applySuppression(ctx, { target: { kind: "contact_id", ref: "b2b:person:p1" }, fields: ["phone"], effect: "suppress", basis: "objection", reason: "Phone only" }, "a");
    await applySuppression(ctx, { target: { kind: "contact_id", ref: "b2b:person:p2" }, effect: "restrict", restrictUntil: new Date(Date.now() + 86400_000).toISOString(), basis: "restriction", reason: "Accuracy contested" }, "a");
    const b = await checkSubjects(ctx, new Map([["p1", { contactIds: ["b2b:person:p1"] }], ["p2", { contactIds: ["b2b:person:p2"] }], ["p3", { contactIds: ["b2b:person:p3"] }]]));
    expect(isBlocked(b.get("p1"), "phone")).toBe(true);
    expect(isBlocked(b.get("p1"), "email")).toBe(false);
    expect(b.get("p2")).toBe("all");
    expect(b.has("p3")).toBe(false);
    // The restriction ends on its own.
    const later = await checkSubjects(ctx, new Map([["p2", { contactIds: ["b2b:person:p2"] }]]), new Date(Date.now() + 2 * 86400_000));
    expect(later.size).toBe(0);
    expect(await applySuppression(ctx, { target: { kind: "contact_id", ref: "b2b:person:p4" }, effect: "restrict", basis: "restriction", reason: "No end date" }, "a")).toMatchObject({ ok: false });
  });

  it("the in-transaction guard aborts a batch touching a suppressed field, and lets others through", async () => {
    await applySuppression(ctx, { target: { kind: "contact_id", ref: "b2b:person:p1" }, fields: ["phone"], effect: "suppress", basis: "objection", reason: "Phone only" }, "a");
    const marker = () => core.prepare("INSERT INTO emirates (code, name_en) VALUES ('ZZ', 'test') ON CONFLICT DO NOTHING");
    const g1 = await guardStatement(ctx, [{ subject: { contactIds: ["b2b:person:p1"] }, fields: ["phone"] }]);
    await expect(core.batch([g1!, marker()])).rejects.toThrow(/suppressed/);
    expect(await core.prepare("SELECT COUNT(*) AS n FROM emirates WHERE code = 'ZZ'").first()).toEqual({ n: 0 });
    const g2 = await guardStatement(ctx, [{ subject: { contactIds: ["b2b:person:p1"] }, fields: ["email"] }]);
    await core.batch([g2!]);
    expect(await core.prepare("SELECT COUNT(*) AS n FROM privacy_guard").first()).toEqual({ n: 0 });
  });
});

describe("persistence across a database restore", () => {
  it("replaying the journal restores suppressions and lifts missing from the restored database", async () => {
    await applySuppression(ctx, { target: { kind: "email", value: "a@example.test" }, effect: "suppress", basis: "removal_request", reason: "One" }, "a");
    const r2 = (await applySuppression(ctx, { target: { kind: "email", value: "b@example.test" }, effect: "suppress", basis: "opt_out", reason: "Two" }, "a")) as { id: string };
    await liftSuppression(ctx, r2.id, "Consent given again (synthetic)", "Test", "a");
    // A "restored" database from before any of this.
    const restored = createTestDb("core");
    const out = await replayJournal(restored, ctx.journal, "restore-drill");
    expect(out).toMatchObject({ restored: 2, lifted: 1 });
    const rctx = { ...ctx, core: restored };
    expect((await checkSubjects(rctx, sub("a@example.test"))).size).toBe(1);
    expect((await checkSubjects(rctx, sub("b@example.test"))).size).toBe(0);
    // Running it again changes nothing.
    expect(await replayJournal(restored, ctx.journal, "again")).toMatchObject({ restored: 0, lifted: 0 });
    expect([...ctx.journal.data.keys()].every((k) => k.startsWith(JOURNAL_PREFIX) || k === HEAD_KEY)).toBe(true);
  });
});

describe("migration of the old suppression list (0011)", () => {
  function upTo0010() {
    const raw = new DatabaseSync(":memory:");
    raw.exec("PRAGMA foreign_keys = ON;");
    const dir = join(__dirname, "../../../migrations/core");
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    for (const f of files.filter((f) => f < "0011")) raw.exec(readFileSync(join(dir, f), "utf8"));
    // 0011 and every later migration, applied after the legacy rows are in place.
    return { raw, m0011: files.filter((f) => f >= "0011").map((f) => readFileSync(join(dir, f), "utf8")).join("\n") };
  }

  it("keeps every legacy entry, still blocks it, and re-keys it when the identifier is seen again", async () => {
    const { raw, m0011 } = upTo0010();
    const ins = raw.prepare("INSERT INTO suppressions (id, kind, value_hash, reason, created_at, created_by) VALUES (?, ?, ?, ?, '2026-12-01T00:00:00Z', 'admin')");
    ins.run("old1", "email", await sha256Hex("legacy@example.test"), "Opted out");
    ins.run("old2", "phone", await sha256Hex("+971501112233"), null);
    raw.exec(m0011);
    const rows = raw.prepare("SELECT id, scheme, basis, status FROM suppression_registry ORDER BY id").all();
    expect(rows).toEqual([
      { id: "old1", scheme: "sha256-legacy", basis: "legacy", status: "active" },
      { id: "old2", scheme: "sha256-legacy", basis: "legacy", status: "active" },
    ]);
    expect(raw.prepare("SELECT COUNT(*) AS n FROM suppression_events WHERE action = 'migrated'").get()).toEqual({ n: 2 });
    expect(raw.prepare("SELECT name FROM sqlite_master WHERE name = 'suppressions'").get()).toBeUndefined();

    const mctx = { core: wrapTestDb(raw), keys: ctx.keys, journal: memoryJournal() };
    const hit = await suppressedIdentifiers(mctx, [{ kind: "email", value: "legacy@example.test" }]);
    expect(hit.has("email:legacy@example.test")).toBe(true);
    const after = raw.prepare("SELECT scheme, status, basis FROM suppression_registry ORDER BY created_at, scheme").all();
    expect(after).toContainEqual({ scheme: "sha256-legacy", status: "superseded", basis: "legacy" });
    expect(after).toContainEqual({ scheme: "hmac", status: "active", basis: "legacy" });
    // Still blocked after the re-key; the phone entry is untouched and still blocks.
    expect((await suppressedIdentifiers(mctx, [{ kind: "email", value: "legacy@example.test" }])).size).toBe(1);
    expect((await suppressedIdentifiers(mctx, [{ kind: "phone", value: "+971501112233" }])).size).toBe(1);
  });
});

describe("2.6a safeguards", () => {
  const apply = (c: PrivacyCtx, email: string, extra: Partial<Parameters<typeof applySuppression>[1]> = {}) =>
    applySuppression(c, { target: { kind: "email", value: email }, effect: "suppress", basis: "removal_request", reason: "Synthetic", ...extra }, "a");

  it("a restored database serves nothing removed: the very first check reconciles it (no window)", async () => {
    await apply(ctx, "gone@example.test");
    const restored = createTestDb("core"); // as if restored from before the removal
    const rctx = { ...ctx, core: restored };
    // No cron involved: the first read reconciles before answering.
    expect(isBlocked((await checkSubjects(rctx, sub("gone@example.test"))).get("s"))).toBe(true);
    expect(await restored.prepare("SELECT COUNT(*) AS n FROM suppression_events WHERE action = 'replayed'").first()).toEqual({ n: 1 });
  });

  it("a head read started earlier in the request gives the same protection (restore, unreadable journal)", async () => {
    await apply(ctx, "early@example.test");
    const restored = createTestDb("core");
    const rctx = { ...ctx, core: restored };
    const head = startHeadRead(ctx.journal); // started before the search query, as the search handler does
    expect(isBlocked((await checkSubjects(rctx, sub("early@example.test"), new Date(), head)).get("s"))).toBe(true);
    ctx.journal.failReads = true;
    const failed = startHeadRead(ctx.journal);
    ctx.journal.failReads = false;
    await expect(checkSubjects(ctx, sub("anyone@example.test"), new Date(), failed)).rejects.toBeInstanceOf(PrivacyUnavailable);
  });

  it("fails closed when the journal can't be read, or the database can't catch up", async () => {
    await apply(ctx, "x@example.test");
    ctx.journal.failReads = true;
    await expect(checkSubjects(ctx, sub("anyone@example.test"))).rejects.toBeInstanceOf(PrivacyUnavailable);
    ctx.journal.failReads = false;
    // A head newer than anything in the journal (e.g. a lost entry): reconciliation can't catch up → closed.
    ctx.journal.data.set(HEAD_KEY, JSON.stringify({ at: "2999-01-01T00:00:00.000Z" }));
    await expect(checkSubjects(ctx, sub("anyone@example.test"))).rejects.toThrow(/behind/);
  });

  it("founder scenario: DB write ok, backup write fails, restore before the cron: never acknowledged, so never silently lost", async () => {
    ctx.journal.failWrites = true;
    const r = await apply(ctx, "late@example.test");
    // 1–3: approved, database written, backup storage failed → NOT acknowledged.
    expect(r).toMatchObject({ ok: false, code: "not_durable" });
    // The database already protects meanwhile.
    ctx.journal.failWrites = false;
    expect(isBlocked((await checkSubjects(ctx, sub("late@example.test"))).get("s"))).toBe(true);
    // 4: a restore before anything journalled it loses the database row. Because it was never
    // acknowledged, the request is still open (2.6b) and the requester was told nothing.
    // 5: retrying the same suppression (idempotent) journals it and only then acknowledges it.
    const again = await apply(ctx, "late@example.test");
    expect(again).toMatchObject({ ok: true, existing: true });
    expect(isBlocked((await checkSubjects({ ...ctx, core: createTestDb("core") }, sub("late@example.test"))).get("s"))).toBe(true);
  });

  it("an unacknowledged suppression is also journalled by the cron, after which a restore keeps it", async () => {
    ctx.journal.failWrites = true;
    expect(await apply(ctx, "cron@example.test")).toMatchObject({ ok: false, code: "not_durable" });
    ctx.journal.failWrites = false;
    expect(await journalPending(core, ctx.journal)).toBe(1);
    expect(isBlocked((await checkSubjects({ ...ctx, core: createTestDb("core") }, sub("cron@example.test"))).get("s"))).toBe(true);
  });

  it("database write failure after the journal write over-protects, never under-protects", async () => {
    const broken = { ...ctx, core: { ...core, batch: async () => Promise.reject(new Error("D1 down (test)")) } };
    await expect(apply(broken, "half@example.test")).rejects.toThrow(/D1 down/);
    // The journal has it, so the next read reconciles it in.
    expect(isBlocked((await checkSubjects(ctx, sub("half@example.test"))).get("s"))).toBe(true);
  });

  it("a lift whose journal write fails stays lifted now; a restore re-applies the suppression (safe side)", async () => {
    const r = (await apply(ctx, "lift@example.test")) as { id: string };
    ctx.journal.failWrites = true;
    expect(await liftSuppression(ctx, r.id, "Withdrawn objection (synthetic)", "Test", "a")).toEqual({ ok: true, journalPending: true });
    ctx.journal.failWrites = false;
    expect((await checkSubjects(ctx, sub("lift@example.test"))).size).toBe(0);
    expect((await checkSubjects({ ...ctx, core: createTestDb("core") }, sub("lift@example.test"))).size).toBe(1);
    await journalPending(core, ctx.journal);
    expect((await checkSubjects({ ...ctx, core: createTestDb("core") }, sub("lift@example.test"))).size).toBe(0);
  });

  it("temporary restrictions keep their end date through a restore", async () => {
    const until = new Date(Date.now() + 3 * 86400_000).toISOString();
    await apply(ctx, "temp@example.test", { effect: "restrict", restrictUntil: until, basis: "restriction" });
    const restored = createTestDb("core");
    expect((await checkSubjects({ ...ctx, core: restored }, sub("temp@example.test"))).size).toBe(1);
    expect(await restored.prepare("SELECT restrict_until FROM suppression_registry").first()).toEqual({ restrict_until: until });
    expect((await checkSubjects({ ...ctx, core: restored }, sub("temp@example.test"), new Date(Date.now() + 4 * 86400_000))).size).toBe(0);
  });

  it("an older journal entry never overrides a newer decision in the database", async () => {
    const r = (await apply(ctx, "order@example.test")) as { id: string };
    await liftSuppression(ctx, r.id, "Consent given again (synthetic)", "Test", "a");
    // Replaying everything again (as after a partial restore) must leave it lifted, not re-activate it.
    await replayJournal(core, ctx.journal, "test");
    expect(await core.prepare("SELECT status FROM suppression_registry WHERE id = ?").bind(r.id).first()).toEqual({ status: "lifted" });
    // And a fresh restore ends lifted too (entries applied in time order).
    const restored = createTestDb("core");
    await replayJournal(restored, ctx.journal, "test");
    expect(await restored.prepare("SELECT status FROM suppression_registry WHERE id = ?").bind(r.id).first()).toEqual({ status: "lifted" });
  });
});
