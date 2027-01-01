// Source read (C-164): re-reads the original files of local business imports from private R2 and, for
// every business they describe:
//   1. stores the row's columns as the file gave them (contact values left out) for exports;
//   2. adds the file's own category terms as categories (source-categories.ts) and links the business
//      to every one of them, the file's main "Category" as the primary one when it has none yet;
//   3. re-indexes businesses that are visible in search, so categories and email types (from the
//      main email's domain) show up in filters and counts.
//
// Staged copies of published records are deleted after publishing (storage plan A, C-51), so the
// original files are the only complete copy of these columns. Nothing is ever merged or un-hidden:
// a business is found by its own source record or by the link recorded when a later file joined it,
// and only businesses already visible are re-indexed (a suppressed one stays hidden).
//
// Runs slice by slice inside Workflow steps with a JSON cursor (like the privacy sweep, C-159) and
// stops at a write budget (C-50) so it can never run past the month's allowance unnoticed.

import type { Db, DbStatement } from "@/lib/db/types";
import { loadPlan } from "@/lib/imports/runs";
import { readRows, type PipelineBucket } from "@/lib/imports/pipeline";
import { transformRow } from "@/lib/imports/transform";
import { normalizeTerm } from "@/lib/reference/normalize";
import { sourceKey } from "@/lib/sources/key";
import { emailTypeFlag, flagsOf, termsOf, upsertStatements, versionBump } from "@/lib/search/local-index";
import { ensureSourceCategories, isCategoryTerm, retireJunkCategories } from "./source-categories";

const j = (v: unknown) => JSON.stringify(v);

/** Columns never stored: contact values (they reach an export only through a paid unlock) and the listing owner's personal name. */
export const CONTACT_COLUMNS = new Set([
  "phone", "international phone", "phone uri", "email 1", "email 2", "all emails", "phone (website 1)", "phone (website 2)", "whatsapp", "telegram", "skype", "owner name", "owner id",
]);
/** Import fields that hold contact values: a column mapped to one is never stored, whatever its header. */
const CONTACT_FIELDS = new Set(["business.email", "business.email_2", "business.emails_all", "business.phone", "business.phone_international", "business.whatsapp"]);
export const isStoredColumn = (header: string, target?: string) => !CONTACT_COLUMNS.has(header.trim().toLowerCase()) && !/\b(e-?mail|phone|mobile|whatsapp|telegram|skype)\b/i.test(header.replace(/phone (type|country)|is mobile|has (email|phone)/i, "")) && !(target && CONTACT_FIELDS.has(target));

export type SourceReadCursor = {
  jobs: string[];
  job: number;
  file: number;
  offset: number;
  /** Rows written so far (D1 meta), checked against the budget. */
  written: number;
  budget: number;
  stats: { rows: number; matched: number; notFound: number; categoriesLinked: number; reindexed: number; categoriesCreated: number };
  stopped?: string;
};

type Deps = { core: Db; local: Db; identity: Db; bucket: PipelineBucket };

/** The local import jobs to read (all completed ones, oldest first), or the ones named. */
export async function sourceReadBegin(core: Db, opts: { jobIds?: string[]; budget?: number } = {}): Promise<SourceReadCursor> {
  let jobs = opts.jobIds?.filter((x) => /^[0-9a-f-]{36}$/.test(x)) ?? [];
  if (!opts.jobIds) {
    const { results } = await core
      .prepare("SELECT j.id FROM import_jobs j JOIN data_sources s ON s.id = j.source_id WHERE s.product = 'local' AND j.status = 'completed' ORDER BY j.created_at, j.id")
      .all<{ id: string }>();
    jobs = results.map((r) => r.id);
  }
  return { jobs, job: 0, file: 0, offset: 0, written: 0, budget: opts.budget ?? 6_000_000, stats: { rows: 0, matched: 0, notFound: 0, categoriesLinked: 0, reindexed: 0, categoriesCreated: 0 } };
}

const changes = (rs: unknown[]) => rs.reduce<number>((n, r) => n + ((r as { meta?: { rows_written?: number; changes?: number } }).meta?.rows_written ?? (r as { meta?: { changes?: number } }).meta?.changes ?? 0), 0);

type Row = { key: string; columns: [string, string][]; terms: string[]; primary: string | null };

/** Finds each record's business: its own source record first, then a later file's recorded link. */
async function locate(deps: Deps, sk: string, keys: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!keys.length) return out;
  const { results } = await deps.local
    .prepare("SELECT id, origin_record_key AS k FROM locations WHERE origin_source_id = ? AND origin_record_key IN (SELECT value FROM json_each(?))")
    .bind(sk, j(keys))
    .all<{ id: string; k: string }>();
  for (const r of results) out.set(r.k, r.id);
  const missing = keys.filter((k) => !out.has(k));
  if (missing.length) {
    const { results: links } = await deps.identity
      .prepare("SELECT source_record_key AS k, entity_ref AS ref FROM entity_links WHERE entity_type = 'location' AND source_id = ? AND source_record_key IN (SELECT value FROM json_each(?))")
      .bind(sk, j(missing))
      .all<{ k: string; ref: string }>();
    for (const l of links) if (l.ref.startsWith("local:")) out.set(l.k, l.ref.slice("local:".length));
  }
  return out;
}

/** Search documents for businesses visible now, built exactly like publishing does (plus email type). */
async function reindex(deps: Deps, ids: string[], at: string): Promise<DbStatement[]> {
  if (!ids.length) return [];
  const { results: locs } = await deps.local
    .prepare(
      `SELECT l.id, l.name, l.rating, l.reviews_count, l.emirate_code, l.place_id, l.business_status, l.website,
              (SELECT node_id FROM location_categories c WHERE c.location_id = l.id AND c.is_primary = 1) AS primary_node,
              (SELECT json_group_array(node_id) FROM location_categories c WHERE c.location_id = l.id) AS nodes,
              (SELECT json_group_array(DISTINCT COALESCE(json_extract(value, '$[0]'), json_extract(value, '$.n'))) FROM json_each(COALESCE(l.socials, '[]'))) AS networks
       FROM locations l JOIN search_local s ON s.location_id = l.id
       WHERE l.id IN (SELECT value FROM json_each(?)) AND s.visible = 1 AND l.publish_status = 'published' AND l.duplicate_of IS NULL`,
    )
    .bind(j(ids))
    .all<{ id: string; name: string; rating: number | null; reviews_count: number | null; emirate_code: string | null; place_id: string | null; business_status: string; website: string | null; primary_node: string | null; nodes: string; networks: string }>();
  if (!locs.length) return [];
  const { results: kinds } = await deps.identity
    .prepare("SELECT l.owner_ref, c.kind, MIN(CASE WHEN l.role = 'main' THEN c.email_domain END) AS email_domain FROM contact_links l JOIN contact_points c ON c.id = l.contact_point_id WHERE l.owner_ref IN (SELECT value FROM json_each(?)) AND c.value_enc <> '' GROUP BY l.owner_ref, c.kind")
    .bind(j(locs.map((l) => `local:${l.id}`)))
    .all<{ owner_ref: string; kind: string; email_domain: string | null }>();
  const has = new Set(kinds.map((k) => `${k.owner_ref}|${k.kind}`));
  const emailType = new Map(kinds.filter((k) => k.kind === "email").map((k) => [k.owner_ref, emailTypeFlag(k.email_domain)]));
  const out: DbStatement[] = [];
  for (const l of locs) {
    const ref = `local:${l.id}`;
    const et = emailType.get(ref);
    const present = [...(JSON.parse(l.networks) as (string | null)[]).filter((x): x is string => !!x), ...(["email", "phone", "whatsapp"] as const).filter((k) => has.has(`${ref}|${k}`)), ...(l.website ? ["website"] : []), ...(et ? [et] : [])];
    out.push(
      ...(await upsertStatements(
        deps.local,
        { locationId: l.id, name: l.name, emirateCode: l.emirate_code, placeId: l.place_id, primaryNodeId: l.primary_node, nodeIds: JSON.parse(l.nodes) as string[], flags: flagsOf(present), businessStatus: l.business_status ?? "unknown", terms: termsOf(l.name), rating: l.rating, reviews: l.reviews_count },
        at,
      )),
    );
  }
  return out;
}

/** Applies one page of rows of one source: stored columns, categories, index. Returns rows written. */
export async function applyRows(deps: Deps, sourceId: string, rows: Row[], stats: SourceReadCursor["stats"]): Promise<number> {
  const sk = sourceKey(sourceId);
  const at = new Date().toISOString();
  const before = (await deps.core.prepare("SELECT COUNT(*) AS n FROM taxonomy_nodes").first<{ n: number }>())?.n ?? 0;
  const idx = await ensureSourceCategories(deps.core, rows.flatMap((r) => r.terms));
  stats.categoriesCreated += ((await deps.core.prepare("SELECT COUNT(*) AS n FROM taxonomy_nodes").first<{ n: number }>())?.n ?? 0) - before;
  const where = await locate(deps, sk, rows.map((r) => r.key));
  const store: unknown[][] = [];
  const links: unknown[][] = [];
  // One primary per business per page (two in one statement would break the one-primary index).
  const primaries = new Map<string, string>();
  const touched = new Set<string>();
  for (const r of rows) {
    const loc = where.get(r.key);
    if (!loc) {
      stats.notFound++;
      continue;
    }
    stats.matched++;
    touched.add(loc);
    store.push([loc, j(r.columns)]);
    const node = (t: string) => {
      const m = idx.get(normalizeTerm(t));
      return m?.action === "map" ? m.nodeId : null;
    };
    for (const t of r.terms) {
      const n = node(t);
      if (n) links.push([loc, n, t.slice(0, 200)]);
    }
    const p = r.primary ? node(r.primary) : null;
    if (p && !primaries.has(loc)) primaries.set(loc, p);
  }
  const stmts: DbStatement[] = [];
  if (store.length)
    stmts.push(
      deps.local
        .prepare("INSERT INTO location_source_rows (location_id, source_id, columns, updated_at) SELECT value->>0, ?2, value->>1, ?3 FROM json_each(?1) WHERE true ON CONFLICT (location_id, source_id) DO UPDATE SET columns = excluded.columns, updated_at = excluded.updated_at WHERE location_source_rows.columns <> excluded.columns")
        .bind(j(store), sk, at),
    );
  if (links.length)
    stmts.push(
      deps.local
        .prepare("INSERT INTO location_categories (location_id, node_id, is_primary, source_term) SELECT value->>0, value->>1, 0, value->>2 FROM json_each(?) WHERE true ON CONFLICT DO NOTHING")
        .bind(j(links)),
    );
  // A primary category only where the business has none yet (an admin's or an earlier file's choice stays).
  if (primaries.size)
    stmts.push(
      deps.local
        .prepare(
          `UPDATE location_categories SET is_primary = 1 WHERE (location_id, node_id) IN (SELECT value->>0, value->>1 FROM json_each(?1))
           AND NOT EXISTS (SELECT 1 FROM location_categories p WHERE p.location_id = location_categories.location_id AND p.is_primary = 1)`,
        )
        .bind(j([...primaries])),
    );
  let written = 0;
  if (stmts.length) written += changes(await deps.local.batch(stmts));
  stats.categoriesLinked += links.length;
  const idx2 = await reindex(deps, [...touched], at);
  if (idx2.length) {
    for (let i = 0; i < idx2.length; i += 500) written += changes(await deps.local.batch([...idx2.slice(i, i + 500), versionBump(deps.local)]));
    stats.reindexed += idx2.length / 5;
  }
  return written;
}

/** Clean-up before a run: junk categories made earlier lose their links; their businesses are re-indexed. */
export async function sourceReadCleanup(deps: Deps): Promise<number> {
  const ids = await retireJunkCategories(deps.core, deps.local);
  const at = new Date().toISOString();
  for (let i = 0; i < ids.length; i += 200) {
    const st = await reindex(deps, ids.slice(i, i + 200), at);
    for (let k = 0; k < st.length; k += 500) await deps.local.batch([...st.slice(k, k + 500), versionBump(deps.local)]);
  }
  return ids.length;
}

/** One slice: reads chunks of the current file until the time budget, then returns the cursor. */
export async function sourceReadStep(deps: Deps, cursor: SourceReadCursor, budgetMs = 240_000): Promise<{ cursor: SourceReadCursor; done: boolean }> {
  const c: SourceReadCursor = structuredClone(cursor);
  const started = Date.now();
  while (c.job < c.jobs.length) {
    if (c.written >= c.budget) {
      c.stopped = `Stopped at the write budget (${c.budget.toLocaleString("en-US")} rows).`;
      return { cursor: c, done: true };
    }
    const plan = await loadPlan(deps.core, c.jobs[c.job], "import");
    const file = plan.files[c.file];
    if (!file) {
      c.job++;
      c.file = 0;
      c.offset = 0;
      continue;
    }
    const read = await readRows(deps.bucket, file, c.offset, file.delimiter ?? ",");
    let rows = read.rows;
    if (c.offset === 0) rows = rows.slice(1); // header row
    const page: Row[] = [];
    for (const r of rows) {
      const t = transformRow("local", file.mapping, r, { synthetic: !!plan.synthetic });
      if (!t || !t.ok) continue;
      c.stats.rows++;
      const columns: [string, string][] = [];
      file.headers.forEach((h, i) => {
        const v = (r[i] ?? "").trim();
        const m = file.mapping.columns[i];
        if (v && isStoredColumn(h, m?.action === "map" ? m.target : undefined)) columns.push([h, v.slice(0, 4000)]);
      });
      const str = (k: string) => (typeof t.fields[k] === "string" && t.fields[k] ? (t.fields[k] as string) : null);
      const list = Array.isArray(t.fields["business.categories"]) ? (t.fields["business.categories"] as unknown[]).filter((x): x is string => typeof x === "string") : [];
      const terms = [...new Set([str("business.category"), str("business.secondary_category"), ...list].filter((x): x is string => !!x && isCategoryTerm(x)))].slice(0, 20);
      page.push({ key: t.key, columns, terms, primary: str("business.category") });
    }
    for (let i = 0; i < page.length; i += 200) c.written += await applyRows(deps, plan.sourceId, page.slice(i, i + 200), c.stats);
    if (read.done) {
      c.file++;
      c.offset = 0;
    } else c.offset = read.nextOffset;
    if (Date.now() - started > budgetMs) return { cursor: c, done: false };
  }
  return { cursor: c, done: true };
}
