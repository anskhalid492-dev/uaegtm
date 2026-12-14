// Duplicate/branch decisions and admin corrections (Phase 3.1), synthetic data only.
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { decideCandidate, listCandidates, undoDecision } from "@/lib/identity/review";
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

  it("branch: a dated relationship, closed on undo; not related just closes the pair", async () => {
    const { d } = await setup();
    const [first, second] = await listCandidates(d.identity, d.local);
    const branch = first.kind === "possible_branch" ? first : second;
    expect(await decideCandidate(d, branch.id, "branch", "Same chain, two areas", admin)).toEqual({ ok: true });
    const rel = await one<{ kind: string; valid_to: string | null; child_ref: string }>(d.identity, "SELECT kind, valid_to, child_ref FROM org_relationships");
    expect(rel).toMatchObject({ kind: "branch_of", valid_to: null, child_ref: branch.b!.ref });
    await undoDecision(d, branch.id, "Not a chain", admin);
    expect((await one<{ valid_to: string | null }>(d.identity, "SELECT valid_to FROM org_relationships")).valid_to).not.toBeNull();
    expect(await decideCandidate(d, branch.id, "not_related", "Different owners", admin)).toEqual({ ok: true });
    expect((await one<{ status: string }>(d.identity, "SELECT status FROM match_candidates WHERE id = ?", branch.id)).status).toBe("rejected");
  });
});

describe("admin corrections", () => {
  it("win over the source, survive re-normalisation, and are recorded", async () => {
    const { d, rerun } = await setup();
    const { rows } = await listLocations(d.local, { q: "marina" });
    const id = rows[0].id;
    const v = (await getLocation(d.local, d.identity, id))!.location.version;
    expect(await correctField(d, id, "name", "Gym One – Dubai Marina", "Official name", v - 1, admin)).toMatchObject({ ok: false, status: 409 });
    expect(await correctField(d, id, "business_status", "maybe", "x x x", v, admin)).toMatchObject({ ok: false, status: 400 });
    expect(await correctField(d, id, "name", "Gym One – Dubai Marina", "Official name", v, admin)).toEqual({ ok: true });
    await rerun();
    const loc = (await getLocation(d.local, d.identity, id))!;
    expect(loc.location.name).toBe("Gym One – Dubai Marina");
    const name = loc.provenance.filter((p) => p.field === "name");
    expect(name.map((p) => [p.source_id === "admin", p.selected])).toEqual([[true, 1], [false, 0]]);
    expect(loc.corrections).toMatchObject([{ field: "name", reason: "Official name", corrected_by: admin.email }]);
    expect(loc.contacts.every((c) => !("value" in c))).toBe(true);
  });
});
