import { describe, expect, it } from "vitest";
import type { Db } from "@/lib/db/types";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { normalizeName } from "@/lib/reference/normalize";
import { matcherFromNodes } from "./category-words";
import { D1LocalSearch, encodeCursor, precomputedScope } from "./d1-local";
import { refreshCounts } from "./local-counts";
import { FLAG_BITS, FLAGS, flagsOf, hideStatement, removeStatements, termsOf, upsertStatements, versionBump, type Flag, type IndexDoc } from "./local-index";
import { InvalidQuery, type LocalFacet, type LocalQuery } from "./types";

const EMIRATES = ["AE-DU", "AE-AZ", "AE-SH", "AE-AJ", "AE-RK", "AE-FU", "AE-UQ"];
const CATS = ["gym", "yoga", "spa", "cafe", "salon", "clinic"];
const WORDS = ["fit", "fitness", "power", "zen", "studio", "house", "al", "noor", "palm", "marina", "1", "24"];

function rng(seed: number) {
  return () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
}

async function setup(n = 300) {
  const db = createTestDb("local");
  const r = rng(11);
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const docs: (IndexDoc & { publish: string })[] = [];
  for (let i = 0; i < n; i++) {
    const name = `${pick(WORDS)} ${pick(WORDS)} ${i % 7 === 0 ? "Gym" : "Studio"}`;
    const cats = [...new Set([pick(CATS), ...(r() < 0.3 ? [pick(CATS)] : [])])];
    const present = FLAGS.filter(() => r() < 0.35);
    docs.push({
      locationId: `loc_${String(i).padStart(4, "0")}`,
      name,
      emirateCode: r() < 0.05 ? null : EMIRATES[Math.min(Math.floor(-Math.log(1 - r()) * 1.2), 6)], // uneven, like real data
      placeId: r() < 0.1 ? null : `place_${Math.floor(r() * 12)}`,
      primaryNodeId: cats[0],
      nodeIds: cats,
      flags: flagsOf(present),
      businessStatus: r() < 0.9 ? "operational" : "permanently_closed",
      terms: termsOf(name),
      publish: "published",
    });
  }
  const at = "2026-12-15T00:00:00.000Z";
  for (const d of docs) {
    await db
      .prepare("INSERT INTO locations (id, origin_source_id, origin_record_key, name, name_normalized, emirate_code, publish_status, batch_id, rule_version, created_at, updated_at) VALUES (?, 'src_bench', ?, ?, ?, ?, 'published', 'b1', 1, ?, ?)")
      .bind(d.locationId, d.locationId, d.name, normalizeName(d.name), d.emirateCode, at, at)
      .run();
    await db.batch(await upsertStatements(db, d, at));
  }
  return { db, docs };
}

const allow = async () => new Set<string>();
// Categories as the taxonomy would name them: "gym" → words "gym", "fitness" etc.
const CAT_WORDS: Record<string, string[]> = { gym: ["gyms", "fitness"], yoga: ["yoga", "studios"], spa: ["spa", "wellness"], cafe: ["cafes"], salon: ["salons", "beauty"], clinic: ["clinics"] };
const matcher = matcherFromNodes(CATS.map((id) => ({ id, parent_id: null, words: CAT_WORDS[id] })));
const service = (db: Db) => new D1LocalSearch(db, allow, matcher);

/** Reference implementation in plain code: what the SQL must return. */
function expected(docs: IndexDoc[], q: LocalQuery, skip?: string) {
  const words = q.text ? normalizeName(q.text).split(" ").filter(Boolean) : [];
  const bitsOf = (f?: Flag[]) => (f ?? []).reduce((a, k) => a | FLAG_BITS[k], 0);
  return docs.filter((d) => {
    if (skip !== "emirate" && q.emirates?.in && !q.emirates.in.includes(d.emirateCode as string)) return false;
    if (skip !== "emirate" && q.emirates?.out && d.emirateCode && q.emirates.out.includes(d.emirateCode)) return false;
    if (skip !== "category" && q.categories?.in && !d.nodeIds.some((n) => q.categories!.in!.includes(n))) return false;
    if (skip !== "category" && q.categories?.out && d.nodeIds.some((n) => q.categories!.out!.includes(n))) return false;
    if (skip !== "flags" && (d.flags & bitsOf(q.flags?.all)) !== bitsOf(q.flags?.all)) return false;
    if (skip !== "flags" && (d.flags & bitsOf(q.flags?.none)) !== 0) return false;
    if (q.status && !q.status.includes(d.businessStatus)) return false;
    return words.every((w) => d.terms.some((t) => t.startsWith(w)) || d.nodeIds.some((n) => CAT_WORDS[n].some((cw) => cw.startsWith(w))));
  });
}
const sortKey = (d: IndexDoc) => normalizeName(d.name);

const QUERIES: LocalQuery[] = [
  {},
  { text: "fit" },
  { text: "fitness gym" },
  { emirates: { in: ["AE-DU", "AE-SH"] } },
  { emirates: { out: ["AE-DU"] }, categories: { in: ["yoga", "spa"] } },
  { categories: { out: ["gym"] }, flags: { all: ["website", "instagram"] } },
  { flags: { none: ["phone"] }, status: ["operational"], text: "studio" },
  { text: "spa", emirates: { in: ["AE-AZ"] }, flags: { all: ["email"] } },
  { text: "fitness power" }, // "fitness" matches names and the gym category
  { text: "beauty", categories: { out: ["salon"] } },
  { categories: { in: ["gym"] } }, // one category: paged through the category's own sorted list
  { categories: { in: ["spa"] }, emirates: { in: ["AE-DU"] }, flags: { none: ["email"] } },
  { categories: { in: ["cafe"], out: ["gym"] } },
  { emirates: { in: ["AE-SH"] } },
];

describe("local search (D1)", () => {
  it("returns exactly the matching businesses, in order, across every page", async () => {
    const { db, docs } = await setup();
    const s = service(db);
    for (const q of QUERIES) {
      const want = expected(docs, q).sort((a, b) => (sortKey(a) < sortKey(b) ? -1 : sortKey(a) > sortKey(b) ? 1 : a.locationId < b.locationId ? -1 : 1));
      const got: string[] = [];
      let cursor: string | undefined;
      let first = true;
      for (let guard = 0; guard < 50; guard++) {
        const r = await s.search({ ...q, limit: 17, cursor, total: first });
        if (first) expect(r.total).toBe(want.length);
        first = false;
        got.push(...r.items.map((i) => i.id));
        if (!r.nextCursor) break;
        cursor = r.nextCursor;
      }
      // Docs are inserted in id order, so doc order equals id order for equal names.
      expect(got).toEqual(want.map((d) => d.locationId));
    }
  });

  it("counts facets exactly, each ignoring only its own filter", async () => {
    const { db, docs } = await setup();
    const s = service(db);
    for (const q of QUERIES) {
      const r = await s.search({ ...q, limit: 1, facets: ["emirate", "category", "flags", "place"] });
      const tally = (items: (string | null)[]) => {
        const m = new Map<string | null, number>();
        for (const v of items) m.set(v, (m.get(v) ?? 0) + 1);
        return m;
      };
      const asMap = (f: { value: string | null; count: number }[] | undefined) => new Map(f!.map((x) => [x.value, x.count]));
      expect(asMap(r.facets.emirate)).toEqual(tally(expected(docs, q, "emirate").map((d) => d.emirateCode)));
      expect(asMap(r.facets.place)).toEqual(tally(expected(docs, q).map((d) => d.placeId)));
      expect(asMap(r.facets.category)).toEqual(tally(expected(docs, q, "category").flatMap((d) => d.nodeIds)));
      const fl = expected(docs, q, "flags");
      expect(asMap(r.facets.flags)).toEqual(new Map(FLAGS.map((k): [string | null, number] => [k, fl.filter((d) => d.flags & FLAG_BITS[k]).length]).filter(([, n]) => n > 0)));
    }
  });

  it("precomputed counts equal live counts, are used only while current, and refresh writes only what changed", async () => {
    const { db } = await setup();
    const live = new D1LocalSearch(db, allow, matcher, { counts: "live" });
    const auto = service(db);
    const scoped: LocalQuery[] = [{}, { emirates: { in: ["AE-DU"] } }, { emirates: { in: ["AE-UQ"] } }, { categories: { in: ["gym"] } }, { categories: { in: ["clinic"] } }];
    const all = { total: true, facets: ["emirate", "category", "place", "flags"] as LocalFacet[], limit: 3 };
    expect((await auto.search(all)).counts).toBe("live"); // never computed yet
    expect(await refreshCounts(db)).toMatchObject({ status: "refreshed", rowsScanned: 300 });
    expect(await refreshCounts(db)).toMatchObject({ status: "current", rowsScanned: 0, countsWritten: 0 });
    for (const q of scoped) {
      const a = await auto.search({ ...q, ...all, facets: [...all.facets] });
      const b = await live.search({ ...q, ...all, facets: [...all.facets] });
      expect(a.counts, JSON.stringify(q)).toBe("precomputed");
      expect(b.counts).toBe("live");
      expect({ total: a.total, facets: a.facets, items: a.items }, JSON.stringify(q)).toEqual({ total: b.total, facets: b.facets, items: b.items });
    }
    // Other filter combinations are always counted live.
    expect(precomputedScope({ emirates: { in: ["AE-DU"] }, categories: { in: ["gym"] } }, [])).toBeNull();
    expect(precomputedScope({ flags: { all: ["email"] } }, [])).toBeNull();
    expect(precomputedScope({}, [{}])).toBeNull();
    expect((await auto.search({ text: "fit", total: true })).counts).toBe("live");
    // A change makes them unusable at once (same batch as the change), until the next refresh.
    const gym = (await db.prepare("SELECT s.location_id AS id FROM search_local s, json_each(s.nodes) j WHERE j.value = 'gym' LIMIT 1").first<{ id: string }>())!.id;
    await db.batch([hideStatement(db, gym, "x"), versionBump(db)]);
    const stale = await auto.search({ categories: { in: ["gym"] }, total: true });
    expect(stale.counts).toBe("live");
    expect(stale.total).toBe((await live.search({ categories: { in: ["gym"] }, total: true })).total);
    const r = await refreshCounts(db);
    expect(r.status).toBe("refreshed");
    expect(r.countsWritten).toBeGreaterThan(0);
    const stored = (await db.prepare("SELECT COUNT(*) AS n FROM search_local_counts").first<{ n: number }>())!.n;
    expect(r.countsWritten).toBeLessThan(60); // only the counts that changed (one business: a few dozen)
    expect(stored).toBeGreaterThan(300);
    const fresh = await auto.search({ categories: { in: ["gym"] }, total: true, facets: ["emirate", "place", "flags"] });
    expect(fresh.counts).toBe("precomputed");
    const check = await live.search({ categories: { in: ["gym"] }, total: true, facets: ["emirate", "place", "flags"] });
    expect({ t: fresh.total, f: fresh.facets }).toEqual({ t: check.total, f: check.facets });
  });

  it("a change during a refresh leaves the counts unused", async () => {
    const { db, docs } = await setup(40);
    const racing: Db = {
      batch: db.batch.bind(db),
      prepare: (sql) => {
        const st = db.prepare(sql);
        if (!sql.startsWith("UPDATE search_local_state SET counts_version")) return st;
        // Just before the refresh marks its counts current, another writer changes the index.
        return { ...st, bind: (...a: unknown[]) => ({ ...st.bind(...a), run: async () => (await db.batch([hideStatement(db, docs[0].locationId, "x"), versionBump(db)]), st.bind(...a).run()) }) } as never;
      },
    };
    expect((await refreshCounts(racing)).status).toBe("changed_meanwhile");
    expect((await service(db).search({ total: true })).counts).toBe("live");
  });

  it("re-indexing unchanged content writes nothing; changed content replaces keywords and categories", async () => {
    const { db, docs } = await setup(20);
    const d = docs[3];
    const changes = async (stmts: Awaited<ReturnType<typeof upsertStatements>>) => (await db.batch(stmts)).reduce((a, r) => a + (r.meta.changes ?? 0), 0);
    expect(await changes(await upsertStatements(db, d, "later"))).toBe(0);
    const renamed = { ...d, name: "Quartz Arena", terms: termsOf("Quartz Arena"), nodeIds: ["cafe"], primaryNodeId: "cafe" };
    expect(await changes(await upsertStatements(db, renamed, "later"))).toBeGreaterThan(0);
    const terms = (await db.prepare("SELECT term FROM search_local_terms t JOIN search_local s ON s.doc = t.doc WHERE s.location_id = ? ORDER BY term").bind(d.locationId).all<{ term: string }>()).results.map((t) => t.term);
    expect(terms).toEqual(["arena", "quartz"]);
    const cats = (await db.prepare("SELECT node_id FROM search_local_categories c JOIN search_local s ON s.doc = c.doc WHERE s.location_id = ?").bind(d.locationId).all<{ node_id: string }>()).results;
    expect(cats).toEqual([{ node_id: "cafe" }]);
  });

  it("hidden, removed and privacy-blocked businesses never appear, and profiles follow the same rules", async () => {
    const { db, docs } = await setup(30);
    const [a, b, c] = docs;
    await hideStatement(db, a.locationId, "x").run();
    await db.batch(removeStatements(db, JSON.stringify([b.locationId])));
    const blocked = new Set([c.locationId]);
    const s = new D1LocalSearch(db, async (rows) => new Set(rows.filter((r) => blocked.has(r.id) && r.sourceRecord === `src_bench:${r.id}`).map((r) => r.id)));
    const r = await s.search({ limit: 100, total: true });
    const ids = r.items.map((i) => i.id);
    expect(ids).not.toContain(a.locationId);
    expect(ids).not.toContain(b.locationId);
    expect(ids).not.toContain(c.locationId);
    expect(r.withheld).toBe(1);
    expect(r.total).toBe(28); // the index hides a and b; c is withheld at read time
    expect(await s.profile(a.locationId)).toBeNull();
    expect(await s.profile(c.locationId)).toBeNull();
    expect(await s.profile("loc_nope")).toBeNull();
    const p = await s.profile(docs[5].locationId);
    expect(p).toMatchObject({ id: docs[5].locationId, name: docs[5].name, categories: expect.arrayContaining(docs[5].nodeIds) });
    expect(JSON.stringify(p)).not.toMatch(/@|\+971/); // no contact values in a profile
    // Unpublished records are never shown, even if indexed.
    await db.prepare("UPDATE locations SET publish_status = 'withdrawn' WHERE id = ?").bind(docs[5].locationId).run();
    expect(await s.profile(docs[5].locationId)).toBeNull();
  });

  it("rejects bad input instead of running unbounded queries", async () => {
    const { db } = await setup(5);
    const s = new D1LocalSearch(db, allow);
    await expect(s.search({ cursor: "not-a-cursor" })).rejects.toBeInstanceOf(InvalidQuery);
    await expect(s.search({ text: "a b c d e f" })).rejects.toBeInstanceOf(InvalidQuery);
    await expect(s.search({ flags: { all: ["fax" as Flag] } })).rejects.toBeInstanceOf(InvalidQuery);
    await expect(s.search({ emirates: { in: Array.from({ length: 201 }, (_, i) => `e${i}`) } })).rejects.toBeInstanceOf(InvalidQuery);
    expect((await s.search({ limit: 1000 })).items.length).toBeLessThanOrEqual(100);
    expect(encodeCursor("نور", 3)).toMatch(/^[A-Za-z0-9+/=]+$/);
  });

  it("uses an index for listing, emirate, category and keyword queries", async () => {
    const { db } = await setup(50);
    const plan = async (sql: string, ...args: unknown[]) => (await db.prepare(`EXPLAIN QUERY PLAN ${sql}`).bind(...args).all<{ detail: string }>()).results.map((r) => r.detail).join(" | ");
    expect(await plan("SELECT s.* FROM search_local s WHERE s.visible = 1 ORDER BY s.sort_key, s.doc LIMIT 26")).toMatch(/search_local_sort/);
    expect(await plan("SELECT s.* FROM search_local s WHERE s.visible = 1 AND s.emirate_code IN (SELECT value FROM json_each(?)) ORDER BY s.sort_key, s.doc LIMIT 26", '["AE-DU"]')).toMatch(/search_local_(emirate|sort)/);
    expect(await plan("SELECT doc FROM search_local_terms WHERE term >= ? AND term < ?", "fit", "fit\u{10FFFF}")).toMatch(/SEARCH search_local_terms USING PRIMARY KEY \(term>\? AND term<\?\)/);
    expect(await plan("SELECT doc FROM search_local_categories WHERE node_id IN (SELECT value FROM json_each(?))", '["gym"]')).toMatch(/SEARCH search_local_categories USING PRIMARY KEY/);
  });
});
