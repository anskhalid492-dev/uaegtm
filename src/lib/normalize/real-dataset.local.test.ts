// Local-only run of the normalisation engine over a real source file (never in CI: needs UAEGTM_REAL_FILE).
// Writes aggregate counts only (no names, contact values or identifiers) to UAEGTM_REAL_OUT.
import { readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { buildGeoIndex } from "@/lib/reference/geography";
import { buildCategoryIndex } from "@/lib/reference/taxonomy";
import { normalizeLocal } from "./local";

const FILE = process.env.UAEGTM_REAL_FILE;
const inc = (m: Record<string, number>, k: string, n = 1) => (m[k] = (m[k] ?? 0) + n);

describe.skipIf(!FILE)("real dataset normalisation (local, aggregates only)", () => {
  it("normalises every staged record", async () => {
    const { core, intake } = await importCsvForTest(readFileSync(FILE!, "utf8"), { name: "UAE Fitness Centers & Gyms Database" });
    const ctx = { geo: await buildGeoIndex(core), categories: await buildCategoryIndex(core) };
    const { results } = await intake.prepare("SELECT fields, extra FROM staged_records").all<{ fields: string; extra: string | null }>();
    const out = { records: 0, problems: {} as Record<string, number>, contacts: {} as Record<string, number>, lineTypes: {} as Record<string, number>, socials: {} as Record<string, number>, hours: { withHours: 0, open24h: 0, days: 0 }, categories: { withPrimary: 0, secondary: 0, unmappedTermRecords: 0 }, website: 0, domain: 0, coords: 0, status: {} as Record<string, number>, place: {} as Record<string, number>, externalIds: {} as Record<string, number> };
    for (const r of results) {
      const d = normalizeLocal(JSON.parse(r.fields), r.extra ? JSON.parse(r.extra) : null, ctx);
      out.records++;
      for (const p of d.problems) inc(out.problems, `${p.field}: ${p.code}`);
      for (const c of d.contacts) {
        inc(out.contacts, c.kind);
        if (c.kind !== "email") inc(out.lineTypes, `${c.kind} ${c.lineType}`);
      }
      for (const s of d.socials) inc(out.socials, s.network);
      if (d.hours.length) out.hours.withHours++;
      if (d.hours.some((h) => h.is24h)) out.hours.open24h++;
      out.hours.days += new Set(d.hours.map((h) => h.weekday)).size;
      if (d.categories.some((c) => c.isPrimary)) out.categories.withPrimary++;
      out.categories.secondary += d.categories.filter((c) => !c.isPrimary).length;
      if (d.unmappedTerms.length) out.categories.unmappedTermRecords++;
      if (d.website) out.website++;
      if (d.domain) out.domain++;
      if (d.lat !== null) out.coords++;
      inc(out.status, d.businessStatus);
      inc(out.place, d.placeStatus);
      for (const e of d.externalIds) inc(out.externalIds, e.system);
    }
    if (process.env.UAEGTM_REAL_OUT) writeFileSync(process.env.UAEGTM_REAL_OUT, JSON.stringify(out, null, 1));
    expect(out.records).toBeGreaterThan(0);
  });
});

describe.skipIf(!FILE)("real dataset: full normalise step on throwaway databases (aggregates only)", () => {
  it("normalises, links and proposes candidates", async () => {
    const { createTestDb } = await import("@/lib/db/sqlite-d1.testutil");
    const { testContactKeys } = await import("@/lib/identity/crypto");
    const { startNormalize, normalizeChunk } = await import("./batch");
    const imp = await importCsvForTest(readFileSync(FILE!, "utf8"), { name: "UAE Fitness Centers & Gyms Database" });
    const identity = createTestDb("identity");
    const deps = { core: imp.core, local: imp.intake, identity, contactKeys: await testContactKeys(), privacy: imp.privacy, actor: "local-run" };
    const s = await startNormalize(deps, imp.jobId, "local-run");
    if (!s.ok) throw new Error(s.error);
    for (let i = 0; i < 100; i++) if ((await normalizeChunk(deps, s.batchId)).done) break;
    const b = await imp.intake.prepare("SELECT status, counts FROM normalize_batches").first<{ status: string; counts: string }>();
    const q = async (db: import("@/lib/db/types").Db, sql: string) => (await db.prepare(sql).all()).results;
    const out = {
      status: b!.status,
      counts: JSON.parse(b!.counts),
      identity: { organizations: await q(identity, "SELECT COUNT(*) n FROM organizations"), contactPoints: await q(identity, "SELECT kind, COUNT(*) n FROM contact_points GROUP BY kind"), sharedContactPoints: await q(identity, "SELECT COUNT(*) n FROM (SELECT contact_point_id FROM contact_links GROUP BY contact_point_id HAVING COUNT(*) > 1)") },
      candidates: await q(identity, "SELECT kind, signals, confidence FROM match_candidates ORDER BY confidence DESC"),
      local: { locations: await q(imp.intake, "SELECT publish_status, COUNT(*) n FROM locations GROUP BY publish_status"), provenanceByClass: await q(imp.intake, "SELECT licence_class, privacy_class, COUNT(*) n FROM field_provenance GROUP BY 1, 2") },
    };
    if (process.env.UAEGTM_REAL_OUT) writeFileSync(process.env.UAEGTM_REAL_OUT.replace(/\.json$/, "-batch.json"), JSON.stringify(out, null, 1));
    expect(out.status).toBe("normalized");
  });
});
