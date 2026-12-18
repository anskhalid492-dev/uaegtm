// What the B2B pipeline costs on the real D1 engine (C-53 §4–5): billable rows written (index writes
// included), rows read, storage per contact and per company, round trips per chunk and time spent,
// measured with D1's own `meta`. Synthetic data shaped like the founder's export profile.
// Set UAEGTM_B2B_COST_OUT=<file> to write the measurements as JSON.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { diff, metered, newMeter, type Meter } from "@/lib/db/metered";
import type { Db, DbStatement } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { generateB2B } from "@/lib/synthetic/b2b";
import { generateFitness } from "@/lib/synthetic/fitness";
import { normalizeB2BChunk, startB2BNormalize } from "./b2b-batch";
import { b2bPublicationReadiness, publishB2BBatch } from "./b2b-publish";
import { D1CompanySearch, D1PeopleSearch } from "@/lib/search/d1-b2b";
import { normalizeChunk, startNormalize } from "./batch";
import { memoryHistory } from "./history.testutil";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-b2b-cost-"));
let proxy: Awaited<ReturnType<typeof getPlatformProxy>> | undefined;
afterAll(async () => {
  await proxy?.dispose();
  if (!process.env.UAEGTM_KEEP_STATE) rmSync(dir, { recursive: true, force: true });
  else writeFileSync(process.env.UAEGTM_KEEP_STATE, dir);
});

/** Counts round trips: one per statement run on its own, one per batch. */
export const tripLog = new Map<string, number>();
function trips(db: Db, c: { n: number }): Db {
  const log = (sql: string) => tripLog.set(sql.replace(/\s+/g, " ").slice(0, 70), (tripLog.get(sql.replace(/\s+/g, " ").slice(0, 70)) ?? 0) + 1);
  const wrap = (s: DbStatement, sql = ""): DbStatement =>
    ({
      bind: (...v: unknown[]) => wrap(s.bind(...v), sql),
      first: <T,>() => (c.n++, log(sql), s.first<T>()),
      all: <T,>() => (c.n++, log(sql), s.all<T>()),
      run: () => (c.n++, log(sql), s.run()),
      inner: s,
    }) as unknown as DbStatement;
  return { prepare: (sql) => wrap(db.prepare(sql), sql), batch: (st) => (c.n++, db.batch(st.map((x) => (x as unknown as { inner: DbStatement }).inner ?? x))) };
}

const PEOPLE = Number(process.env.UAEGTM_B2B_COST_PEOPLE ?? 2000);

it("measures B2B and Local Business normalisation cost and round trips", async () => {
  const cfg = join(dir, "wrangler.json");
  const db = (binding: string, set: string, n: number) => ({ binding, database_name: `cost-${binding}`, database_id: `00000000-0000-4000-8000-0000000001${n}`, migrations_dir: join(ROOT, `migrations/${set}`) });
  writeFileSync(cfg, JSON.stringify({ name: "uaegtm-b2b-cost", compatibility_date: "2026-12-01", d1_databases: [db("DB", "core", 30), db("B2B_DB", "b2b", 31), db("IDENTITY_DB", "identity", 32), db("LOCAL_DB", "local", 33)] }));
  for (const b of ["DB", "B2B_DB", "IDENTITY_DB", "LOCAL_DB"]) execFileSync("npx", ["wrangler", "d1", "migrations", "apply", b, "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }, stdio: "pipe" });
  proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  const env = proxy.env as Record<string, Db>;
  const m = { core: newMeter(), b2b: newMeter(), identity: newMeter(), local: newMeter() };
  const rt = { n: 0 };
  const core = trips(metered(env.DB, m.core), rt);
  const b2b = trips(metered(env.B2B_DB, m.b2b), rt);
  const identity = trips(metered(env.IDENTITY_DB, m.identity), rt);
  const local = trips(metered(env.LOCAL_DB, m.local), rt);
  const snap = () => ({ core: { ...m.core }, b2b: { ...m.b2b }, identity: { ...m.identity }, local: { ...m.local }, trips: rt.n, t: performance.now() });
  type Snap = ReturnType<typeof snap>;
  const step = (a: Snap, b: Snap) => ({ core: diff(a.core, b.core), b2b: diff(a.b2b, b.b2b), identity: diff(a.identity, b.identity), local: diff(a.local, b.local), trips: b.trips - a.trips, ms: b.t - a.t });
  const keys = await testContactKeys();
  const history = memoryHistory();

  // B2B: first import of a source, then a later re-export with changes.
  const first = generateB2B({ people: PEOPLE, seed: 42, distinct: true });
  const s0 = snap();
  const imp = await importCsvForTest(first.csv, { core: core as never, intake: b2b, product: "b2b", name: "Synthetic B2B cost" });
  const s1 = snap();
  const deps = { core, b2b, identity, contactKeys: keys, privacy: { ...imp.privacy, core }, history, actor: "cost" };
  let chunks = 0;
  const norm = async (jobId: string) => {
    const s = await startB2BNormalize(deps, jobId, "cost");
    if (!s.ok) throw new Error(s.error);
    for (let i = 0; i < 100000; i++) {
      const r = await normalizeB2BChunk(deps, s.batchId, 250);
      if (r.done) break;
      chunks++;
    }
  };
  await norm(imp.jobId);
  const s2 = snap();
  const firstChunks = chunks;
  const later = generateB2B({ people: PEOPLE, seed: 42, distinct: true, update: { titleChange: 0.05, jobChange: 0.03, recycledEmails: Math.ceil(PEOPLE / 500) } });
  const imp2 = await importCsvForTest(later.csv, { core: core as never, intake: b2b, product: "b2b", sourceId: imp.sourceId });
  const s3 = snap();
  chunks = 0;
  await norm(imp2.jobId);
  const s4 = snap();

  // Publish as a staging preview, then search on the real D1 engine (SQL validity + rows read).
  const ready = await b2bPublicationReadiness({ core, b2b, identity, appEnv: "staging" }, (await env.B2B_DB.prepare("SELECT batch_id FROM normalize_batches ORDER BY created_at LIMIT 1").first<{ batch_id: string }>())!.batch_id);
  const pub = await publishB2BBatch({ core, b2b, identity, privacy: deps.privacy }, (await env.B2B_DB.prepare("SELECT batch_id FROM normalize_batches ORDER BY created_at LIMIT 1").first<{ batch_id: string }>())!.batch_id, "cost", ready);
  expect(pub.ok).toBe(true);
  const sm = newMeter();
  const sdb = metered(env.B2B_DB, sm);
  const peopleSearch = new D1PeopleSearch(sdb, async () => new Set());
  const companySearch = new D1CompanySearch(sdb);
  const searchReads: Record<string, number> = {};
  const measure = async (name: string, run: () => Promise<unknown>) => {
    const before = sm.rowsRead;
    await run();
    searchReads[name] = sm.rowsRead - before;
  };
  await measure("people: first page", () => peopleSearch.search({}));
  await measure("people: keyword", () => peopleSearch.search({ text: "sales" }));
  await measure("people: seniority + emirate", () => peopleSearch.search({ seniority: { in: ["head"] }, emirates: { in: ["AE-DU"] } }));
  await measure("people: counts with facets", () => peopleSearch.counts({ seniority: { in: ["head"] } }, ["seniority", "function", "emirate", "industry", "size_band"]));
  await measure("companies: employee range", () => companySearch.search({ employees: { min: 10_001 } }));
  await measure("companies: counts", () => companySearch.counts({}, ["industry", "size_band", "emirate", "country"]));
  // C-71: new capabilities on the same data.
  await measure("people: name Z–A", () => peopleSearch.search({ sort: "name_desc" }));
  await measure("people: titles any of (2)", () => peopleSearch.search({ titles: ["sales director", "chief executive"] }));
  await measure("people: company headcount 50–500", () => peopleSearch.search({ employees: { min: 50, max: 500 } }));
  await measure("people: business email", () => peopleSearch.search({ flags: { all: ["work_email"] } }));
  await measure("people: bounded sort by company (all)", () => peopleSearch.search({ sort: "company" }));
  await measure("people: bounded sort, filtered", () => peopleSearch.search({ seniority: { in: ["head"] }, sort: "company" }));
  await measure("companies: bounded sort by employees", () => companySearch.search({ sort: "employees_desc" }));
  // Second page of a bounded sort reads the same bounded window again (no cache in the engine).
  const firstPage = await companySearch.search({ sort: "employees_desc" });
  await measure("companies: bounded sort, page 2", () => companySearch.search({ sort: "employees_desc", cursor: firstPage.nextCursor ?? undefined }));

  // Local Business, same engine, for comparison (C-53 §4: measured separately).
  const fit = generateFitness({ rows: PEOPLE, seed: 42, distinct: true });
  const impL = await importCsvForTest(fit.csv, { core: core as never, intake: local, name: "Synthetic local cost" });
  const s5 = snap();
  const depsL = { core, local, identity, contactKeys: keys, privacy: { ...impL.privacy, core }, history, actor: "cost" };
  tripLog.clear();
  const sl = await startNormalize(depsL, impL.jobId, "cost");
  if (!sl.ok) throw new Error(sl.error);
  let localChunks = 0;
  for (let i = 0; i < 100000; i++) {
    const r = await normalizeChunk(depsL, sl.batchId, Number(process.env.UAEGTM_LOCAL_CHUNK ?? 50));
    if (r.done) break;
    localChunks++;
  }
  const s6 = snap();
  if (process.env.UAEGTM_TRIP_LOG) writeFileSync(process.env.UAEGTM_TRIP_LOG, JSON.stringify([...tripLog].sort((a, b) => b[1] - a[1]), null, 1));

  const count = async (d: Db, sql: string) => (await d.prepare(sql).first<{ n: number }>())!.n;
  const contacts = await count(env.B2B_DB, "SELECT COUNT(*) AS n FROM contacts");
  const companies = await count(env.B2B_DB, "SELECT COUNT(*) AS n FROM companies");
  const businesses = await count(env.LOCAL_DB, "SELECT COUNT(*) AS n FROM locations");
  const links = await count(env.IDENTITY_DB, "SELECT COUNT(*) AS n FROM contact_links WHERE owner_type IN ('contact','company')");
  const points = await count(env.IDENTITY_DB, "SELECT COUNT(DISTINCT contact_point_id) AS n FROM contact_links WHERE owner_type IN ('contact','company')");
  const tags = await count(env.B2B_DB, "SELECT COUNT(*) AS n FROM tags");
  const stagedB2B = await count(env.B2B_DB, "SELECT COUNT(*) AS n FROM staged_records");
  // Bytes per table (dbstat isn't available in D1): measured as page counts of a VACUUMed copy is not
  // possible here either, so the database size D1 reports after the last write is used.
  const w = (x: Meter) => x.rowsWritten;
  const nb = step(s1, s2);
  const up = step(s3, s4);
  const nl = step(s5, s6);
  const report = {
    people: first.manifest.people,
    companies,
    contacts,
    businesses,
    contactPoints: points,
    links,
    tags,
    import: { writtenPerRow: +((w(step(s0, s1).b2b) + w(step(s0, s1).core)) / first.manifest.people).toFixed(1) },
    normalizeB2B: {
      writtenPerContact: { b2b: +(w(nb.b2b) / contacts).toFixed(1), identity: +(w(nb.identity) / contacts).toFixed(1), total: +((w(nb.b2b) + w(nb.identity) + w(nb.core)) / contacts).toFixed(1) },
      readPerContact: +((nb.b2b.rowsRead + nb.identity.rowsRead + nb.core.rowsRead) / contacts).toFixed(1),
      tripsPerChunk: +(nb.trips / (firstChunks + 1)).toFixed(1), // start and finish included
      chunkSize: 250,
      d1MsPerChunk: +((nb.b2b.d1Ms + nb.identity.d1Ms + nb.core.d1Ms) / Math.max(1, firstChunks)).toFixed(1),
      localRecordsPerSecond: Math.round(contacts / (nb.ms / 1000)),
    },
    reExport: { changedRows: later.manifest.titleChanges + later.manifest.jobChanges + 2 * later.manifest.recycledEmails, writtenTotal: w(up.b2b) + w(up.identity) + w(up.core), localMs: Math.round(up.ms) },
    normalizeLocal: {
      writtenPerBusiness: +((w(nl.local) + w(nl.identity) + w(nl.core)) / businesses).toFixed(1),
      tripsPerChunk: +(nl.trips / (localChunks + 1)).toFixed(1),
      chunkSize: Number(process.env.UAEGTM_LOCAL_CHUNK ?? 50),
      localRecordsPerSecond: Math.round(businesses / (nl.ms / 1000)),
    },
    searchRowsRead: searchReads,
    sizeBytes: { b2b: m.b2b.sizeAfter, identity: m.identity.sizeAfter, local: m.local.sizeAfter, stagedB2BRows: stagedB2B },
  };
  if (process.env.UAEGTM_B2B_COST_OUT) writeFileSync(process.env.UAEGTM_B2B_COST_OUT, JSON.stringify(report, null, 1));
  expect(contacts).toBe(first.manifest.people + later.manifest.recycledEmails);
  // Regression guards (C-53 §4). Target ~30 writes per record.
  expect(report.normalizeB2B.writtenPerContact.total).toBeLessThanOrEqual(30);
  expect(report.normalizeB2B.tripsPerChunk).toBeLessThanOrEqual(12);
  expect(report.normalizeLocal.writtenPerBusiness).toBeLessThanOrEqual(30);
  // Bounded search (C-51): no call reads more than ~50k rows.
  for (const v of Object.values(searchReads)) expect(v).toBeLessThanOrEqual(50_000);
}, 900_000);
