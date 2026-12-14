// Local-only run of the normalisation engine over a real source file (never in CI: needs UAEGTM_REAL_FILE).
// Writes aggregate counts only (no names, contact values or identifiers) to UAEGTM_REAL_OUT. In memory only:
// nothing is persisted, and the full Normalise step (identity database) is never run on real data (C-49).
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
    const { core, intake } = await importCsvForTest(readFileSync(FILE!, "utf8"), { name: "UAE Fitness Centers & Gyms Database", dataKind: "real" });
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

