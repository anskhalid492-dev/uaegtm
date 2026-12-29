// Exact running totals for B2B search (C-156, migration b2b/0007) on the real D1 engine: every way the
// publisher and privacy code write search rows (insert, upsert that changes a counted column, hide,
// delete, re-show) must leave search_counts equal to a fresh recount, and runCounts must answer
// "no filter" and "one counted filter" exactly from them. Synthetic rows only.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Db } from "@/lib/db/types";
import { D1CompanySearch, D1PeopleSearch } from "./d1-b2b";

const ROOT = resolve(__dirname, "../../..");
let dir = "";
let proxy: Awaited<ReturnType<typeof getPlatformProxy>> | undefined;
let db: Db;

const PEOPLE_COLS = ["seniority", "function", "emirate", "industry", "size_band"] as const;
const COMPANY_COLS = ["industry", "size_band", "hq_emirate", "hq_country"] as const;
const EMIRATES = ["dubai", "abu_dhabi", "sharjah", null];
const SENIORITY = ["c_level", "director", "manager", null];

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "uaegtm-counts-"));
  const cfg = join(dir, "wrangler.json");
  writeFileSync(cfg, JSON.stringify({ name: "uaegtm-counts", compatibility_date: "2026-12-01", d1_databases: [{ binding: "B2B_DB", database_name: "counts-b2b", database_id: "00000000-0000-4000-8000-000000000156", migrations_dir: join(ROOT, "migrations/b2b") }] }));
  execFileSync("npx", ["wrangler", "d1", "migrations", "apply", "B2B_DB", "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }, stdio: "pipe" });
  proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  db = (proxy.env as { B2B_DB: Db }).B2B_DB;
}, 120_000);

afterAll(async () => {
  await proxy?.dispose();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

const at = "2026-12-29T00:00:00.000Z";
function person(i: number, shift = 0) {
  return { id: `c${i}`, seniority: SENIORITY[(i + shift) % 4], function: i % 3 ? "sales" : "it", emirate: EMIRATES[(i + shift) % 4], industry: i % 2 ? "real estate" : null, size_band: "11-50" };
}
/** The publisher's own upsert shape (b2b-index.ts): ON CONFLICT DO UPDATE, visible = 1. */
async function upsertPeople(rows: ReturnType<typeof person>[]) {
  await db
    .prepare(
      `INSERT INTO search_people (contact_id, name, sort_key, seniority, function, emirate, industry, size_band, visible, updated_at)
       SELECT d.value->>'id', d.value->>'id', d.value->>'id', d.value->>'seniority', d.value->>'function', d.value->>'emirate', d.value->>'industry', d.value->>'size_band', 1, ?2 FROM json_each(?1) d WHERE true
       ON CONFLICT (contact_id) DO UPDATE SET seniority = excluded.seniority, function = excluded.function, emirate = excluded.emirate, industry = excluded.industry, size_band = excluded.size_band, visible = 1, updated_at = excluded.updated_at`,
    )
    .bind(JSON.stringify(rows), at)
    .run();
}

async function expectTotalsMatch() {
  for (const [tbl, table, cols] of [["people", "search_people", PEOPLE_COLS], ["companies", "search_companies", COMPANY_COLS]] as const) {
    const kept = await db.prepare("SELECT col, val, n FROM search_counts WHERE tbl = ? AND n <> 0 ORDER BY col, val").bind(tbl).all<{ col: string; val: string; n: number }>();
    const fresh: { col: string; val: string; n: number }[] = [];
    const total = await db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE visible = 1`).first<{ n: number }>();
    if (total!.n) fresh.push({ col: "", val: "", n: total!.n });
    for (const c of cols) {
      const { results } = await db.prepare(`SELECT '${c}' AS col, ifnull(${c}, '') AS val, COUNT(*) AS n FROM ${table} WHERE visible = 1 GROUP BY 2`).all<{ col: string; val: string; n: number }>();
      fresh.push(...results);
    }
    fresh.sort((a, b) => (a.col === b.col ? (a.val < b.val ? -1 : a.val > b.val ? 1 : 0) : a.col < b.col ? -1 : 1));
    expect(kept.results).toEqual(fresh);
  }
}

describe("search running totals (C-156)", () => {
  it("stay equal to a fresh recount through every kind of write", async () => {
    await upsertPeople(Array.from({ length: 40 }, (_, i) => person(i)));
    await expectTotalsMatch();
    // Re-publish: half the rows change emirate and seniority, a few are new.
    await upsertPeople(Array.from({ length: 25 }, (_, i) => person(i + 20, 1)));
    await expectTotalsMatch();
    // Same values again: no change at all.
    await upsertPeople(Array.from({ length: 10 }, (_, i) => person(i + 20, 1)));
    await expectTotalsMatch();
    // Privacy hide (b2b-index.ts hide shape), then re-show by publishing again.
    await db.prepare("UPDATE search_people SET visible = 0, updated_at = ? WHERE contact_id IN (SELECT value FROM json_each(?)) AND visible = 1").bind(at, JSON.stringify(["c1", "c2", "c3", "c30"])).run();
    await expectTotalsMatch();
    await upsertPeople([person(2), person(30, 1)]);
    await expectTotalsMatch();
    // Deletes of visible and hidden rows.
    await db.prepare("DELETE FROM search_people WHERE contact_id IN ('c1', 'c5', 'c44')").run();
    await expectTotalsMatch();
    // Companies: insert, change, hide, delete.
    await db.prepare(
      `INSERT INTO search_companies (company_id, name, sort_key, industry, size_band, hq_emirate, hq_country, updated_at)
       SELECT 'k' || value, 'K' || value, 'k' || value, CASE value % 2 WHEN 0 THEN 'logistics' END, '51-200', CASE value % 3 WHEN 0 THEN 'dubai' ELSE 'sharjah' END, 'ae', ? FROM generate_series(1, 30)`,
    ).bind(at).run().catch(async () => {
      for (let i = 1; i <= 30; i++)
        await db.prepare("INSERT INTO search_companies (company_id, name, sort_key, industry, size_band, hq_emirate, hq_country, updated_at) VALUES (?, ?, ?, ?, '51-200', ?, 'ae', ?)").bind(`k${i}`, `K${i}`, `k${i}`, i % 2 ? null : "logistics", i % 3 ? "sharjah" : "dubai", at).run();
    });
    await db.prepare("UPDATE search_companies SET hq_emirate = 'fujairah' WHERE company_id IN ('k3', 'k4')").run();
    await db.prepare("UPDATE search_companies SET visible = 0 WHERE company_id = 'k5'").run();
    await db.prepare("UPDATE search_companies SET people = 7 WHERE company_id = 'k6'").run(); // not counted: no change
    await db.prepare("DELETE FROM search_companies WHERE company_id IN ('k7', 'k5')").run();
    await expectTotalsMatch();
  });

  it("answers no filter and one counted filter exactly, and scans for anything else", async () => {
    const guard = { allowed: async () => new Set<string>() } as never;
    const people = new D1PeopleSearch(db, guard);
    const visible = (await db.prepare("SELECT COUNT(*) AS n FROM search_people WHERE visible = 1").first<{ n: number }>())!.n;
    const all = await people.counts({}, ["emirate", "seniority"]);
    expect(all.total).toEqual({ value: visible, kind: "exact" });
    expect(all.facets.emirate?.kind).toBe("exact");

    const dubai = (await db.prepare("SELECT COUNT(*) AS n FROM search_people WHERE visible = 1 AND emirate IN ('dubai', 'sharjah')").first<{ n: number }>())!.n;
    const one = await people.counts({ emirates: { in: ["dubai", "sharjah"] } }, ["emirate", "seniority"]);
    expect(one.total).toEqual({ value: dubai, kind: "exact" });
    expect(one.facets.emirate?.kind).toBe("exact");
    // The seniority facet within Dubai + Sharjah isn't in the totals: it comes from the scan, still correct here.
    const seniorDubai = (await db.prepare("SELECT COUNT(*) AS n FROM search_people WHERE visible = 1 AND emirate IN ('dubai', 'sharjah') AND seniority = 'director'").first<{ n: number }>())!.n;
    expect(one.facets.seniority?.values.find((v) => v.value === "director")?.count ?? 0).toBe(seniorDubai);

    // Two filters, an exclusion or keywords: not from the totals (the existing scan answers).
    const two = await people.counts({ emirates: { in: ["dubai"] }, seniority: { in: ["director"] } }, []);
    const twoN = (await db.prepare("SELECT COUNT(*) AS n FROM search_people WHERE visible = 1 AND emirate = 'dubai' AND seniority = 'director'").first<{ n: number }>())!.n;
    expect(two.total.value).toBe(twoN);
    const companies = new D1CompanySearch(db);
    const ctotal = (await db.prepare("SELECT COUNT(*) AS n FROM search_companies WHERE visible = 1").first<{ n: number }>())!.n;
    expect((await companies.counts({}, ["emirate"])).total).toEqual({ value: ctotal, kind: "exact" });
  });
});
