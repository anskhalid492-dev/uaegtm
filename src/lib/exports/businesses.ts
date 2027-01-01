// Local business exports (C-163, C-164): every column of the business's original file, in the file's
// order, plus UAEGTM's own category and place. Email and phone are added by the export service from the
// contact-point unlocks (charged like a reveal); this file builds the record columns. A business is exported only while it is published, visible in search and
// not suppressed; real-data records are refused before the legal review (C-49 / L3).

import type { Db } from "@/lib/db/types";
import { checkSubjects, type PrivacyCtx } from "@/lib/privacy/suppression";
import { sourceRefForms } from "@/lib/sources/key";
import type { Owner } from "@/lib/b2b/reveals";
import { REAL_DATA_PROCESSING_APPROVED } from "@/lib/normalize/batch";
import { decodeHours, decodeSocials, type StoredHours } from "@/lib/normalize/compact";
const STATUS: Record<string, string | null> = { operational: "Open", temporarily_closed: "Temporarily closed", permanently_closed: "Permanently closed", unknown: null };
const DAYS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * The columns of the local business files (C-164), in their order, without contact values (those follow
 * as charged Email / Phone columns) and without the listing owner's personal name. Every file we
 * import has this layout; a value comes from the business's stored source row.
 */
export const SOURCE_HEADERS = ["Name", "Full Address", "Street Address", "Neighborhood", "City", "Zip", "Municipality", "State", "Country", "Phone Type", "Is Mobile", "Phone Country", "Website", "Clean Website URL", "Domain", "About Page", "Contact Page", "Team Page", "Facebook", "Instagram", "LinkedIn", "Twitter", "YouTube", "TikTok", "Pinterest", "Snapchat", "Meta Description", "Meta Keywords", "Facebook Pixel ID", "GTM Container ID", "Has Email", "Category", "Second Category", "All Categories", "Google Category IDs", "Claimed", "Average Rating", "Reviews Count", "Review URL", "Business Status", "Open Now", "Hours", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "Latitude", "Longitude", "Coordinates", "Timezone", "Place ID", "GMB URL", "CID", "KGMID", "Google Feature ID", "Google Knowledge URL", "Logo URL", "Main Photo URL", "Photos Page URL", "Favicon URL", "Result Type", "Language", "Locale", "Has Website", "Has Phone", "Has Hours", "Has Reviews"];

/** Record columns of a local business export (the contact columns follow). */
export const BUSINESS_HEADERS = ["UAEGTM ID", ...SOURCE_HEADERS, "UAEGTM category", "UAEGTM categories", "UAEGTM emirate", "UAEGTM area"];

/** "Mon 09:00-22:00; Tue 24 hours; Sun closed": one entry per stored interval, in day order. */
export function hoursText(hours: StoredHours[]): string | null {
  if (!hours.length) return null;
  return [...hours]
    .sort((a, b) => a.weekday - b.weekday)
    .map((h) => `${DAYS[h.weekday] ?? h.weekday} ${h.is24h ? "24 hours" : h.closed ? "closed" : h.opens && h.closes ? `${h.opens}-${h.closes}` : "open"}`)
    .join("; ");
}

const j = (v: unknown) => JSON.stringify(v);
export type Cell = string | number | null;
type Deps = { core: Db; local?: Db; privacy: PrivacyCtx };

const ids = (refs: string[]) => refs.filter((r) => r.startsWith("local:loc_")).map((r) => r.slice("local:".length));

/** Which businesses are exportable now. Unknown or hidden ones come back unavailable. */
export async function businessOwners(deps: Deps, refs: string[]): Promise<Map<string, Owner>> {
  const out = new Map<string, Owner>(refs.map((r) => [r, { ref: r, available: false, real: true, subject: {} }]));
  if (!deps.local || !refs.length) return out;
  const { results } = await deps.local
    .prepare(
      `SELECT l.id, l.origin_source_id || ':' || l.origin_record_key AS sr, l.batch_id FROM locations l JOIN search_local s ON s.location_id = l.id
       WHERE l.id IN (SELECT value FROM json_each(?)) AND l.publish_status = 'published' AND s.visible = 1`,
    )
    .bind(j(ids(refs)))
    .all<{ id: string; sr: string; batch_id: string }>();
  if (!results.length) return out;
  // Real or synthetic, from the source of the batch that created the record.
  const batches = [...new Set(results.map((r) => r.batch_id))];
  const { results: bs } = await deps.local.prepare("SELECT batch_id, source_id FROM normalize_batches WHERE batch_id IN (SELECT value FROM json_each(?))").bind(j(batches)).all<{ batch_id: string; source_id: string }>();
  const { results: srcs } = bs.length ? await deps.core.prepare("SELECT id, data_kind FROM data_sources WHERE id IN (SELECT value FROM json_each(?))").bind(j(bs.map((b) => b.source_id))).all<{ id: string; data_kind: string }>() : { results: [] };
  const kindOf = new Map(srcs.map((s) => [s.id, s.data_kind]));
  const sourceOf = new Map(bs.map((b) => [b.batch_id, b.source_id]));
  // Suppression (ADR-0008): a removed business is never exported, even if search hasn't caught up yet.
  const forms = await sourceRefForms(deps.core, results.map((r) => r.sr));
  const blocked = await checkSubjects(deps.privacy, new Map(results.map((r, i) => [`local:${r.id}`, { sourceRecords: forms[i] }])));
  for (const r of results) {
    const ref = `local:${r.id}`;
    if (blocked.get(ref) === "all") continue;
    out.set(ref, { ref, available: true, real: kindOf.get(sourceOf.get(r.batch_id) ?? "") !== "synthetic", subject: {} });
  }
  return out;
}

/** Name order, ties broken by the export's seed (C-56 §9.5). */
export async function orderedBusinesses(local: Db, refs: string[], seed: number): Promise<string[]> {
  const { results } = await local.prepare("SELECT id, name FROM locations WHERE id IN (SELECT value FROM json_each(?))").bind(j(ids(refs))).all<{ id: string; name: string }>();
  const tie = (id: string) => {
    let h = 0x811c9dc5 ^ seed;
    for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x01000193);
    return h >>> 0;
  };
  return results.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || tie(a.id) - tie(b.id)).map((r) => r.id);
}

/**
 * One batch of business rows, in the export's order; businesses unavailable now are left out.
 * Category and area names come from the core reference tables (never hardcoded).
 */
export async function businessRows(deps: Deps, batch: string[], emirates: Map<string, string>): Promise<{ rows: Cell[][]; left: number }> {
  const own = await businessOwners(deps, batch.map((id) => `local:${id}`));
  const keep = batch.filter((id) => {
    const o = own.get(`local:${id}`);
    return o?.available && (!o.real || REAL_DATA_PROCESSING_APPROVED);
  });
  if (!keep.length || !deps.local) return { rows: [], left: batch.length };
  type Row = { id: string; name: string; emirate_code: string | null; place_id: string | null; website: string | null; domain: string | null; address: string | null; business_status: string; rating: number | null; reviews_count: number | null; hours: string | null; socials: string | null; lat: number | null; lng: number | null; description: string | null; primary_node_id: string | null };
  const [{ results }, { results: extra }] = await Promise.all([
    deps.local
      .prepare("SELECT l.id, l.name, l.emirate_code, l.place_id, l.website, l.domain, l.address, l.business_status, l.rating, l.reviews_count, l.hours, l.socials, l.lat, l.lng, l.description, s.primary_node_id FROM locations l JOIN search_local s ON s.location_id = l.id WHERE l.id IN (SELECT value FROM json_each(?))")
      .bind(j(keep))
      .all<Row>(),
    deps.local.prepare("SELECT location_id, node_id FROM location_categories WHERE is_primary = 0 AND location_id IN (SELECT value FROM json_each(?)) ORDER BY location_id, node_id").bind(j(keep)).all<{ location_id: string; node_id: string }>(),
  ]);
  const places = [...new Set(results.map((r) => r.place_id).filter((x): x is string => !!x))];
  const nodes = [...new Set([...results.map((r) => r.primary_node_id), ...extra.map((e) => e.node_id)].filter((x): x is string => !!x))];
  const [{ results: ps }, { results: ns }] = await Promise.all([
    places.length ? deps.core.prepare("SELECT id, name_en FROM geo_places WHERE id IN (SELECT value FROM json_each(?))").bind(j(places)).all<{ id: string; name_en: string }>() : Promise.resolve({ results: [] as { id: string; name_en: string }[] }),
    nodes.length ? deps.core.prepare("SELECT id, name_en FROM taxonomy_nodes WHERE id IN (SELECT value FROM json_each(?))").bind(j(nodes)).all<{ id: string; name_en: string }>() : Promise.resolve({ results: [] as { id: string; name_en: string }[] }),
  ]);
  const place = new Map(ps.map((p) => [p.id, p.name_en]));
  const node = new Map(ns.map((n) => [n.id, n.name_en]));
  const others = new Map<string, string[]>();
  for (const e of extra) {
    const n = node.get(e.node_id);
    if (n) others.set(e.location_id, [...(others.get(e.location_id) ?? []), n]);
  }
  // The newest stored source row of each business (a business found in several files keeps each).
  const { results: srcRows } = await deps.local
    .prepare("SELECT location_id, columns FROM location_source_rows WHERE location_id IN (SELECT value FROM json_each(?)) ORDER BY updated_at")
    .bind(j(keep))
    .all<{ location_id: string; columns: string }>();
  const source = new Map<string, Map<string, string>>();
  for (const r of srcRows) source.set(r.location_id, new Map(JSON.parse(r.columns) as [string, string][]));
  const byId = new Map(results.map((r) => [r.id, r]));
  const rows: Cell[][] = [];
  for (const id of batch) {
    const r = byId.get(id);
    if (!r) continue;
    const socials = decodeSocials(r.socials);
    const social = (n: string) => socials.find((x) => x.network === n)?.url ?? null;
    // Before a business's file was read again, what we hold fills the same columns.
    const held: Record<string, Cell> = {
      Name: r.name,
      "Full Address": r.address,
      Website: r.website,
      Domain: r.domain,
      Facebook: social("facebook"),
      Instagram: social("instagram"),
      LinkedIn: social("linkedin"),
      Twitter: social("x"),
      YouTube: social("youtube"),
      TikTok: social("tiktok"),
      Pinterest: social("pinterest"),
      Snapchat: social("snapchat"),
      "Meta Description": r.description,
      "Average Rating": r.rating,
      "Reviews Count": r.reviews_count,
      "Business Status": STATUS[r.business_status] ?? null,
      Hours: hoursText(decodeHours(r.hours)),
      Latitude: r.lat,
      Longitude: r.lng,
      Timezone: "Asia/Dubai",
    };
    const src = source.get(id);
    const cats = [r.primary_node_id ? node.get(r.primary_node_id) : null, ...(others.get(id) ?? [])].filter((x): x is string => !!x);
    rows.push([
      id,
      ...SOURCE_HEADERS.map((h) => src?.get(h) ?? held[h] ?? null),
      r.primary_node_id ? (node.get(r.primary_node_id) ?? null) : null,
      [...new Set(cats)].join(" | ") || null,
      r.emirate_code ? (emirates.get(r.emirate_code) ?? r.emirate_code) : null,
      r.place_id ? (place.get(r.place_id) ?? null) : null,
    ]);
  }
  return { rows, left: batch.length - rows.length };
}
