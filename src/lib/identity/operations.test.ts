// Reconciliation, privacy sweep, retention, readiness and publishing (Phase 3.1), synthetic data only.
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { cancelNormalize, normalizeChunk, startNormalize } from "@/lib/normalize/batch";
import { publicationReadiness, publishBatch } from "@/lib/normalize/publish";
import { memoryJournal } from "@/lib/privacy/journal";
import { applySuppression } from "@/lib/privacy/suppression";
import { testContactKeys } from "./crypto";
import { decideCandidate, listCandidates } from "./review";
import { lastRuns, privacySweep, privacySweepBegin, privacySweepEnd, privacySweepFail, privacySweepStep, reconcile, reconcileBegin, reconcileEnd, reconcileFail, reconcileStep, retention } from "./operations";
import { ensureOrganization } from "./organizations";
import { memoryHistory } from "@/lib/normalize/history.testutil";
import { FLAG_BITS } from "@/lib/search/local-index";

const CSV = [
  "Name,Category,Emirate,Area,Phone,Email,Website,Place ID,Latitude,Longitude",
  "Gym One,Gym,Dubai,Al Barsha,+971505550101,info@gym-one.example,https://gym-one.example,SYN-1,25.1,55.2",
  "GYM ONE,Gym,Dubai,Al Barsha,+971505550101,,,SYN-2,25.1001,55.2001",
  "Yoga House,Yoga studio,Dubai,Al Barsha,+971505550102,hello@yoga.example,,SYN-3,25.12,55.22",
  "Quiet Studio,Gym,Sharjah,Al Nahda,+97165550103,,,SYN-4,25.3,55.37",
].join("\n");
const n = async (db: Db, sql: string, ...a: unknown[]) => (await db.prepare(sql).bind(...a).first<{ n: number }>())!.n;

async function setup(finish = true) {
  const imp = await importCsvForTest(CSV);
  const identity = createTestDb("identity");
  const contactKeys = await testContactKeys();
  const deps = { core: imp.core, local: imp.intake, identity, contactKeys, privacy: imp.privacy, history: memoryHistory(), actor: "t" };
  const s = await startNormalize(deps, imp.jobId, "t");
  if (!s.ok) throw new Error(s.error);
  if (finish) for (let i = 0; i < 20; i++) if ((await normalizeChunk(deps, s.batchId)).done) break;
  return { ...deps, imp, batchId: s.batchId };
}
const loc = async (local: Db, name: string) => (await local.prepare("SELECT id, origin_source_id, origin_record_key FROM locations WHERE name = ?").bind(name).first<{ id: string; origin_source_id: string; origin_record_key: string }>())!;

describe("privacy sweep", () => {
  it("runs slice by slice with the same result as one pass, and always moves forward", async () => {
    const d = await setup();
    await applySuppression(d.privacy, { target: { kind: "email", value: "hello@yoga.example" }, effect: "suppress", basis: "removal_request", reason: "Synthetic removal" }, "admin");
    const quiet = await loc(d.local, "Quiet Studio");
    await applySuppression(d.privacy, { target: { kind: "source_record", ref: `${quiet.origin_source_id}:${quiet.origin_record_key}` }, effect: "suppress", basis: "objection", reason: "Synthetic objection" }, "admin");
    let cursor = await privacySweepBegin(d.local, "admin");
    let slices = 0;
    for (;;) {
      const r = await privacySweepStep(d, cursor, 0); // zero budget: one page per slice
      cursor = JSON.parse(JSON.stringify(r.cursor)); // travels between Workflow steps as JSON
      slices++;
      if (r.done) break;
      expect(slices).toBeLessThan(50);
    }
    expect(slices).toBeGreaterThan(2);
    expect(await d.local.prepare("SELECT status FROM operation_runs WHERE id = ?").bind(cursor.runId).first<{ status: string }>()).toEqual({ status: "running" });
    expect(await privacySweepEnd(d.local, cursor)).toMatchObject({ status: "ok", contactPointsErased: 1, locationsWithdrawn: 1, linksRemoved: 1 });
    expect(await d.local.prepare("SELECT status FROM operation_runs WHERE id = ?").bind(cursor.runId).first<{ status: string }>()).toEqual({ status: "ok" });
    // A failed sweep is recorded as failed, never left "running".
    const c2 = await privacySweepBegin(d.local, "admin");
    await privacySweepFail(d.local, c2.runId, "boom");
    expect(await d.local.prepare("SELECT status FROM operation_runs WHERE id = ?").bind(c2.runId).first<{ status: string }>()).toEqual({ status: "failed" });
  });

  it("erases suppressed contact values, withdraws suppressed records, and never brings them back", async () => {
    const d = await setup();
    await applySuppression(d.privacy, { target: { kind: "email", value: "hello@yoga.example" }, effect: "suppress", basis: "removal_request", reason: "Synthetic removal" }, "admin");
    const quiet = await loc(d.local, "Quiet Studio");
    await applySuppression(d.privacy, { target: { kind: "source_record", ref: `${quiet.origin_source_id}:${quiet.origin_record_key}` }, effect: "suppress", basis: "objection", reason: "Synthetic objection" }, "admin");
    const r = await privacySweep(d, "admin");
    expect(r).toMatchObject({ status: "ok", contactPointsErased: 1, locationsWithdrawn: 1, linksRemoved: 1 });
    expect(await n(d.identity, "SELECT COUNT(*) AS n FROM contact_points WHERE value_enc = ''")).toBe(1);
    expect(await n(d.identity, "SELECT COUNT(*) AS n FROM contact_point_erasures WHERE reason = 'suppressed'")).toBe(1);
    expect(await n(d.local, "SELECT COUNT(*) AS n FROM locations WHERE id = ? AND publish_status = 'withdrawn'", quiet.id)).toBe(1);
    // Re-normalising doesn't restore the erased value (the suppression check drops it first).
    await d.local.prepare("UPDATE normalize_batches SET status = 'running', next_staged_id = 0").run();
    for (let i = 0; i < 20; i++) if ((await normalizeChunk(d, d.batchId)).done) break;
    expect(await n(d.identity, "SELECT COUNT(*) AS n FROM contact_points WHERE value_enc = ''")).toBe(1);
    // Fails closed when the suppression journal can't be read; the failure is recorded.
    await expect(privacySweep({ ...d, privacy: { ...d.privacy, journal: Object.assign(memoryJournal(), { failReads: true }) } }, "admin")).rejects.toThrow();
    expect((await lastRuns(d.local)).find((x) => x.kind === "privacy_sweep")?.status).toBe("failed");
  });
});

describe("reconciliation", () => {
  it("finds missing and merged organisations, dangling links and batch mismatches", async () => {
    const d = await setup();
    expect(await reconcile(d, "admin")).toMatchObject({ status: "ok", locations: 4, missingOrganizations: 0, batchMismatches: 0 });
    // Organisations exist on demand (e.g. after a branch decision): create them as that would.
    for (const name of ["Gym One", "Yoga House", "GYM ONE"]) await ensureOrganization(d, (await loc(d.local, name)).id);
    const gym = (await d.local.prepare("SELECT id, organization_id FROM locations WHERE name = 'Gym One'").first<{ id: string; organization_id: string }>())!;
    const yoga = (await d.local.prepare("SELECT id, organization_id FROM locations WHERE name = 'Yoga House'").first<{ id: string; organization_id: string }>())!;
    // A merged organisation is followed; a lost one is reported and hidden from search.
    await d.identity.prepare("UPDATE organizations SET status = 'merged', merged_into = ? WHERE id = ?").bind(yoga.organization_id, gym.organization_id).run();
    const second = (await d.local.prepare("SELECT id, organization_id FROM locations WHERE name = 'GYM ONE'").first<{ id: string; organization_id: string }>())!;
    await d.local.prepare("INSERT INTO search_local (location_id, name, sort_key, updated_at) VALUES (?, 'GYM ONE', 'gym 1', 'x')").bind(second.id).run();
    await d.identity.prepare("DELETE FROM organizations WHERE id = ?").bind(second.organization_id).run(); // a lost identity write
    const quiet = await loc(d.local, "Quiet Studio"); // a lost product write (e.g. local DB restored)
    // A second source linked to it (multiple-source relationship): its link row would dangle too.
    await d.identity.prepare("INSERT INTO entity_links (id, entity_type, entity_ref, source_id, source_record_key, method, confidence, reason, decided_by, decided_at) VALUES ('el_x', 'location', ?, 'src2key0', 'r9', 'external_id', 0.95, 'x', 't', 'x')").bind(`local:${quiet.id}`).run();
    for (const t of ["location_categories", "external_ids", "location_attributes", "location_provenance"]) await d.local.prepare(`DELETE FROM ${t} WHERE location_id = ?`).bind(quiet.id).run();
    await d.local.prepare("DELETE FROM locations WHERE id = ?").bind(quiet.id).run();
    const r = await reconcile(d, "admin");
    expect(r).toMatchObject({ status: "issues", repointedMerged: 1, missingOrganizations: 1, hiddenFromSearch: 1, danglingContactLinks: 1, danglingEntityLinks: 1, batchMismatches: 1 });
    expect(await n(d.local, "SELECT 1 - visible AS n FROM search_local WHERE location_id = ?", second.id)).toBe(1);
    expect(await n(d.local, "SELECT COUNT(*) AS n FROM locations WHERE id = ? AND organization_id = ?", gym.id, yoga.organization_id)).toBe(1);
    expect(JSON.stringify(r)).not.toMatch(/@|\+971|555 01/) /* contact values never appear (hex ids may contain "555") */; // ids and counts only
  });

  it("runs slice by slice with the same result as one pass, and always moves forward (C-161)", async () => {
    const d = await setup();
    // A link to a business that no longer exists, and a B2B link that must be ignored by the local scan.
    await d.identity.prepare("INSERT INTO entity_links (id, entity_type, entity_ref, source_id, source_record_key, method, confidence, reason, decided_by, decided_at) VALUES ('el_gone', 'location', 'local:loc_gone', 'src2key0', 'r8', 'external_id', 0.95, 'x', 't', 'x'), ('el_b2b', 'location', 'b2b:p_1', 'src2key0', 'r7', 'external_id', 0.95, 'x', 't', 'x')").run();
    const whole = await reconcile(d, "admin");
    let cursor = await reconcileBegin(d.local, "admin");
    const phases = new Set<string>();
    let slices = 0;
    for (;;) {
      const r = await reconcileStep(d, cursor, 0); // zero budget: one page per slice
      slices++;
      phases.add(r.cursor.phase);
      cursor = JSON.parse(JSON.stringify(r.cursor)); // the cursor travels between Workflow steps as JSON
      if (r.done) break;
      expect(slices).toBeLessThan(50);
    }
    const sliced = await reconcileEnd(d.local, cursor);
    expect(slices).toBeGreaterThan(1);
    expect([...phases]).toEqual(expect.arrayContaining(["contact_links", "entity_links", "batches"]));
    expect(sliced).toMatchObject({ status: "issues", locations: 4, danglingEntityLinks: 1, danglingContactLinks: 0 });
    expect({ ...sliced, examples: [] }).toEqual({ ...whole, examples: [] });
    expect((await lastRuns(d.local)).find((x) => x.kind === "reconcile")?.status).toBe("issues");
    // A failed run is recorded as failed, so publishing stays blocked.
    const c2 = await reconcileBegin(d.local, "admin");
    await reconcileFail(d.local, c2.runId, "step timed out");
    expect(await d.local.prepare("SELECT status FROM operation_runs WHERE id = ?").bind(c2.runId).first<{ status: string }>()).toEqual({ status: "failed" });
  });
});

describe("retention", () => {
  it("removes drafts of cancelled normalisations after the retention period and erases unlinked values", async () => {
    const d = await setup(false);
    await normalizeChunk(d, d.batchId, 2);
    await cancelNormalize(d.local, d.batchId);
    const membersBefore = await n(d.identity, "SELECT COUNT(*) AS n FROM match_group_members");
    expect((await retention(d, "admin")).draftsDeleted).toBe(0); // too recent
    const later = () => new Date(Date.now() + 31 * 86400_000);
    const r = await retention({ ...d, now: later }, "admin");
    expect(r.draftsDeleted).toBe(2);
    expect(r.unlinkedContactValuesErased).toBeGreaterThan(0);
    expect(await n(d.local, "SELECT COUNT(*) AS n FROM locations")).toBe(0);
    expect(await n(d.identity, "SELECT COUNT(*) AS n FROM contact_links")).toBe(0);
    expect(await n(d.identity, "SELECT COUNT(*) AS n FROM contact_points WHERE value_enc <> ''")).toBe(0);
    // The deleted drafts also left their review groups (found by key, no index needed).
    expect(membersBefore).toBeGreaterThan(0);
    expect(await n(d.identity, "SELECT COUNT(*) AS n FROM match_group_members")).toBe(0);
    expect(await n(d.identity, "SELECT COUNT(*) AS n FROM match_groups WHERE members <> 0")).toBe(0);
  });
});

describe("staged copies", () => {
  it("are removed once published and a clean reconciliation ran after publishing (no 30-day wait)", async () => {
    const d = await setup();
    await publishBatch(d, d.batchId, "admin", { ok: true });
    const staged = async () => n(d.local, "SELECT COUNT(*) AS n FROM staged_records");
    expect(await staged()).toBe(4);
    const later = () => new Date(Date.now() + 60_000);
    expect((await retention({ ...d, now: later }, "admin")).stagedCopiesRemoved).toBe(0); // no reconciliation yet
    await reconcile({ ...d, now: later }, "admin");
    expect((await retention({ ...d, now: later }, "admin")).stagedCopiesRemoved).toBe(4);
    // Field history still points at the source file and row.
    expect(await n(d.local, "SELECT COUNT(*) AS n FROM location_provenance WHERE file_id IS NOT NULL AND row_number > 0")).toBe(4);
  });
});

describe("closed review pairs", () => {
  it("move to private R2 after the retention period; branch and duplicate decisions stay", async () => {
    const d = await setup();
    const old = new Date(Date.now() - 40 * 86400_000).toISOString();
    for (const [id, status, decision] of [["mc_a", "rejected", "not_related"], ["mc_b", "accepted", "duplicate"], ["mc_c", "rejected", "not_related"]] as const)
      await d.identity
        .prepare("INSERT INTO match_candidates (id, kind, entity_type, a_ref, b_ref, signals, confidence, status, decision, decided_by, decided_at, reason, created_at) VALUES (?, 'possible_duplicate', 'location', ?, ?, '[]', 0.5, ?, ?, 'r@example.com', ?, 'x', ?)")
        .bind(id, `local:a${id}`, `local:b${id}`, status, decision, id === "mc_c" ? new Date().toISOString() : old, old)
        .run();
    const files = new Map<string, string>();
    const r = await retention({ ...d, archive: { put: async (k: string, v: string) => void files.set(k, v) } }, "admin");
    expect(r.closedPairsArchived).toBe(1); // mc_c was decided today
    expect((await d.identity.prepare("SELECT id FROM match_candidates WHERE id IN ('mc_a', 'mc_b', 'mc_c') ORDER BY id").all<{ id: string }>()).results.map((x) => x.id)).toEqual(["mc_b", "mc_c"]);
    expect([...files.values()].join("")).toContain('"id":"mc_a"');
  });
});

describe("publication", () => {
  it("synthetic data: never in production (or an unknown environment); a staging preview only", async () => {
    const d = await setup();
    for (const appEnv of ["production", undefined, "Staging", ""]) {
      const r = await publicationReadiness({ ...d, appEnv }, d.batchId);
      expect(r).toMatchObject({ ok: false, preview: true });
      expect(Object.fromEntries(r.checks.map((c) => [c.key, c.ok]))).toMatchObject({ normalized: true, identity: true, preview: false });
      expect(await publishBatch(d, d.batchId, "admin", r)).toEqual({ ok: false, error: "Publishing is blocked: see the readiness checks." });
    }
    expect(await n(d.local, "SELECT COUNT(*) AS n FROM locations WHERE publish_status = 'published'")).toBe(0);
    const staging = await publicationReadiness({ ...d, appEnv: "staging" }, d.batchId);
    expect(staging).toMatchObject({ ok: true, preview: true });
    expect(await publishBatch(d, d.batchId, "admin", staging)).toMatchObject({ ok: true });
    expect(await n(d.local, "SELECT preview AS n FROM normalize_batches WHERE batch_id = '" + d.batchId + "'")).toBe(1);
  });


  it("mechanics (forced ready): search rows without contact values; duplicates and suppressed records excluded; repeatable", async () => {
    const d = await setup();
    const dup = (await listCandidates(d.identity, d.local)).find((c) => c.kind === "possible_duplicate")!;
    await decideCandidate(d, dup.id, "duplicate", "Same listing twice", { email: "r@example.com" });
    const quiet = await loc(d.local, "Quiet Studio");
    await applySuppression(d.privacy, { target: { kind: "source_record", ref: `${quiet.origin_source_id}:${quiet.origin_record_key}` }, effect: "suppress", basis: "objection", reason: "Synthetic objection" }, "admin");
    const r = await publishBatch(d, d.batchId, "admin", { ok: true });
    expect(r).toEqual({ ok: true, published: 2, excluded: 2 });
    const rows = (await d.local.prepare("SELECT * FROM search_local ORDER BY name").all()).results;
    // A (the kept record) is published, B (its duplicate) and the suppressed record are not.
    expect(rows.map((x) => (x as { name: string }).name).sort()).toEqual([dup.a!.name, "Yoga House"].sort());
    expect(rows.find((x) => (x as { name: string }).name === "Yoga House")).toMatchObject({ flags: FLAG_BITS.phone | FLAG_BITS.email | FLAG_BITS.email_company, visible: 1 });
    expect(JSON.stringify(rows)).not.toMatch(/@|\+971|555 01/) /* contact values never appear (hex ids may contain "555") */;
    // Keywords come from the name and the category names; no contact values.
    const terms = (await d.local.prepare("SELECT term FROM search_local_words t JOIN search_local s ON s.doc = t.doc WHERE s.name = 'Yoga House'").all<{ term: string }>()).results.map((t) => t.term);
    expect(terms).toEqual(expect.arrayContaining(["yoga", "house"]));
    expect(terms.join(" ")).not.toMatch(/@|\+971|555 01/) /* contact values never appear (hex ids may contain "555") */;
    expect(await publishBatch(d, d.batchId, "admin", { ok: true })).toEqual({ ok: true, published: 2, excluded: 2 });
    expect(await n(d.local, "SELECT COUNT(*) AS n FROM search_local")).toBe(2);
  });
});
