// Writes the Local Business search index (migrations local/0006–0008). Shared by Publish and the Phase 3.2
// benchmark loader, so the benchmark measures exactly what production will write.
//
// Cost rules (C-50): a business whose indexed content is unchanged writes nothing on re-publish
// (index_hash), and keywords are stored once per word per business.

import type { Db, DbStatement } from "@/lib/db/types";
import { normalizeName } from "@/lib/reference/normalize";

/** Yes/no facts packed into one integer (bit order is fixed: never reorder, only append). */
export const FLAG_BITS = {
  website: 1,
  email: 2,
  phone: 4,
  whatsapp: 8,
  instagram: 16,
  facebook: 32,
  linkedin: 64,
  x: 128,
  youtube: 256,
  tiktok: 512,
  pinterest: 1024,
  snapchat: 2048,
  telegram: 4096,
  // Type of the business's main email (C-164), from its domain only (never the address itself).
  email_company: 8192,
  email_gmail: 16384,
  email_yahoo: 32768,
  email_outlook: 65536,
  email_icloud: 131072,
  email_free: 262144,
} as const;
export type Flag = keyof typeof FLAG_BITS;
export const FLAGS = Object.keys(FLAG_BITS) as Flag[];

/** Free email providers by domain; any other domain counts as a company email (C-164). */
const EMAIL_PROVIDERS: Record<string, Flag> = {
  "gmail.com": "email_gmail", "googlemail.com": "email_gmail",
  "yahoo.com": "email_yahoo", "ymail.com": "email_yahoo", "rocketmail.com": "email_yahoo", "yahoo.co.uk": "email_yahoo", "yahoo.co.in": "email_yahoo", "yahoo.in": "email_yahoo", "yahoo.fr": "email_yahoo",
  "outlook.com": "email_outlook", "hotmail.com": "email_outlook", "live.com": "email_outlook", "msn.com": "email_outlook", "hotmail.co.uk": "email_outlook", "outlook.sa": "email_outlook", "live.co.uk": "email_outlook",
  "icloud.com": "email_icloud", "me.com": "email_icloud", "mac.com": "email_icloud",
};
const OTHER_FREE = new Set(["aol.com", "gmx.com", "gmx.net", "mail.com", "zoho.com", "zohomail.com", "yandex.com", "yandex.ru", "mail.ru", "proton.me", "protonmail.com", "rediffmail.com", "qq.com", "163.com", "126.com", "inbox.com", "email.com", "emirates.net.ae", "eim.ae"]);
export const EMAIL_TYPE_FLAGS = ["email_company", "email_gmail", "email_yahoo", "email_outlook", "email_icloud", "email_free"] as const satisfies readonly Flag[];
/** The email-type flag for a main email's domain, or null when there is no email. */
export function emailTypeFlag(domain: string | null | undefined): Flag | null {
  const d = (domain ?? "").trim().toLowerCase();
  if (!d) return null;
  return EMAIL_PROVIDERS[d] ?? (OTHER_FREE.has(d) ? "email_free" : "email_company");
}

export function flagsOf(present: Iterable<string>): number {
  let f = 0;
  for (const p of present) f |= FLAG_BITS[p as Flag] ?? 0;
  return f;
}

export const MAX_TERMS = 24;
/** Joining words that would match almost everything; "al" stays (it is part of most Arabic names). */
const STOP = new Set(["and", "of", "the", "for", "in", "at", "و", "في"]);

/**
 * Keywords for one business: the words of its name (plus `extra`, e.g. a second-language name).
 * Category words are matched at query time from the taxonomy (category-words.ts), not stored here.
 */
/** Whether a normalised word is kept as a keyword (the same rule for the index and for queries). */
export const isTerm = (w: string) => !!w && !STOP.has(w) && (w.length >= 2 || /\d/.test(w));

export function termsOf(name: string, extra: string[] = []): string[] {
  const out = new Set<string>();
  const add = (s: string) => {
    for (const w of s.split(" ")) if (isTerm(w) && out.size < MAX_TERMS) out.add(w);
  };
  add(normalizeName(name));
  for (const c of extra) add(normalizeName(c));
  return [...out];
}

export type IndexDoc = {
  locationId: string;
  name: string;
  emirateCode: string | null;
  placeId: string | null;
  primaryNodeId: string | null;
  nodeIds: string[];
  flags: number;
  businessStatus: string;
  terms: string[];
  /** Average rating (0–5) and review count as the source states them; null when not on file. */
  rating?: number | null;
  reviews?: number | null;
};

async function hashOf(d: IndexDoc): Promise<string> {
  // Rating and reviews join the hash only when on file, so earlier documents keep their hash.
  const extra = d.rating != null || d.reviews != null ? [d.rating ?? null, d.reviews ?? null] : [];
  const body = JSON.stringify([d.name, d.emirateCode, d.placeId, d.primaryNodeId, [...d.nodeIds].sort(), d.flags, d.businessStatus, [...d.terms].sort(), ...extra]);
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)));
  return [...h.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// Old keywords/categories of a doc, found through the lists stored on its row (and its old sort key):
// primary-key deletes, never a scan of the keyword table. Keywords are stored in name order
// (term, sort_key, doc; migration local/0008) so a keyword search reads only the page it shows.
const OLD_TERMS = (cond: string) => `DELETE FROM search_local_words WHERE (term, sort_key, doc) IN (SELECT j.value, s.sort_key, s.doc FROM search_local s, json_each(s.terms) j WHERE ${cond})`;
const OLD_NODES = (cond: string) => `DELETE FROM search_local_categories WHERE (node_id, sort_key, doc) IN (SELECT j.value, s.sort_key, s.doc FROM search_local s, json_each(s.nodes) j WHERE ${cond})`;

/**
 * Statements that make one business visible in search with exactly this content. Run them in one
 * batch (atomic in one database), together with versionBump(). Unchanged content: the deletes match nothing, the upsert's WHERE
 * skips the update, and INSERT OR IGNORE finds every keyword already there, so nothing is written.
 */
export async function upsertStatements(db: Db, d: IndexDoc, at: string): Promise<DbStatement[]> {
  const hash = await hashOf(d);
  const terms = JSON.stringify([...new Set(d.terms)]);
  const nodes = JSON.stringify([...new Set(d.nodeIds)]);
  const changed = "s.location_id = ? AND (s.index_hash <> ? OR s.visible = 0)";
  return [
    db.prepare(OLD_TERMS(changed)).bind(d.locationId, hash),
    db.prepare(OLD_NODES(changed)).bind(d.locationId, hash),
    db
      .prepare(
        `INSERT INTO search_local (location_id, name, sort_key, emirate_code, place_id, primary_node_id, flags, business_status, index_hash, terms, nodes, visible, updated_at, rating, reviews)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
         ON CONFLICT (location_id) DO UPDATE SET name = excluded.name, sort_key = excluded.sort_key, emirate_code = excluded.emirate_code, place_id = excluded.place_id,
           primary_node_id = excluded.primary_node_id, flags = excluded.flags, business_status = excluded.business_status, index_hash = excluded.index_hash, rating = excluded.rating, reviews = excluded.reviews,
           terms = excluded.terms, nodes = excluded.nodes, visible = 1, updated_at = excluded.updated_at
         WHERE search_local.index_hash <> excluded.index_hash OR search_local.visible = 0`,
      )
      .bind(d.locationId, d.name, normalizeName(d.name) || d.name.toLowerCase(), d.emirateCode, d.placeId, d.primaryNodeId, d.flags, d.businessStatus, hash, terms, nodes, at, d.rating ?? null, d.reviews ?? null),
    db.prepare("INSERT OR IGNORE INTO search_local_categories (node_id, sort_key, doc) SELECT j.value, s.sort_key, s.doc FROM search_local s, json_each(?) j WHERE s.location_id = ?").bind(nodes, d.locationId),
    db.prepare("INSERT OR IGNORE INTO search_local_words (term, sort_key, doc) SELECT j.value, s.sort_key, s.doc FROM search_local s, json_each(?) j WHERE s.location_id = ?").bind(terms, d.locationId),
  ];
}

/** Removes businesses from the index completely (duplicates, withdrawn, deleted drafts). `ids` is a JSON array. */
export function removeStatements(db: Db, idsJson: string): DbStatement[] {
  const cond = "s.location_id IN (SELECT value FROM json_each(?))";
  return [db.prepare(OLD_TERMS(cond)).bind(idsJson), db.prepare(OLD_NODES(cond)).bind(idsJson), db.prepare("DELETE FROM search_local WHERE location_id IN (SELECT value FROM json_each(?))").bind(idsJson)];
}

/**
 * Marks the index as changed. Add it once to every batch that writes the index (it is one row write
 * per batch, not per business): precomputed counts are only used while the version they were
 * computed at is still current (local-counts.ts).
 */
export function versionBump(db: Db): DbStatement {
  return db.prepare("UPDATE search_local_state SET version = version + 1 WHERE id = 1");
}

/** Hides a business from every result at once (suppression, lost identity). Keeps its rows for a later re-publish. */
export function hideStatement(db: Db, locationId: string, at: string): DbStatement {
  return db.prepare("UPDATE search_local SET visible = 0, updated_at = ? WHERE location_id = ? AND visible = 1").bind(at, locationId);
}
