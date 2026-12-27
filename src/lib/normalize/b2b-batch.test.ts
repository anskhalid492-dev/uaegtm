// Synthetic B2B data (src/lib/synthetic/b2b.ts, shaped like the founder's export profile) through the
// real import pipeline and the B2B Normalise step. Synthetic values only (C-49).
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { generateB2B } from "@/lib/synthetic/b2b";
import { normalizeB2BChunk, startB2BNormalize, type B2BCounts } from "./b2b-batch";
import { memoryHistory } from "./history.testutil";

const rows = <T,>(db: Db, sql: string) => db.prepare(sql).all<T>().then((r) => r.results);
const one = async (db: Db, sql: string) => (await db.prepare(sql).first<{ n: number }>())!.n;

async function run(csv: string, opts: { core?: ReturnType<typeof createTestDb>; b2b?: Db; identity?: Db; name?: string; at?: string; sourceId?: string } = {}) {
  const imp = await importCsvForTest(csv, { name: opts.name ?? `Synthetic B2B ${crypto.randomUUID().slice(0, 8)}`, product: "b2b", core: opts.core, intake: opts.b2b, sourceId: opts.sourceId });
  if (opts.at) await imp.core.prepare("UPDATE import_jobs SET created_at = ? WHERE id = ?").bind(opts.at, imp.jobId).run();
  const identity = opts.identity ?? createTestDb("identity");
  const deps = { core: imp.core, b2b: imp.intake, identity, contactKeys: await testContactKeys(), privacy: imp.privacy, history: memoryHistory(), actor: "test" };
  const s = await startB2BNormalize(deps, imp.jobId, "test");
  if (!s.ok) throw new Error(s.error);
  for (let i = 0; i < 1000; i++) if ((await normalizeB2BChunk(deps, s.batchId, 100)).done) break;
  const b = (await imp.intake.prepare("SELECT status, counts FROM normalize_batches WHERE batch_id = ?").bind(s.batchId).first<{ status: string; counts: string }>())!;
  return { ...imp, identity, deps, status: b.status, counts: JSON.parse(b.counts) as B2BCounts };
}

describe("B2B Normalise", () => {
  it("only uses reserved domains and synthetic profiles", () => {
    const { csv } = generateB2B({ people: 300, seed: 7 });
    const emails = csv.match(/[\w.+-]+@[\w.-]+/g) ?? [];
    expect(emails.length).toBeGreaterThan(250);
    expect(emails.every((e) => /\.example$/.test(e))).toBe(true);
    for (const m of csv.matchAll(/linkedin\.com\/(in|company)\/([\w-]+)/g)) expect(m[2]).toMatch(/^uaegtm-synthetic-/);
  });

  it("creates contacts and companies, keeps kinds of contact information apart, and never merges on names", async () => {
    const { csv, manifest } = generateB2B({ people: 300, seed: 7 });
    const r = await run(csv);
    expect(r.status).toBe("normalized");
    expect(r.counts.records).toBe(manifest.people);
    expect(r.counts.contactsCreated).toBe(manifest.people);
    expect(await one(r.intake, "SELECT COUNT(*) AS n FROM contacts")).toBe(manifest.people);
    // Every company once (group companies sharing a domain stay separate companies).
    expect(await one(r.intake, "SELECT COUNT(*) AS n FROM companies")).toBe(manifest.companies);
    expect(await one(r.intake, "SELECT COUNT(*) AS n FROM contacts WHERE company_id IS NULL")).toBe(0);
    // Generic mailboxes belong to the company, never to the person listed with them.
    const roles = Object.fromEntries((await rows<{ k: string; n: number }>(r.identity, "SELECT owner_type || ':' || role AS k, COUNT(*) AS n FROM contact_links GROUP BY 1")).map((x) => [x.k, x.n]));
    expect(roles["company:generic_email"]).toBe(manifest.genericEmails);
    expect(roles["contact:work_email"]).toBe(manifest.people - manifest.genericEmails);
    expect(roles["contact:direct_phone"]).toBeUndefined(); // no personal phone column in this source
    expect(roles["company:switchboard"]).toBeGreaterThan(0);
    // Shared domains are review groups.
    const g = await rows<{ signal: string; members: number }>(r.identity, "SELECT signal, members FROM match_groups WHERE entity_type = 'company'");
    expect(g.filter((x) => x.signal === "shared_domain").length).toBe(manifest.sharedDomainCompanies / 2);
    // Derived values say how they were derived; the source's email status stays a source claim.
    expect(await one(r.intake, "SELECT COUNT(*) AS n FROM contacts WHERE seniority IS NOT NULL AND seniority_method <> 'rule'")).toBe(0);
    expect(await one(r.intake, "SELECT COUNT(*) AS n FROM contacts WHERE email_status_source = 'verified'")).toBe(manifest.people);
    const verified = await one(r.identity, "SELECT COUNT(*) AS n FROM contact_points WHERE verification_status <> 'unverified'");
    expect(verified).toBe(0);
    // Keywords and technologies: a shared dictionary plus ids on the company.
    expect(await one(r.intake, "SELECT COUNT(*) AS n FROM tags WHERE kind = 'technology'")).toBeGreaterThan(20);
    const c = await r.intake.prepare("SELECT tag_ids FROM companies WHERE tag_ids IS NOT NULL LIMIT 1").first<{ tag_ids: string }>();
    const ids = JSON.parse(c!.tag_ids) as number[];
    expect(await one(r.intake, `SELECT COUNT(*) AS n FROM tags WHERE id IN (${ids.join(",")})`)).toBe(ids.length);
    // Provenance: one row per entity and source record.
    expect(await one(r.intake, "SELECT COUNT(*) AS n FROM b2b_provenance WHERE entity_type = 'contact'")).toBe(manifest.people);
  }, 120_000);

  it("a later re-export: unchanged rows write nothing, role changes keep history, recycled emails never merge", async () => {
    const first = generateB2B({ people: 300, seed: 11 });
    const r1 = await run(first.csv, { at: "2026-10-01T00:00:00.000Z" });
    const same = { core: r1.core, b2b: r1.intake, identity: r1.identity, sourceId: r1.sourceId };
    // The same file again: the import already recognises every row as unchanged; nothing is normalised.
    const r2 = await run(first.csv, { ...same, at: "2026-11-01T00:00:00.000Z" });
    expect(r2.counts.records).toBe(0);

    const later = generateB2B({ people: 300, seed: 11, update: { titleChange: 0.05, jobChange: 0.03, recycledEmails: 3 } });
    const m = later.manifest;
    const r3 = await run(later.csv, { ...same, at: "2026-12-01T00:00:00.000Z" });
    expect(r3.counts.roleChanges).toBe(m.titleChanges + m.jobChanges);
    expect(await one(r1.intake, "SELECT COUNT(*) AS n FROM employment_history")).toBe(m.titleChanges + m.jobChanges);
    // History dates are when our files showed the earlier role, never hire or leave dates.
    const h = await rows<{ seen_from: string; seen_until: string }>(r1.intake, "SELECT DISTINCT seen_from, seen_until FROM employment_history");
    expect(h).toEqual([{ seen_from: "2026-10-01T00:00:00.000Z", seen_until: "2026-10-01T00:00:00.000Z" }]);
    expect(await one(r1.intake, "SELECT COUNT(*) AS n FROM contacts WHERE role_seen_from = '2026-12-01T00:00:00.000Z'")).toBe(m.titleChanges + m.jobChanges + m.recycledEmails); // + the new people
    // Recycled addresses: a new person, the earlier holding closed, a review group; no merge.
    expect(r3.counts.contactsCreated).toBe(m.recycledEmails);
    expect(r3.counts.recycledEmails).toBe(m.recycledEmails);
    expect(await one(r1.intake, "SELECT COUNT(*) AS n FROM contacts")).toBe(m.people);
    expect(await one(r1.identity, "SELECT COUNT(*) AS n FROM match_groups WHERE entity_type = 'contact' AND signal = 'shared_email'")).toBe(m.recycledEmails);
    // Job changes and recycled addresses close the earlier work address.
    expect(await one(r1.identity, "SELECT COUNT(*) AS n FROM contact_links WHERE role = 'work_email' AND valid_to = '2026-12-01T00:00:00.000Z'")).toBe(m.recycledEmails + m.jobChanges);
    const multi = await rows(r1.identity, "SELECT owner_ref FROM contact_links WHERE owner_type = 'contact' AND role = 'work_email' AND valid_to IS NULL GROUP BY owner_ref HAVING COUNT(*) > 1");
    expect(multi).toEqual([]);
    // An older file imported afterwards never replaces newer values.
    const before = await rows(r1.intake, "SELECT id, title, company_id FROM contacts ORDER BY id");
    const r4 = await run(first.csv, { ...same, at: "2026-09-01T00:00:00.000Z" });
    expect(r4.counts.records).toBeGreaterThan(0);
    expect(r4.counts.contactsUpdated).toBe(0);
    expect(r4.counts.olderObservations).toBe(r4.counts.records);
    expect(await rows(r1.intake, "SELECT id, title, company_id FROM contacts ORDER BY id")).toEqual(before);
    expect(await one(r1.intake, "SELECT COUNT(*) AS n FROM contacts WHERE first_seen_at = '2026-09-01T00:00:00.000Z'")).toBe(r4.counts.records);
  }, 180_000);

  it("another source with the same people joins them by LinkedIn profile, never by name", async () => {
    const { csv, manifest } = generateB2B({ people: 120, seed: 5 });
    const r1 = await run(csv);
    const r2 = await run(csv, { core: r1.core, b2b: r1.intake, identity: r1.identity });
    expect(r2.counts.contactsLinked).toBe(manifest.people);
    expect(await one(r1.intake, "SELECT COUNT(*) AS n FROM contacts")).toBe(manifest.people);
    expect(await one(r1.intake, "SELECT COUNT(*) AS n FROM b2b_provenance WHERE entity_type = 'contact' AND link_method = 'linkedin'")).toBe(manifest.people);
    // Same names on different profiles stay different people.
    const renamed = csv.replace(/uaegtm-synthetic-(\w+)/g, "uaegtm-synthetic-other-$1").replace(/@co/g, "@other-co");
    const r3 = await run(renamed, { core: r1.core, b2b: r1.intake, identity: r1.identity });
    expect(r3.counts.contactsCreated).toBe(manifest.people);
  }, 180_000);

  it("accepts real data now that the founder approved processing (C-148)", async () => {
    const { csv } = generateB2B({ people: 5, seed: 1 });
    const imp = await importCsvForTest(csv, { product: "b2b", dataKind: "real" });
    const s = await startB2BNormalize({ core: imp.core, b2b: imp.intake }, imp.jobId, "test");
    expect(s.ok).toBe(true);
  }, 60_000);
});
