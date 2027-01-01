import { describe, expect, it } from "vitest";
import type { Db } from "@/lib/db/types";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { normalizeName } from "@/lib/reference/normalize";
import { matcherFromNodes } from "./category-words";
import { D1LocalSearch, encodeCursor, scopeHas, scopeOf, type SearchLimits } from "./d1-local";
import { refreshCounts } from "./local-counts";
import { FLAG_BITS, FLAGS, flagsOf, hideStatement, removeStatements, termsOf, upsertStatements, versionBump, type Flag, type IndexDoc } from "./local-index";
import { InvalidQuery, type LocalFacet, type LocalQuery } from "./types";

const EMIRATES = ["AE-DU", "AE-AZ", "AE-SH", "AE-AJ", "AE-RK", "AE-FU", "AE-UQ"];
const CATS = ["gym", "yoga", "spa", "cafe", "salon", "clinic"];
const WORDS = ["fit", "fitness", "power", "zen", "studio", "house", "al", "noor", "palm", "marina", "1", "24"];
// Each area lies in one emirate, like real geography.
const PLACES = Array.from({ length: 12 }, (_, i) => ({ id: `place_${i}`, emirate: EMIRATES[i % 4] }));

function rng(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

async function setup(n = 300) {
  const db = createTestDb("local");
  const r = rng(11);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const docs: IndexDoc[] = [];
  for (let i = 0; i < n; i++) {
    const name = `${pick(WORDS)} ${pick(WORDS)} ${i % 7 === 0 ? "Gym" : "Studio"}`;
    const cats = [...new Set([pick(CATS), ...(r() < 0.3 ? [pick(CATS)] : [])])];
    const present = FLAGS.filter(() => r() < 0.35);
    const place = r() < 0.1 ? null : pick(PLACES);
    docs.push({
      locationId: `loc_${String(i).padStart(4, "0")}`,
      name,
      emirateCode: place ? place.emirate : r() < 0.3 ? null : EMIRATES[Math.min(Math.floor(-Math.log(1 - r()) * 1.2), 6)], // uneven, like real data
      placeId: place?.id ?? null,
      primaryNodeId: cats[0],
      nodeIds: cats,
      flags: flagsOf(present),
      businessStatus: r() < 0.9 ? "operational" : "permanently_closed",
      terms: termsOf(name),
    });
  }
  const at = "2026-12-15T00:00:00.000Z";
  for (const d of docs) {
    await db
      .prepare("INSERT INTO locations (id, origin_source_id, origin_record_key, name, name_normalized, emirate_code, publish_status, batch_id, rule_version, created_at, updated_at) VALUES (?, 'src_bench', ?, ?, ?, ?, 'published', 'b1', 1, ?, ?)")
      .bind(d.locationId, d.locationId, d.name, normalizeName(d.name), d.emirateCode, at, at)
      .run();
    await db.batch([...(await upsertStatements(db, d, at)), versionBump(db)]);
  }
  return { db, docs };
}

const allow = async () => new Set<string>();
// Categories as the taxonomy would name them: "gym" → words "gyms", "fitness" etc.
const CAT_WORDS: Record<string, string[]> = { gym: ["gyms", "fitness"], yoga: ["yoga", "studios"], spa: ["spa", "wellness"], cafe: ["cafes"], salon: ["salons", "beauty"], clinic: ["clinics"] };
const matcher = matcherFromNodes(CATS.map((id) => ({ id, parent_id: null, words: CAT_WORDS[id] })));
const service = (db: Db, limits?: Partial<SearchLimits>) => new D1LocalSearch(db, allow, matcher, { limits });

/** Reference implementation in plain code: what the SQL must find. */
function matches(d: IndexDoc, q: LocalQuery, skip?: LocalFacet) {
  const words = q.text ? normalizeName(q.text).split(" ").filter(Boolean) : [];
  const bitsOf = (f?: Flag[]) => (f ?? []).reduce((a, k) => a | FLAG_BITS[k], 0);
  if (skip !== "emirate" && q.emirates?.in && !q.emirates.in.includes(d.emirateCode as string)) return false;
  if (skip !== "emirate" && q.emirates?.out && d.emirateCode && q.emirates.out.includes(d.emirateCode)) return false;
  if (skip !== "place" && q.places?.in && !q.places.in.includes(d.placeId as string)) return false;
  if (skip !== "place" && q.places?.out && d.placeId && q.places.out.includes(d.placeId)) return false;
  if (skip !== "category" && q.categories?.in && !d.nodeIds.some((n) => q.categories!.in!.includes(n))) return false;
  if (skip !== "category" && q.categories?.out && d.nodeIds.some((n) => q.categories!.out!.includes(n))) return false;
  if (skip !== "flags" && (d.flags & bitsOf(q.flags?.all)) !== bitsOf(q.flags?.all)) return false;
  if (skip !== "flags" && (d.flags & bitsOf(q.flags?.none)) !== 0) return false;
  if (q.status && !q.status.includes(d.businessStatus)) return false;
  return words.every((w) => d.terms.some((t) => t.startsWith(w)) || d.nodeIds.some((n) => CAT_WORDS[n].some((cw) => cw.startsWith(w))));
}
const sortKey = (d: IndexDoc) => normalizeName(d.name);
const ordered = (xs: IndexDoc[]) => [...xs].sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : a.locationId < b.locationId ? -1 : 1));
function facetOf(docs: IndexDoc[], facet: LocalFacet) {
  const m = new Map<string | null, number>();
  const inc = (v: string | null) => m.set(v, (m.get(v) ?? 0) + 1);
  for (const d of docs) {
    if (facet === "emirate") inc(d.emirateCode);
    if (facet === "place") inc(d.placeId);
    if (facet === "category") d.nodeIds.forEach(inc);
    if (facet === "flags") FLAGS.filter((k) => d.flags & FLAG_BITS[k]).forEach(inc);
  }
  return m;
}
const asMap = (xs: { value: string | null; count: number }[] | undefined) => new Map((xs ?? []).map((x) => [x.value, x.count]));

const QUERIES: LocalQuery[] = [
  {},
  { text: "fit" },
  { text: "fitness gym" },
  { emirates: { in: ["AE-DU", "AE-SH"] } },
  { emirates: { out: ["AE-DU"] }, categories: { in: ["yoga", "spa"] } },
  { categories: { out: ["gym"] }, flags: { all: ["website", "instagram"] } },
  { flags: { none: ["phone"] }, status: ["operational"], text: "studio" },
  { text: "spa", emirates: { in: ["AE-AZ"] }, flags: { all: ["email"] } },
  { text: "fitness power" },
  { text: "beauty", categories: { out: ["salon"] } },
  { categories: { in: ["gym"] } },
  { categories: { in: ["spa"] }, emirates: { in: ["AE-DU"] }, flags: { none: ["email"] } },
  { categories: { in: ["cafe"], out: ["gym"] } },
  { emirates: { in: ["AE-SH"] } },
  { places: { in: ["place_3"] } },
  { places: { in: ["place_1", "place_5"] }, categories: { in: ["yoga"] } },
  { places: { out: ["place_2"] }, emirates: { in: ["AE-AZ"] } },
];
const FACETS: LocalFacet[] = ["emirate", "category", "place", "flags"];

async function allPages(s: D1LocalSearch, q: LocalQuery, limit: number) {
  const got: string[] = [];
  let partial = 0;
  let exhaustive = true;
  let cursor: string | undefined;
  for (let guard = 0; guard < 400; guard++) {
    const r = await s.search({ ...q, limit, cursor });
    got.push(...r.items.map((i) => i.id));
    if (r.partial) partial++;
    if (!r.exhaustive) exhaustive = false;
    if (!r.nextCursor) return { got, partial, exhaustive };
    cursor = r.nextCursor;
  }
  throw new Error("too many pages");
}

describe("local search results (bounded)", () => {
  it("return exactly the matches in name order across all pages, with a large and a tiny scan window", async () => {
    const { db, docs } = await setup();
    for (const window of [20_000, 30]) {
      const s = service(db, { resultsWindow: window });
      let partials = 0;
      for (const q of QUERIES) {
        const want = ordered(docs.filter((d) => matches(d, q))).map((d) => d.locationId);
        const { got, partial, exhaustive } = await allPages(s, q, 17);
        partials += partial;
        if (exhaustive) expect(got, `${JSON.stringify(q)} window ${window}`).toEqual(want);
        else {
          // A keyword with more candidates than the window: every result matches, in name order.
          expect(window).toBe(30);
          for (const id of got) expect(want).toContain(id);
          expect(got).toEqual(want.filter((id) => got.includes(id)));
        }
      }
      // The tiny window really forced partial pages, and paging through them still found everything.
      if (window === 30) expect(partials).toBeGreaterThan(5);
      else expect(partials).toBe(0);
    }
  });

  it("hidden, removed and privacy-blocked businesses never appear, and profiles follow the same rules", async () => {
    const { db, docs } = await setup(30);
    const [a, b, c] = docs;
    await db.batch([hideStatement(db, a.locationId, "x"), versionBump(db)]);
    await db.batch([...removeStatements(db, JSON.stringify([b.locationId])), versionBump(db)]);
    const blocked = new Set([c.locationId]);
    const s = new D1LocalSearch(db, async (rows) => new Set(rows.filter((r) => blocked.has(r.id) && r.sourceRecord === `src_bench:${r.id}`).map((r) => r.id)));
    const r = await s.search({ limit: 100 });
    const ids = r.items.map((i) => i.id);
    expect(ids).toHaveLength(27);
    expect(ids).not.toContain(a.locationId);
    expect(ids).not.toContain(b.locationId);
    expect(ids).not.toContain(c.locationId);
    expect(r.withheld).toBe(1);
    expect((await s.counts({}, [])).total).toEqual({ value: 28, kind: "exact" }); // the index hides a and b; c is withheld at read time
    expect(await s.profile(a.locationId)).toBeNull();
    expect(await s.profile(c.locationId)).toBeNull();
    expect(await s.profile("loc_nope")).toBeNull();
    const p = await s.profile(docs[5].locationId);
    expect(p).toMatchObject({ id: docs[5].locationId, name: docs[5].name, categories: expect.arrayContaining(docs[5].nodeIds) });
    expect(JSON.stringify(p)).not.toMatch(/@|\+971/); // no contact values in a profile
    await db.prepare("UPDATE locations SET publish_status = 'withdrawn' WHERE id = ?").bind(docs[5].locationId).run();
    expect(await s.profile(docs[5].locationId)).toBeNull();
  });

  it("keywords naming more than three categories, and capped keyword windows, stay correct and labelled", async () => {
    const { db, docs } = await setup();
    // A matcher where "studio" names three categories (three ordered streams), and one where it names
    // every category (the bounded many-category window).
    const naming = (ids: string[]) => matcherFromNodes(CATS.map((id) => ({ id, parent_id: null, words: [...CAT_WORDS[id], ...(ids.includes(id) ? ["studio"] : [])] })));
    const three = ["yoga", "spa", "salon"];
    const cats = (ids: string[]) => (n: string) => [...CAT_WORDS[n], ...(ids.includes(n) ? ["studio"] : [])];
    const cases: { s: D1LocalSearch; q: LocalQuery; cats: (n: string) => string[] }[] = [
      { s: new D1LocalSearch(db, allow, naming(three)), q: { text: "studio" }, cats: cats(three) },
      { s: new D1LocalSearch(db, allow, naming(three)), q: { text: "studio", emirates: { in: ["AE-DU"] } }, cats: cats(three) },
      { s: new D1LocalSearch(db, allow, naming(CATS)), q: { text: "studio" }, cats: cats(CATS) },
    ];
    for (const { s, q, cats } of cases) {
      const words = normalizeName(q.text!).split(" ");
      const want = ordered(docs.filter((d) => matches({ ...d, nodeIds: [] }, { ...q, text: undefined }) && words.every((w) => d.terms.some((t) => t.startsWith(w)) || d.nodeIds.some((n) => cats(n).some((cw) => cw.startsWith(w)))))).map((d) => d.locationId);
      const r = await allPages(s, q, 13);
      expect(r.exhaustive).toBe(true);
      expect(r.got, JSON.stringify(q)).toEqual(want);
    }
    // A tiny cap on longer words ("f" → fit, fitness): labelled as a sample; every result matches, in name order.
    const capped = await allPages(service(db, { keywordWindow: 3 }), { text: "f" }, 13);
    expect(capped.exhaustive).toBe(false);
    const all = ordered(docs.filter((d) => matches(d, { text: "f" }))).map((d) => d.locationId);
    expect(capped.got.length).toBeGreaterThan(0);
    expect(capped.got).toEqual(all.filter((id) => capped.got.includes(id)));
    const counts = await service(db, { keywordWindow: 3 }).counts({ text: "f" }, []);
    expect(counts.total.kind).toBe("at_least");
  });

  it("rejects bad input instead of running unbounded queries", async () => {
    const { db } = await setup(5);
    const s = service(db);
    await expect(s.search({ cursor: "not-a-cursor" })).rejects.toBeInstanceOf(InvalidQuery);
    await expect(s.search({ text: "a b c d e f g h i" })).rejects.toBeInstanceOf(InvalidQuery); // more than 8 words (C-163)
    await expect(s.search({ text: "x".repeat(201) })).rejects.toBeInstanceOf(InvalidQuery);
    await expect(s.search({ flags: { all: ["fax" as Flag] } })).rejects.toBeInstanceOf(InvalidQuery);
    await expect(s.search({ emirates: { in: Array.from({ length: 201 }, (_, i) => `e${i}`) } })).rejects.toBeInstanceOf(InvalidQuery);
    expect((await s.search({ limit: 1000 })).items.length).toBeLessThanOrEqual(100);
    expect(encodeCursor("نور", 3)).toMatch(/^[A-Za-z0-9+/=]+$/);
  });
});

describe("local search counts", () => {
  it("are exact for every filter combination when the budget covers the data, whether precomputed or bounded", async () => {
    const { db, docs } = await setup();
    const s = service(db);
    const extra: LocalQuery[] = [
      { emirates: { in: ["AE-DU"] }, categories: { in: ["gym"] } },
      { places: { in: ["place_0"] }, emirates: { in: ["AE-DU"] } },
      { places: { in: ["place_0"] }, emirates: { in: ["AE-SH"] } },
      { places: { in: ["place_4"] }, categories: { in: ["spa"] } },
    ];
    for (const refreshed of [false, true]) {
      if (refreshed) expect((await refreshCounts(db)).status).toBe("refreshed");
      for (const q of [...QUERIES, ...extra]) {
        const r = await s.counts(q, FACETS);
        const label = `${JSON.stringify(q)} refreshed=${refreshed}`;
        expect(r.total, label).toEqual({ value: docs.filter((d) => matches(d, q)).length, kind: "exact" });
        for (const f of FACETS) {
          expect(r.facets[f]?.kind, `${label} ${f}`).toBe("exact");
          expect(asMap(r.facets[f]?.values), `${label} ${f}`).toEqual(facetOf(docs.filter((d) => matches(d, q, f)), f));
        }
      }
    }
  });

  it("use precomputed counts for no filter, one emirate, one area, one category and emirate × category", async () => {
    const { db } = await setup();
    await refreshCounts(db);
    const s = service(db);
    const simple: LocalQuery[] = [{}, { emirates: { in: ["AE-DU"] } }, { places: { in: ["place_3"] } }, { categories: { in: ["gym"] } }, { emirates: { in: ["AE-AZ"] }, categories: { in: ["spa"] } }, { emirates: { in: ["AE-DU"] }, places: { in: ["place_0"] } }];
    for (const q of simple) expect((await s.counts(q, FACETS)).source, JSON.stringify(q)).toBe("precomputed");
    // Others count within the budget.
    expect((await s.counts({ emirates: { in: ["AE-DU"] }, flags: { all: ["website"] } }, ["flags", "category"])).source).toBe("bounded");
    const f = (x: Partial<Parameters<typeof scopeOf>[0]>) => ({ all: 0, none: 0, any: 0, words: [], ...x });
    expect(scopeOf(f({ e: ["AE-DU"] }))).toBe("e:AE-DU");
    expect(scopeOf(f({ e: ["AE-DU"], p: ["place_0"] }))).toBeNull();
    expect(scopeOf(f({ e: ["AE-DU"], c: ["gym"] }))).toBe("ec:AE-DU|gym");
    expect(scopeOf(f({ c: ["gym", "spa"] }))).toBeNull();
    expect([scopeHas("ec:AE-DU|gym", "place"), scopeHas("ec:AE-DU|gym", "category"), scopeHas("p:x", "emirate"), scopeHas("p:x", "place")]).toEqual([true, false, true, false]);
  });

  it("with a small budget, return labelled estimates or lower bounds that stay close to the truth", async () => {
    const { db, docs } = await setup(600);
    await refreshCounts(db);
    const s = service(db, { countsBudget: 400 });
    const kinds = new Set<string>();
    const qs: LocalQuery[] = [{ flags: { all: ["website"] } }, { emirates: { in: ["AE-DU"] }, flags: { none: ["email"] } }, { text: "fit" }, { categories: { in: ["gym", "spa"] }, status: ["operational"] }];
    for (const q of qs) {
      const r = await s.counts(q, ["emirate"]);
      const truth = docs.filter((d) => matches(d, q)).length;
      kinds.add(r.total.kind);
      if (r.total.kind === "exact") expect(r.total.value).toBe(truth);
      if (r.total.kind === "at_least") expect(r.total.value).toBeLessThanOrEqual(truth);
      if (r.total.kind === "estimate") expect(Math.abs(r.total.value - truth) / truth, JSON.stringify(q)).toBeLessThan(0.35);
    }
    expect(kinds.has("estimate")).toBe(true);
    expect(kinds.has("at_least")).toBe(true); // keyword samples have no exact size to scale by
  });

  it("are used only while current; a stale state falls back to bounded counting, never to stale numbers", async () => {
    const { db, docs } = await setup();
    await refreshCounts(db);
    const s = service(db);
    const gym = docs.find((d) => d.nodeIds.includes("gym"))!;
    const before = (await s.counts({ categories: { in: ["gym"] } }, [])).total.value;
    await db.batch([hideStatement(db, gym.locationId, "x"), versionBump(db)]);
    const stale = await s.counts({ categories: { in: ["gym"] } }, ["emirate"]);
    expect(stale.source).toBe("bounded");
    expect(stale.total).toEqual({ value: before - 1, kind: "exact" });
    const r = await refreshCounts(db);
    expect(r.status).toBe("refreshed");
    expect(r.countsWritten).toBeLessThan(80); // only the counts that changed (one business)
    expect((await s.counts({ categories: { in: ["gym"] } }, [])).source).toBe("precomputed");
  });

  it("a change during a refresh leaves the counts unused", async () => {
    const { db, docs } = await setup(40);
    const racing: Db = {
      batch: db.batch.bind(db),
      prepare: (sql) => {
        const st = db.prepare(sql);
        if (!sql.startsWith("UPDATE search_local_state SET counts_version")) return st;
        return { ...st, bind: (...a: unknown[]) => ({ ...st.bind(...a), run: async () => (await db.batch([hideStatement(db, docs[0].locationId, "x"), versionBump(db)]), st.bind(...a).run()) }) } as never;
      },
    };
    expect((await refreshCounts(racing)).status).toBe("changed_meanwhile");
    expect((await service(db).counts({}, [])).source).toBe("bounded");
  });
});

describe("search index writes", () => {
  it("re-indexing unchanged content writes nothing; changed content replaces keywords and categories", async () => {
    const { db, docs } = await setup(20);
    const d = docs[3];
    const changes = async (stmts: Awaited<ReturnType<typeof upsertStatements>>) => (await db.batch(stmts)).reduce((a, r) => a + (r.meta.changes ?? 0), 0);
    expect(await changes(await upsertStatements(db, d, "later"))).toBe(0);
    const renamed = { ...d, name: "Quartz Arena", terms: termsOf("Quartz Arena"), nodeIds: ["cafe"], primaryNodeId: "cafe" };
    expect(await changes(await upsertStatements(db, renamed, "later"))).toBeGreaterThan(0);
    const terms = (await db.prepare("SELECT term FROM search_local_words t JOIN search_local s ON s.doc = t.doc WHERE s.location_id = ? ORDER BY term").bind(d.locationId).all<{ term: string }>()).results.map((t) => t.term);
    expect(terms).toEqual(["arena", "quartz"]);
    const cats = (await db.prepare("SELECT node_id FROM search_local_categories c JOIN search_local s ON s.doc = c.doc WHERE s.location_id = ?").bind(d.locationId).all<{ node_id: string }>()).results;
    expect(cats).toEqual([{ node_id: "cafe" }]);
  });
});
