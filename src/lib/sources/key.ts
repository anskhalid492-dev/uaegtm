// Compact source keys (storage plan D, founder approval 2026-12-16; ADR-0009 §6).
//
// The product and identity databases store a data source as the first 8 characters of its id
// instead of the full 36-character UUID: on every business, provenance row, organisation and link.
// The key is unique across sources (enforced in core: unique index on substr(id, 1, 8), and checked
// when a source is created), and it is derived from the id, so a migration converts existing rows
// in plain SQL without reading another database. Location and organisation ids are still derived
// from the full source id, so customer-facing record ids don't change.
//
// The full id is needed where records meet the suppression registry (source_record refs) and for
// display: expandSourceRefs() / sourceIdByKey() look it up from core (cached briefly per isolate).

import type { Db } from "@/lib/db/types";

export const SOURCE_KEY_LENGTH = 8;
export const sourceKey = (sourceId: string) =>
  sourceId.slice(0, SOURCE_KEY_LENGTH);

let cache: { core: Db; at: number; map: Map<string, string> } | null = null;
async function load(core: Db, force = false): Promise<Map<string, string>> {
  if (!force && cache && cache.core === core && Date.now() - cache.at < 300_000)
    return cache.map;
  const { results } = await core
    .prepare("SELECT id FROM data_sources")
    .all<{ id: string }>();
  const map = new Map(results.map((r) => [sourceKey(r.id), r.id]));
  cache = { core, at: Date.now(), map };
  return map;
}

/** Full source id for a stored key (a full id passes through). Null if no such source exists. */
export async function sourceIdByKey(
  core: Db,
  key: string,
): Promise<string | null> {
  if (key.length > SOURCE_KEY_LENGTH) return key;
  return (
    (await load(core)).get(key) ?? (await load(core, true)).get(key) ?? null
  );
}

/**
 * "key:record" refs as stored (search rows, business rows) → "fullId:record" as the suppression
 * registry holds them. An unknown key is kept as it is (the check then can't match it, and the
 * caller's other checks still apply); full ids pass through unchanged.
 */
export async function expandSourceRefs(
  core: Db,
  refs: string[],
): Promise<string[]> {
  const out: string[] = [];
  for (const r of refs) {
    const i = r.indexOf(":");
    const key = i > 0 ? r.slice(0, i) : r;
    const id =
      key.length <= SOURCE_KEY_LENGTH ? await sourceIdByKey(core, key) : key;
    out.push(id && i > 0 ? `${id}${r.slice(i)}` : r);
  }
  return out;
}

/**
 * Both forms of each "source:record" ref, for suppression checks: a removal may have been registered
 * with the full source id (from the source file) or with the compact key (from a business row), and
 * either must match. Unknown keys stay in their stored form only.
 */
export async function sourceRefForms(
  core: Db,
  refs: string[],
): Promise<string[][]> {
  const full = await expandSourceRefs(core, refs);
  return refs.map((r, i) => {
    const c = r.indexOf(":");
    const short = c > 0 ? `${sourceKey(r.slice(0, c))}${r.slice(c)}` : r;
    return [...new Set([r, full[i], short])];
  });
}

/** For tests. */
export function resetSourceKeys() {
  cache = null;
}
