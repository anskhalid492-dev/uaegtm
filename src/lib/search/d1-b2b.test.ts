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
    await expect(ctx.people.search({ text: "aa bb cc dd ee ff" })).rejects.toThrow();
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

// ---------- C-71: sorting, paging, titles, headcount, business email, extra fields ----------
async function pageAll<T extends { id: string }>(run: (cursor?: string) => Promise<{ items: T[]; nextCursor: string | null }>, max = 100): Promise<T[]> {
  const out: T[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < max; i++) {
    const r = await run(cursor);
    out.push(...r.items);
    if (!r.nextCursor) break;
    cursor = r.nextCursor;
  }
  return out;
}

describe("C-71 search capabilities", () => {
  it("name Z–A pages through everything once, exactly reversing A–Z", async () => {
    const asc = await pageAll((cursor) => ctx.people.search({ limit: 37, cursor }));
    const desc = await pageAll((cursor) => ctx.people.search({ limit: 37, cursor, sort: "name_desc" }));
    expect(asc.length).toBeGreaterThan(ctx.manifest.people - 5); // an earlier test suppresses someone
    expect(new Set(desc.map((x) => x.id)).size).toBe(desc.length);
    expect(desc.map((x) => x.id)).toEqual(asc.map((x) => x.id).reverse());
    // Z–A with a filter driver and with keywords too.
    const heads = await pageAll((cursor) => ctx.people.search({ seniority: { in: ["head"] }, limit: 5, cursor, sort: "name_desc" }));
    const headsAsc = await pageAll((cursor) => ctx.people.search({ seniority: { in: ["head"] }, limit: 5, cursor }));
    expect(heads.map((x) => x.id)).toEqual(headsAsc.map((x) => x.id).reverse());
  });

  it("job titles match ANY phrase (all words of that phrase)", async () => {
    const { results } = await ctx.intake.prepare("SELECT title, COUNT(*) AS n FROM search_people WHERE title IS NOT NULL GROUP BY title ORDER BY n DESC LIMIT 2").all<{ title: string; n: number }>();
    const [t1, t2] = results.map((r) => r.title);
    const r = await pageAll((cursor) => ctx.people.search({ titles: [t1, t2], limit: 50, cursor }));
    const words = (t: string) => t.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    const matches = (title: string | null, t: string) => !!title && words(t).every((w) => words(title).some((x) => x.startsWith(w)));
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((x) => matches(x.title, t1) || matches(x.title, t2))).toBe(true);
    // Union: at least as many as either phrase alone, and exactly the people of both.
    const a = await pageAll((cursor) => ctx.people.search({ titles: [t1], limit: 50, cursor }));
    const b = await pageAll((cursor) => ctx.people.search({ titles: [t2], limit: 50, cursor }));
    expect(new Set(r.map((x) => x.id))).toEqual(new Set([...a, ...b].map((x) => x.id)));
    const c = await ctx.people.counts({ titles: [t1, t2] }, []);
    expect(c.total).toEqual({ value: r.length, kind: "exact" });
    await expect(ctx.people.search({ titles: ["a", "b", "c", "d", "e", "f"] })).rejects.toThrow(/at most 5 job titles/);
  });

  it("People headcount is the company's own value; unknown never matches a range", async () => {
    const mismatched = await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_people p JOIN search_companies c ON c.company_id = p.company_id WHERE p.company_employees IS NOT c.employees");
    expect(mismatched).toBe(0);
    const r = await pageAll((cursor) => ctx.people.search({ employees: { min: 50, max: 500 }, limit: 50, cursor }));
    expect(r.every((x) => x.companyEmployees !== null && x.companyEmployees >= 50 && x.companyEmployees <= 500)).toBe(true);
    expect(r.length).toBe(await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_people WHERE company_employees BETWEEN 50 AND 500"));
  });

  it("business email: set only from a work_email link, never for personal-only or no email", async () => {
    const { results: links } = await ctx.identity.prepare("SELECT owner_ref, role FROM contact_links WHERE owner_type = 'contact' AND role IN ('work_email', 'personal')").all<{ owner_ref: string; role: string }>();
    const work = new Set(links.filter((l) => l.role === "work_email").map((l) => l.owner_ref.slice(4)));
    const personalOnly = new Set(links.filter((l) => l.role === "personal" && !work.has(l.owner_ref.slice(4))).map((l) => l.owner_ref.slice(4)));
    expect(work.size).toBeGreaterThan(0);
    const r = await pageAll((cursor) => ctx.people.search({ flags: { all: ["work_email"] }, limit: 100, cursor }));
    const visible = await pageAll((cursor) => ctx.people.search({ limit: 100, cursor }));
    const shown = new Set(visible.map((x) => x.id));
    expect(new Set(r.map((x) => x.id))).toEqual(new Set([...work].filter((id) => shown.has(id))));
    expect(r.some((x) => personalOnly.has(x.id))).toBe(false);
    expect(r.every((x) => x.flags.includes("email"))).toBe(true);
  });

  it("bounded sort: companies by employees, unknown last, consistent pages, ties by name", async () => {
    const sorted = await pageAll((cursor) => ctx.companies.search({ limit: 7, cursor, sort: "employees_desc" }));
    expect(sorted.length).toBe(ctx.manifest.companies);
    expect(new Set(sorted.map((x) => x.id)).size).toBe(sorted.length);
    const known = sorted.filter((x) => x.employees !== null);
    const firstUnknown = sorted.findIndex((x) => x.employees === null);
    if (firstUnknown >= 0) expect(sorted.slice(firstUnknown).every((x) => x.employees === null)).toBe(true);
    for (let i = 1; i < known.length; i++) expect(known[i - 1].employees!).toBeGreaterThanOrEqual(known[i].employees!);
    const asc = await pageAll((cursor) => ctx.companies.search({ limit: 9, cursor, sort: "employees_asc" }));
    const knownAsc = asc.filter((x) => x.employees !== null);
    for (let i = 1; i < knownAsc.length; i++) expect(knownAsc[i - 1].employees!).toBeLessThanOrEqual(knownAsc[i].employees!);
    expect(asc.slice(knownAsc.length).every((x) => x.employees === null)).toBe(true);
    // Extra fields come back as stored (no invented values).
    const raw = await ctx.intake.prepare("SELECT founded_year, annual_revenue, company_type FROM search_companies WHERE company_id = ?").bind(sorted[0].id).first<{ founded_year: number | null; annual_revenue: number | null; company_type: string | null }>();
    expect([sorted[0].foundedYear, sorted[0].annualRevenue, sorted[0].companyType]).toEqual([raw!.founded_year, raw!.annual_revenue, raw!.company_type]);
  });

  it("bounded sort on People keeps filters and the privacy check; text sorts are case-insensitive", async () => {
    const r = await pageAll((cursor) => ctx.people.search({ seniority: { in: ["head", "director"] }, limit: 11, cursor, sort: "company" }));
    expect(r.every((x) => x.seniority === "head" || x.seniority === "director")).toBe(true);
    const names = r.filter((x) => x.companyName).map((x) => x.companyName!.toLowerCase());
    expect(names).toEqual([...names].sort());
    expect(r.slice(names.length).every((x) => !x.companyName)).toBe(true);
    const byName = await pageAll((cursor) => ctx.people.search({ seniority: { in: ["head", "director"] }, limit: 50, cursor }));
    expect(new Set(r.map((x) => x.id))).toEqual(new Set(byName.map((x) => x.id))); // same people (privacy check included), only the order differs
  });

  it("bounded sort is refused, never sampled, above the limit or when the window can't prove the count", async () => {
    const strict = new D1CompanySearch(ctx.intake, { limits: { sortMax: 5 } });
    await expect(strict.search({ sort: "founded_desc" })).rejects.toThrow(/works when a search has 5 results or fewer/);
    const tinyWindow = new D1CompanySearch(ctx.intake, { limits: { resultsWindow: 10 } });
    await expect(tinyWindow.search({ sort: "founded_desc" })).rejects.toThrow(/Add filters to narrow it/);
    // Name order is never refused.
    expect((await strict.search({ sort: "name_desc", limit: 3 })).items.length).toBe(3);
    await expect(ctx.companies.search({ sort: "salary" })).rejects.toThrow(/Unknown sort order/);
    // A cursor from one sort can't be replayed under another.
    const p1 = await ctx.companies.search({ sort: "employees_desc", limit: 2 });
    await expect(ctx.companies.search({ sort: "founded_desc", cursor: p1.nextCursor! })).rejects.toThrow(/Invalid cursor/);
    await expect(ctx.companies.search({ cursor: p1.nextCursor! })).rejects.toThrow(/Invalid cursor/);
  });
});

describe("Typed People keywords (C-101): industry, location, technologies, exact", () => {
  const ids = (r: { items: { id: string }[] }) => r.items.map((x) => x.id).sort();
  const everyPage = async (search: (cursor?: string) => Promise<{ items: { id: string }[]; nextCursor: string | null }>) => {
    const out: string[] = [];
    let cursor: string | undefined;
    for (let i = 0; i < 20; i++) {
      const r = await search(cursor);
      out.push(...r.items.map((x) => x.id));
      if (!r.nextCursor) break;
      cursor = r.nextCursor;
    }
    return out.sort();
  };
  // Expected sets go through the same privacy check: an earlier test suppressed someone after publishing.
  let shown: Set<string> | undefined;
  const sql = async (q: string, ...args: unknown[]) => {
    shown ??= new Set(await everyPage((cursor) => ctx.people.search({ limit: 100, cursor })));
    return (await ctx.intake.prepare(q).bind(...args).all<{ contact_id: string }>()).results.map((r) => r.contact_id).filter((id) => shown!.has(id)).sort();
  };

  it("industry: the user's own words match the stored industry exactly, whatever the case", async () => {
    const row = await ctx.intake.prepare("SELECT industry FROM search_people WHERE industry IS NOT NULL AND visible = 1 LIMIT 1").first<{ industry: string }>();
    const typed = row!.industry.replace(/\b\w/g, (c) => c.toUpperCase());
    const all = await everyPage((cursor) => ctx.people.search({ industries: { in: [typed] }, limit: 100, cursor }));
    expect(all).toEqual(await sql("SELECT contact_id FROM search_people WHERE industry = ? AND visible = 1", row!.industry));
    // A word of the industry is not the industry: exact, not partial.
    expect((await ctx.people.search({ industries: { in: [row!.industry.split(" ")[0] + "zz"] }, limit: 100 })).items).toEqual([]);
  });

  it("location: an emirate name matches that emirate; an unknown place matches nothing", async () => {
    const all = await everyPage((cursor) => ctx.people.search({ locations: ["dubai"], limit: 100, cursor }));
    expect(all).toEqual(await sql("SELECT contact_id FROM search_people WHERE emirate = 'AE-DU' AND visible = 1"));
    expect((await ctx.people.search({ locations: ["Atlantis"], limit: 100 })).items).toEqual([]);
  });

  it("location: an area resolves through the reference geography, and ANY of the typed places match", async () => {
    const row = await ctx.intake.prepare("SELECT contact_id FROM search_people WHERE (emirate IS NULL OR emirate <> 'AE-DU') AND visible = 1 LIMIT 1").first<{ contact_id: string }>();
    await ctx.intake.prepare("UPDATE search_people SET place_id = 'pl_test_area' WHERE contact_id = ?").bind(row!.contact_id).run();
    const seen: string[][] = [];
    const people = new D1PeopleSearch(ctx.intake, ctx.guard, { places: async (names) => (seen.push(names), names.includes("business bay") ? ["pl_test_area"] : []) });
    expect(ids(await people.search({ locations: ["Business Bay"], limit: 100 }))).toEqual([row!.contact_id]);
    expect(seen.at(-1)).toEqual(["business bay"]); // emirate names never go to the resolver
    const both = await everyPage((cursor) => people.search({ locations: ["Dubai", "Business Bay"], limit: 100, cursor }));
    expect(both).toEqual([...(await sql("SELECT contact_id FROM search_people WHERE emirate = 'AE-DU' AND visible = 1")), row!.contact_id].sort());
    await ctx.intake.prepare("UPDATE search_people SET place_id = NULL WHERE contact_id = ?").bind(row!.contact_id).run();
  });

  it("technologies: published from the employer's technology tags; matched exactly by name", async () => {
    const t = await ctx.intake.prepare("SELECT t.id, t.label FROM tags t WHERE t.kind = 'technology' AND EXISTS (SELECT 1 FROM search_people p WHERE instr(p.tech, '|' || t.id || '|') > 0) LIMIT 1").first<{ id: number; label: string }>();
    expect(t).not.toBeNull();
    const all = await everyPage((cursor) => ctx.people.search({ technologies: [t!.label.toUpperCase()], limit: 100, cursor }));
    expect(all).toEqual(await sql("SELECT contact_id FROM search_people WHERE instr(tech, ?) > 0 AND visible = 1", `|${t!.id}|`));
    expect(all.length).toBeGreaterThan(0);
    // Only technologies: a keyword tag never sits in the technologies column.
    const kw = await ctx.intake.prepare("SELECT COUNT(*) AS n FROM search_people p, tags k WHERE k.kind = 'keyword' AND instr(p.tech, '|' || k.id || '|') > 0").first<{ n: number }>();
    expect(kw!.n).toBe(0);
    expect((await ctx.people.search({ technologies: ["No Such Tech Stack"], limit: 100 })).items).toEqual([]);
  });

  it("refuses more than five typed values", async () => {
    await expect(ctx.people.search({ technologies: ["a", "b", "c", "d", "e", "f"] })).rejects.toThrow(/at most 5/);
    await expect(ctx.people.search({ locations: ["a", "b", "c", "d", "e", "f"] })).rejects.toThrow(/at most 5/);
  });
});
