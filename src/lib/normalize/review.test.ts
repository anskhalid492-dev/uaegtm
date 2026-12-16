// Duplicate/branch decisions and admin corrections (Phase 3.1), synthetic data only.
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { decideCandidate, decideGroup, listCandidates, listGroups, markGroupDuplicate, undoDecision, undoGroup } from "@/lib/identity/review";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { normalizeChunk, startNormalize } from "./batch";
import { correctField, getLocation, listLocations } from "./records";
import { memoryHistory } from "./history.testutil";

const CSV = [
  "Name,Category,Emirate,Area,Phone,Website,Place ID,Latitude,Longitude",
  "Gym One,Gym,Dubai,Al Barsha,+97145550111,https://gym-one.example,SYN-1,25.1000,55.2000",
  "GYM ONE,Gym,Dubai,Al Barsha,+97145550111,,SYN-2,25.1001,55.2001",
  "Gym One Marina,Gym,Dubai,Dubai Marina,+97145550122,https://gym-one.example,SYN-3,25.0800,55.1400",
].join("\n");
const admin = { email: "reviewer@example.com" };

async function setup() {
  const imp = await importCsvForTest(CSV);
  const identity = createTestDb("identity");
  const deps = { core: imp.core, local: imp.intake, identity, contactKeys: await testContactKeys(), privacy: imp.privacy, history: memoryHistory(), actor: "t" };
  const s = await startNormalize(deps, imp.jobId, "t");
  if (!s.ok) throw new Error(s.error);
  const run = async () => {
    for (let i = 0; i < 20; i++) if ((await normalizeChunk(deps, s.batchId)).done) break;
  };
  await run();
  const rerun = async () => {
    await imp.intake.prepare("UPDATE normalize_batches SET status = 'running', next_staged_id = 0 WHERE batch_id = ?").bind(s.batchId).run();
    await run();
  };
  return { ...deps, d: { identity, local: imp.intake, core: imp.core }, rerun };
}
const one = async <T,>(db: Db, sql: string, ...a: unknown[]) => (await db.prepare(sql).bind(...a).first<T>())!;

describe("match review", () => {
  it("duplicate: B is kept but marked, decided once, and undone exactly", async () => {
    const { d } = await setup();
    const dup = (await listCandidates(d.identity, d.local)).find((c) => c.kind === "possible_duplicate")!;
    expect(dup.a && dup.b).toBeTruthy();
    expect(JSON.stringify(dup)).not.toContain("5550111"); // summaries carry kinds and counts, never values
    expect(dup.a!.contacts.phone).toBe(1);
    expect(await decideCandidate(d, dup.id, "duplicate", "x", admin)).toMatchObject({ ok: false, status: 400 });
    expect(await decideCandidate(d, dup.id, "duplicate", "Same listing twice", admin)).toEqual({ ok: true });
    expect((await one<{ duplicate_of: string }>(d.local, "SELECT duplicate_of FROM locations WHERE id = ?", dup.b!.id)).duplicate_of).toBe(dup.a!.id);
    expect(await decideCandidate(d, dup.id, "not_related", "Changed my mind", admin)).toMatchObject({ ok: false, status: 409 });
    expect((await listLocations(d.local, { status: "duplicate" })).rows.map((r) => r.id)).toEqual([dup.b!.id]);
    expect(await undoDecision(d, dup.id, "Wrong pair", admin)).toEqual({ ok: true });
    expect((await one<{ duplicate_of: string | null }>(d.local, "SELECT duplicate_of FROM locations WHERE id = ?", dup.b!.id)).duplicate_of).toBeNull();
    expect((await listCandidates(d.identity, d.local)).some((c) => c.id === dup.id)).toBe(true);
    const audit = await d.core.prepare("SELECT action FROM admin_audit_log WHERE action LIKE 'identity.%' ORDER BY id").all<{ action: string }>();
    expect(audit.results.map((r) => r.action)).toEqual(["identity.match_decided", "identity.match_undone"]);
  });

  it("chain signals are groups, not pairs: branch decision makes dated relationships, undo closes them", async () => {
    const { d } = await setup();
    // Shared domain (Gym One and Gym One Marina) is one group; no branch pairs exist any more.
    expect((await listCandidates(d.identity, d.local)).some((c) => c.kind === "possible_branch")).toBe(false);
    const groups = await listGroups(d.identity, d.local);
    const domain = groups.find((g) => g.signal === "shared_domain")!;
    expect(domain.members).toBe(2);
    expect(JSON.stringify(groups)).not.toMatch(/gym-one\.example|5550111/); // never the shared value
    const head = domain.shown.find((m) => m.name === "Gym One")!.ref;
    const other = domain.shown.find((m) => m.ref !== head)!.ref;
    expect(await decideGroup(d, domain.id, "branch", "x", admin, head)).toMatchObject({ ok: false, status: 400 });
    expect(await decideGroup(d, domain.id, "branch", "Same chain, two areas", admin, "local:not-a-member")).toMatchObject({ ok: false, status: 400 });
    expect(await decideGroup(d, domain.id, "branch", "Same chain, two areas", admin, head)).toEqual({ ok: true });
    expect(await one(d.identity, "SELECT kind, valid_to, child_ref FROM org_relationships")).toMatchObject({ kind: "branch_of", valid_to: null, child_ref: other });
    expect(await decideGroup(d, domain.id, "not_related", "Twice", admin)).toMatchObject({ ok: false, status: 409 });
    expect(await undoGroup(d, domain.id, "Not a chain", admin)).toEqual({ ok: true });
    expect((await one<{ valid_to: string | null }>(d.identity, "SELECT valid_to FROM org_relationships")).valid_to).not.toBeNull();
    expect(await decideGroup(d, domain.id, "not_related", "Different owners", admin)).toEqual({ ok: true });
    expect((await one<{ status: string; decision: string }>(d.identity, "SELECT status, decision FROM match_groups WHERE id = ?", domain.id))).toMatchObject({ status: "decided", decision: "not_related" });
    const audit = await d.core.prepare("SELECT action FROM admin_audit_log WHERE action LIKE 'identity.group%' ORDER BY id").all<{ action: string }>();
    expect(audit.results.map((r) => r.action)).toEqual(["identity.group_decided", "identity.group_undone", "identity.group_decided"]);
  });

  it("a new member reopens a decided group; deciding again covers only what's new", async () => {
    const csv = ["Name,Category,Emirate,Area,Phone,Place ID,Latitude,Longitude", "Gym One,Gym,Dubai,Al Barsha,+97145550301,SYN-11,25.10,55.20", "Gym One,Gym,Dubai,Jumeirah Lake Towers,+97145550302,SYN-12,25.07,55.14", "Gym One,Gym,Dubai,Deira,+97145550303,SYN-13,25.27,55.32"].join("\n");
    const imp = await importCsvForTest(csv);
    const deps = { core: imp.core, local: imp.intake, identity: createTestDb("identity"), contactKeys: await testContactKeys(), privacy: imp.privacy, history: memoryHistory(), actor: "t" };
    const d = { identity: deps.identity, local: imp.intake, core: imp.core };
    const s = await startNormalize(deps, imp.jobId, "t");
    if (!s.ok) throw new Error(s.error);
    await normalizeChunk(deps, s.batchId, 2); // two branches: a group of 2
    let [g] = await listGroups(d.identity, d.local);
    expect(g).toMatchObject({ signal: "same_name", members: 2 });
    expect(await decideGroup(d, g.id, "branch", "Same chain", admin)).toEqual({ ok: true });
    expect(await listGroups(d.identity, d.local)).toHaveLength(0);
    await normalizeChunk(deps, s.batchId, 2); // the third branch joins: the group is open again
    [g] = await listGroups(d.identity, d.local);
    expect(g).toMatchObject({ members: 3, decision: "branch", pendingSinceDecision: 1 });
    expect(await decideGroup(d, g.id, "branch", "Third branch too", admin)).toEqual({ ok: true });
    expect(await one<{ n: number }>(d.identity, "SELECT COUNT(*) AS n FROM org_relationships WHERE valid_to IS NULL")).toEqual({ n: 2 });
    expect(await one<{ n: number }>(d.identity, "SELECT COUNT(*) AS n FROM match_candidates")).toEqual({ n: 0 }); // branches in different places: no pairs
  });

  it("two members of a group can be marked as the same business, either way round", async () => {
    const { d } = await setup();
    const g = (await listGroups(d.identity, d.local)).find((x) => x.signal === "shared_domain")!;
    const [m1, m2] = g.shown;
    const keep = m1.ref > m2.ref ? m1.ref : m2.ref; // the later id is kept: the pair is stored the other way round
    const dup = keep === m1.ref ? m2.ref : m1.ref;
    expect(await markGroupDuplicate(d, g.id, keep, dup, "Same gym listed twice", admin)).toEqual({ ok: true });
    expect((await one<{ duplicate_of: string }>(d.local, "SELECT duplicate_of FROM locations WHERE id = ?", dup.slice(6))).duplicate_of).toBe(keep.slice(6));
    expect(await markGroupDuplicate(d, g.id, keep, "local:nope", "x x x", admin)).toMatchObject({ ok: false, status: 400 });
    const c = (await listCandidates(d.identity, d.local, { status: "decided" }))[0];
    expect(await undoDecision(d, c.id, "Wrong", admin)).toEqual({ ok: true });
    expect((await one<{ duplicate_of: string | null }>(d.local, "SELECT duplicate_of FROM locations WHERE id = ?", dup.slice(6))).duplicate_of).toBeNull();
  });
});

describe("admin corrections", () => {
  it("win over the source, survive re-normalisation, and are recorded", async () => {
    const { d, rerun, history } = await setup();
    const { rows } = await listLocations(d.local, { q: "marina" });
    const id = rows[0].id;
    const v = (await getLocation(d.local, d.identity, id))!.location.version;
    expect(await correctField(d, id, "name", "Gym One – Dubai Marina", "Official name", v - 1, admin)).toMatchObject({ ok: false, status: 409 });
    expect(await correctField(d, id, "business_status", "maybe", "x x x", v, admin)).toMatchObject({ ok: false, status: 400 });
    expect(await correctField(d, id, "name", "Gym One – Dubai Marina", "Official name", v, admin)).toEqual({ ok: true });
    await rerun();
    // Without private storage the view says the detail couldn't be read (never shows a silent blank).
    expect((await getLocation(d.local, d.identity, id))!.detailUnavailable).toBeGreaterThan(0);
    const loc = (await getLocation(d.local, d.identity, id, history))!; // per-field detail from the R2 stand-in
    expect(loc.detailUnavailable).toBe(0);
    expect(loc.location.name).toBe("Gym One – Dubai Marina");
    const name = loc.provenance.filter((p) => p.field === "name");
    expect(name.map((p) => [p.source_id === "admin", p.selected])).toEqual([[true, 1], [false, 0]]);
    expect(loc.corrections).toMatchObject([{ field: "name", reason: "Official name", corrected_by: admin.email }]);
    expect(loc.contacts.every((c) => !("value" in c))).toBe(true);
  });
});
