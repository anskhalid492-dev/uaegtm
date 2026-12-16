// People and Companies search over a synthetic B2B batch published as a staging preview.
import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { normalizeB2BChunk, startB2BNormalize } from "@/lib/normalize/b2b-batch";
import { b2bPublicationReadiness, publishB2BBatch } from "@/lib/normalize/b2b-publish";
import { memoryHistory } from "@/lib/normalize/history.testutil";
import { applySuppression, checkSubjects } from "@/lib/privacy/suppression";
import { generateB2B } from "@/lib/synthetic/b2b";
import { companyProfile, personProfile } from "@/lib/b2b/profiles";
import { D1CompanySearch, D1PeopleSearch } from "./d1-b2b";
import type { PrivacyGuard } from "./d1-local";

const one = async (db: Db, sql: string) => (await db.prepare(sql).first<{ n: number }>())!.n;
let ctx: Awaited<ReturnType<typeof setup>>;

async function setup() {
  const { csv, manifest } = generateB2B({ people: 300, seed: 3 });
  const imp = await importCsvForTest(csv, { name: "Synthetic B2B search", product: "b2b" });
  const identity = createTestDb("identity");
  const deps = { core: imp.core, b2b: imp.intake, identity, contactKeys: await testContactKeys(), privacy: imp.privacy, history: memoryHistory(), actor: "test" };
  const s = await startB2BNormalize(deps, imp.jobId, "test");
  if (!s.ok) throw new Error(s.error);
  for (let i = 0; i < 100; i++) if ((await normalizeB2BChunk(deps, s.batchId)).done) break;
  const guard: PrivacyGuard = async (rows) => {
    const b = await checkSubjects(imp.privacy, new Map(rows.map((r) => [r.id, { sourceRecords: [r.sourceRecord], contactIds: r.contactId ? [r.contactId] : [] }])));
    return new Set([...b].filter(([, v]) => v === "all").map(([k]) => k));
  };
  return { ...imp, identity, batchId: s.batchId, manifest, guard, people: new D1PeopleSearch(imp.intake, guard), companies: new D1CompanySearch(imp.intake) };
}

beforeAll(async () => {
  ctx = await setup();
}, 120_000);

describe("B2B publish", () => {
  it("staging preview only: never in production, never with an unknown environment", async () => {
    const d = { core: ctx.core, b2b: ctx.intake, identity: ctx.identity };
    expect((await b2bPublicationReadiness({ ...d, appEnv: "production" }, ctx.batchId)).ok).toBe(false);
    expect((await b2bPublicationReadiness({ ...d, appEnv: undefined }, ctx.batchId)).ok).toBe(false);
    expect((await b2bPublicationReadiness({ ...d, appEnv: "prod" }, ctx.batchId)).ok).toBe(false);
    const r = await b2bPublicationReadiness({ ...d, appEnv: "staging" }, ctx.batchId);
    expect(r).toMatchObject({ ok: true, preview: true });
    const p = await publishB2BBatch({ ...d, privacy: ctx.privacy }, ctx.batchId, "test", r);
    expect(p).toMatchObject({ ok: true, people: ctx.manifest.people, companies: ctx.manifest.companies, excluded: 0 });
    expect(await one(ctx.intake, "SELECT preview AS n FROM normalize_batches")).toBe(1);
    // Repeating it writes nothing new.
    expect(await publishB2BBatch({ ...d, privacy: ctx.privacy }, ctx.batchId, "test", r)).toMatchObject({ ok: true });
    expect(await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_people")).toBe(ctx.manifest.people);
    expect(await one(ctx.intake, "SELECT SUM(people) AS n FROM search_companies")).toBe(ctx.manifest.people);
    // No contact values in the index.
    const rows = JSON.stringify((await ctx.intake.prepare("SELECT * FROM search_people").all()).results);
    expect(rows).not.toMatch(/@|\+971|555 01/);
  });
});

describe("People search", () => {
  it("pages through everything once, in name order", async () => {
    const seen: string[] = [];
    let cursor: string | undefined;
    for (let i = 0; i < 20; i++) {
      const r = await ctx.people.search({ limit: 40, cursor });
      seen.push(...r.items.map((x) => x.id));
      if (!r.nextCursor) break;
      cursor = r.nextCursor;
    }
    expect(seen.length).toBe(ctx.manifest.people);
    expect(new Set(seen).size).toBe(seen.length);
  });

  it("filters by keywords in the title, seniority and company; counts are exact here", async () => {
    const r = await ctx.people.search({ text: "procure", limit: 100 });
    expect(r.items.length).toBeGreaterThan(0);
    expect(r.items.every((x) => /procure/i.test(x.title ?? ""))).toBe(true);
    const heads = await ctx.people.search({ seniority: { in: ["head"] }, limit: 100 });
    expect(heads.items.every((x) => x.seniority === "head")).toBe(true);
    const c = await ctx.people.counts({ seniority: { in: ["head"] } }, ["seniority", "function"]);
    expect(c.total).toEqual({ value: await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_people WHERE seniority = 'head'"), kind: "exact" });
    // The seniority facet ignores its own filter, so other levels stay choosable.
    expect(c.facets.seniority!.values.length).toBeGreaterThan(3);
    const co = heads.items[0].companyId!;
    const colleagues = await ctx.people.search({ companyId: co });
    expect(colleagues.items.every((x) => x.companyId === co)).toBe(true);
    const mail = await ctx.people.search({ flags: { none: ["email"] }, limit: 100 });
    expect(mail.items.length).toBe(ctx.manifest.genericEmails); // generic mailboxes belong to the company
  });

  it("a small scan window gives partial pages that continue where they stopped", async () => {
    const small = new D1PeopleSearch(ctx.intake, ctx.guard, { limits: { resultsWindow: 30 } });
    const want = await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_people WHERE function = 'finance'");
    const got: string[] = [];
    let cursor: string | undefined;
    let partials = 0;
    for (let i = 0; i < 100; i++) {
      const r = await small.search({ function: { in: ["finance", "sales"] }, seniority: { out: ["intern"] }, limit: 100, cursor });
      got.push(...r.items.filter((x) => x.function === "finance").map((x) => x.id));
      if (r.partial) partials++;
      if (!r.nextCursor) break;
      cursor = r.nextCursor;
    }
    expect(partials).toBeGreaterThan(0);
    expect(got.length).toBe(want);
  });

  it("withholds a person suppressed after publishing", async () => {
    const first = (await ctx.people.search({ limit: 1 })).items[0];
    await applySuppression(ctx.privacy, { target: { kind: "contact_id", ref: `b2b:contact:${first.id}` }, effect: "suppress", basis: "removal_request", reason: "Synthetic removal" }, "admin");
    const r = await ctx.people.search({ limit: 1 });
    expect(r.items.map((x) => x.id)).not.toContain(first.id);
    expect(r.withheld).toBe(1);
  });

  it("rejects unsafe input", async () => {
    await expect(ctx.people.search({ seniority: { in: ["a|b"] } })).rejects.toThrow();
    await expect(ctx.people.search({ cursor: "nope" })).rejects.toThrow();
    await expect(ctx.people.search({ text: "a b c d e f" })).rejects.toThrow();
  });
});

describe("Company search", () => {
  it("filters by domain, employee range and industry; facets count", async () => {
    const all = await ctx.companies.counts({}, ["industry", "size_band"]);
    expect(all.total).toEqual({ value: ctx.manifest.companies, kind: "exact" });
    expect(all.facets.size_band!.values.reduce((n, v) => n + v.count, 0)).toBe(ctx.manifest.companies);
    const big = await ctx.companies.search({ employees: { min: 10_001 }, limit: 100 });
    expect(big.items.every((x) => (x.employees ?? 0) >= 10_001)).toBe(true);
    const shared = await ctx.intake.prepare("SELECT domain FROM search_companies GROUP BY domain HAVING COUNT(*) = 2 LIMIT 1").first<{ domain: string }>();
    expect((await ctx.companies.search({ domain: `www.${shared!.domain}` })).items).toHaveLength(2); // group companies stay separate
    const ind = all.facets.industry!.values[0].value!;
    const r = await ctx.companies.search({ industries: { in: [ind] }, limit: 100 });
    expect(r.items.every((x) => x.industry === ind)).toBe(true);
    expect(r.items.length).toBe(all.facets.industry!.values[0].count);
  });
});

describe("Profiles", () => {
  it("person: what is on file (never values), derived values labelled, colleagues without the person", async () => {
    const shared = await ctx.intake.prepare("SELECT company_id FROM search_people GROUP BY company_id HAVING COUNT(*) >= 2 LIMIT 1").first<{ company_id: string }>();
    const id = (await ctx.intake.prepare("SELECT contact_id FROM search_people WHERE company_id = ? AND visible = 1 ORDER BY sort_key DESC LIMIT 1").bind(shared!.company_id).first<{ contact_id: string }>())!.contact_id;
    const p = (await personProfile({ b2b: ctx.intake, identity: ctx.identity, guard: ctx.guard }, id))!;
    expect(p.company?.id).toBe(shared!.company_id);
    expect(p.onFile.linkedin).toBe(true);
    expect(p.emailStatusSource).toBe("verified");
    expect(p.colleagues.map((c) => c.id)).not.toContain(id);
    expect(p.colleagues.length).toBeGreaterThan(0);
    if (p.seniority.value) expect(p.seniority.method).toBe("rule");
    expect(JSON.stringify(p)).not.toMatch(/@|\+971|555 01|linkedin\.com/);
  });
  it("company: keywords and technologies, people, contact kinds", async () => {
    const id = (await ctx.intake.prepare("SELECT company_id FROM search_companies WHERE people > 0 ORDER BY people DESC LIMIT 1").first<{ company_id: string }>())!.company_id;
    const c = (await companyProfile({ b2b: ctx.intake, identity: ctx.identity, guard: ctx.guard }, id))!;
    expect(c.technologies.length + c.keywords.length).toBeGreaterThan(0);
    expect(c.people.length).toBeGreaterThan(0);
    expect(JSON.stringify(c)).not.toMatch(/@|\+971|555 01/);
  });
  it("unknown, malformed and suppressed profiles are not shown", async () => {
    const deps = { b2b: ctx.intake, identity: ctx.identity, guard: ctx.guard };
    expect(await personProfile(deps, "ct_nope")).toBeNull();
    expect(await personProfile(deps, `ct_${"0".repeat(24)}`)).toBeNull();
    expect(await companyProfile(deps, "co_x' OR 1=1 --")).toBeNull();
    const suppressed = (await ctx.intake.prepare("SELECT contact_id FROM search_people ORDER BY sort_key LIMIT 1").first<{ contact_id: string }>())!.contact_id; // suppressed in an earlier test
    expect(await personProfile(deps, suppressed)).toBeNull();
  });
});
