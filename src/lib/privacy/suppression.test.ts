// Phase 2.6a: global suppression service. Synthetic identifiers only.
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb, wrapTestDb } from "../db/sqlite-d1.testutil";
import type { Db } from "../db/types";
import { loadPrivacyKeys, sha256Hex, testPrivacyKeys } from "./keys";
import { memoryJournal, replayJournal, JOURNAL_PREFIX } from "./journal";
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
    expect((await checkSubjects({ core, keys: after.keys }, sub("rot@example.test"))).size).toBe(1);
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
    expect(ctx.journal.data.size).toBe(1);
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
    expect([...ctx.journal.data.keys()].every((k) => k.startsWith(JOURNAL_PREFIX))).toBe(true);
  });
});

describe("migration of the old suppression list (0011)", () => {
  function upTo0010() {
    const raw = new DatabaseSync(":memory:");
    raw.exec("PRAGMA foreign_keys = ON;");
    const dir = join(__dirname, "../../../migrations/core");
    const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
    for (const f of files.filter((f) => f < "0011")) raw.exec(readFileSync(join(dir, f), "utf8"));
    return { raw, m0011: readFileSync(join(dir, files.find((f) => f.startsWith("0011"))!), "utf8") };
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
