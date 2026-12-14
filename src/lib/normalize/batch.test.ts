// Normalise step on synthetic data (never founder data): retries, shared contacts, suppression,
// a second source for the same place, encryption, fail-closed privacy.
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { decryptValue, testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { memoryJournal } from "@/lib/privacy/journal";
import { applySuppression, type PrivacyCtx } from "@/lib/privacy/suppression";
import { normalizeChunk, startNormalize, type BatchCounts, type NormalizeDeps } from "./batch";

const CSV = [
  "Name,Category,Emirate,Area,Phone,Email,Website,Place ID,Latitude,Longitude",
  "Gym One,Gym,Dubai,Al Barsha,+97143001111,info@gym-one.example,https://gym-one.example,PID-1,25.10,55.20",
  "Gym One Marina,Gym,Dubai,Dubai Marina,+97143001111,marina@gym-one.example,https://gym-one.example,PID-2,25.08,55.14",
  "Yoga House,Yoga studio,Dubai,Al Barsha,+971501112222,hello@yoga.example,,PID-3,25.11,55.21",
  "Kids Club,Gym,Sharjah,Al Nahda,+97165553333,,,PID-4,25.30,55.37",
  "Quiet Studio,Gym,Dubai,Al Barsha,+971502223333,,,PID-5,25.12,55.22",
].join("\n");

async function setup(csv = CSV, existing?: { core: ReturnType<typeof createTestDb>; local: Db; identity: Db }) {
  const imp = await importCsvForTest(csv, { name: existing ? "Second source" : "Synthetic gyms", core: existing?.core, intake: existing?.local });
  const identity = existing?.identity ?? createTestDb("identity");
  const deps: NormalizeDeps = { core: imp.core, local: imp.intake, identity, contactKeys: await testContactKeys(), privacy: imp.privacy, actor: "test-admin@example.com" };
  return { ...imp, identity, deps };
}

async function runAll(deps: NormalizeDeps, jobId: string, limit = 2) {
  const s = await startNormalize(deps, jobId, deps.actor);
  if (!s.ok) throw new Error(s.error);
  for (let i = 0; i < 100; i++) if ((await normalizeChunk(deps, s.batchId, limit)).done) break;
  const b = await deps.local.prepare("SELECT status, counts FROM normalize_batches WHERE batch_id = ?").bind(s.batchId).first<{ status: string; counts: string }>();
  return { batchId: s.batchId, status: b!.status, counts: JSON.parse(b!.counts) as BatchCounts };
}
const count = async (db: Db, sql: string, ...args: unknown[]) => (await db.prepare(sql).bind(...args).first<{ n: number }>())!.n;

describe("normalise step", () => {
  it("creates draft locations, organisations and encrypted contact points; shared values stay separate entities", async () => {
    const { deps, jobId } = await setup();
    const r = await runAll(deps, jobId);
    expect(r.status).toBe("normalized");
    expect(r.counts).toMatchObject({ records: 5, created: 5, linkedExisting: 0, suppressedRecords: 0 });
    expect(await count(deps.local, "SELECT COUNT(*) AS n FROM locations WHERE publish_status = 'draft'")).toBe(5);
    expect(await count(deps.local, "SELECT COUNT(*) AS n FROM locations WHERE publish_status <> 'draft'")).toBe(0);
    expect(await count(deps.identity, "SELECT COUNT(*) AS n FROM organizations")).toBe(5);
    // The shared landline is one contact point linked to two businesses, which stay two entities.
    const shared = await deps.identity.prepare("SELECT contact_point_id, COUNT(*) AS n FROM contact_links GROUP BY contact_point_id HAVING n > 1").all<{ contact_point_id: string; n: number }>();
    expect(shared.results).toHaveLength(1);
    const cand = await deps.identity.prepare("SELECT kind, signals FROM match_candidates").all<{ kind: string; signals: string }>();
    expect(cand.results.some((c) => c.kind === "possible_branch" && c.signals.includes("shared_phone") && c.signals.includes("shared_domain"))).toBe(true);
    // No value in readable form in the identity DB or in provenance; decryptable with the key.
    const dump = JSON.stringify((await deps.identity.prepare("SELECT * FROM contact_points").all()).results) + JSON.stringify((await deps.local.prepare("SELECT * FROM field_provenance").all()).results);
    expect(dump).not.toMatch(/4300111|info@gym-one|marina@gym-one|hello@yoga|501112222/); // the email domain alone is a stored descriptor
    const cp = await deps.identity.prepare("SELECT kind, value_enc, enc_key_version FROM contact_points WHERE email_domain = 'yoga.example'").first<{ kind: "email"; value_enc: string; enc_key_version: number }>();
    expect(await decryptValue(deps.contactKeys, cp!.kind, cp!.value_enc, cp!.enc_key_version)).toBe("hello@yoga.example");
    // Every location has provenance for its name, with class and rule version.
    expect(await count(deps.local, "SELECT COUNT(*) AS n FROM field_provenance WHERE field = 'name' AND selected = 1 AND rule_version = 1")).toBe(5);
    expect(await count(deps.local, "SELECT COUNT(*) AS n FROM field_provenance WHERE field LIKE 'contact:%' AND privacy_class <> 'none' AND verification = 'format_valid'")).toBeGreaterThan(0);
  });

  it("a chunk repeated after a crash creates nothing twice", async () => {
    const { deps, jobId } = await setup();
    const s = await startNormalize(deps, jobId, deps.actor);
    if (!s.ok) throw new Error();
    await normalizeChunk(deps, s.batchId, 3);
    const snapshot = async () => [
      await count(deps.identity, "SELECT COUNT(*) AS n FROM organizations"),
      await count(deps.identity, "SELECT COUNT(*) AS n FROM contact_points"),
      await count(deps.identity, "SELECT COUNT(*) AS n FROM contact_links"),
      await count(deps.identity, "SELECT COUNT(*) AS n FROM entity_links"),
      await count(deps.local, "SELECT COUNT(*) AS n FROM locations"),
      await count(deps.local, "SELECT COUNT(*) AS n FROM field_provenance"),
    ];
    const before = await snapshot();
    // Simulate a crash just before the checkpoint: the same chunk runs again.
    await deps.local.prepare("UPDATE normalize_batches SET next_staged_id = 0, counts = '{}' WHERE batch_id = ?").bind(s.batchId).run();
    await normalizeChunk(deps, s.batchId, 3);
    expect(await snapshot()).toEqual(before);
    // Starting again on a finished batch changes nothing either.
    for (let i = 0; i < 10; i++) if ((await normalizeChunk(deps, s.batchId, 3)).done) break;
    const again = await startNormalize(deps, jobId, deps.actor);
    expect(again).toMatchObject({ ok: true, batchId: s.batchId, status: "normalized" });
  });

  it("suppressed values are never written, a suppressed source record is skipped, and privacy outages stop the step", async () => {
    const { deps, jobId, sourceId, intake } = await setup();
    const p = deps.privacy;
    await applySuppression(p, { target: { kind: "phone", value: "+971501112222" }, effect: "suppress", basis: "removal_request", reason: "Synthetic removal" }, "admin");
    const key = await intake.prepare("SELECT record_key FROM staged_records ORDER BY id LIMIT 1 OFFSET 4").first<{ record_key: string }>();
    await applySuppression(p, { target: { kind: "source_record", ref: `${sourceId}:${key!.record_key}` }, effect: "suppress", basis: "removal_request", reason: "Synthetic removal" }, "admin");
    const r = await runAll(deps, jobId);
    expect(r.counts).toMatchObject({ suppressedRecords: 1, suppressedContacts: 1, created: 4 });
    expect(await count(deps.identity, "SELECT COUNT(*) AS n FROM contact_points WHERE line_type = 'mobile'")).toBe(0);

    const second = await setup();
    const broken: PrivacyCtx = { ...second.deps.privacy, journal: Object.assign(memoryJournal(), { failReads: true }) };
    const s = await startNormalize(second.deps, second.jobId, "a");
    if (!s.ok) throw new Error();
    await expect(normalizeChunk({ ...second.deps, privacy: broken }, s.batchId)).rejects.toThrow();
    expect(await count(second.deps.identity, "SELECT COUNT(*) AS n FROM contact_points")).toBe(0);
    expect(await count(second.deps.local, "SELECT COUNT(*) AS n FROM locations")).toBe(0);
  });

  it("a second source with the same place ID adds a source to the existing location, never a duplicate or an overwrite", async () => {
    const first = await setup();
    await runAll(first.deps, first.jobId);
    const second = await setup(["Name,Category,Emirate,Area,Phone,Place ID", "GYM ONE,Gym,Dubai,Al Barsha,+97143009999,PID-1", "Other Name Entirely,Gym,Dubai,Al Barsha,,PID-3"].join("\n"), { core: first.core, local: first.intake, identity: first.identity });
    const r = await runAll(second.deps, second.jobId);
    expect(r.counts).toMatchObject({ records: 2, linkedExisting: 1, created: 1 });
    expect(await count(first.intake, "SELECT COUNT(*) AS n FROM locations")).toBe(6);
    // The existing name is still the selected value; the new source's value is an alternative.
    const names = await first.intake.prepare("SELECT l.name, p.selected FROM field_provenance p JOIN locations l ON l.id = p.location_id JOIN external_ids e ON e.location_id = l.id WHERE e.value = 'PID-1' AND p.field = 'name' ORDER BY p.selected DESC").all<{ name: string; selected: number }>();
    expect(names.results).toEqual([{ name: "Gym One", selected: 1 }, { name: "Gym One", selected: 0 }]);
    // Same place ID but a different name: a conflict for review, not a link.
    expect(await count(first.identity, "SELECT COUNT(*) AS n FROM match_candidates WHERE kind = 'conflicting_identity'")).toBe(1);
  });

  it("only completed Local Business imports can be normalised, and never a real dataset while L3 is open (C-49)", async () => {
    const { deps } = await setup();
    expect(await startNormalize(deps, "missing", "a")).toEqual({ ok: false, error: "Import not found." });
    const real = await importCsvForTest(CSV, { name: "Real-looking", dataKind: "real" });
    const r = await startNormalize({ core: real.core, local: real.intake }, real.jobId, "a");
    expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/legal review \(L3\)/) });
    expect(await count(real.intake, "SELECT COUNT(*) AS n FROM normalize_batches")).toBe(0);
    // The label is fixed: a real source can't be relabelled as synthetic to get past the check.
    await expect(real.core.prepare("UPDATE data_sources SET data_kind = 'synthetic' WHERE id = ?").bind(real.sourceId).run()).rejects.toThrow(/data_kind_fixed/);
  });
});
