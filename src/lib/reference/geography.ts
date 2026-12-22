// UAE geographic reference (Phase 3.0): places inside the seven emirates, their aliases, and the
// reference sources they came from. Edited in Admin → Geographic management; nothing is hardcoded.
// Places are added by an admin or imported from a recorded, licensed source; never guessed.

import { auditStatement } from "@/lib/audit/log";
import { newId, nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { isArabic, nameParts, normalizeName } from "./normalize";

export const PLACE_KINDS = ["city", "municipality", "district", "community", "area", "neighbourhood", "free_zone", "industrial_area"] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];
export const KIND_LABEL: Record<PlaceKind, string> = { city: "City", municipality: "Municipality", district: "District", community: "Community", area: "Area", neighbourhood: "Neighbourhood", free_zone: "Free zone", industrial_area: "Industrial area" };
export const EMIRATE_CODES = ["AE-AZ", "AE-DU", "AE-SH", "AE-AJ", "AE-UQ", "AE-RK", "AE-FU"] as const;

export type Actor = { email: string; ip?: string | null };
export type Fail = { ok: false; status: number; error: string };
const fail = (status: number, error: string): Fail => ({ ok: false, status, error });

export type Place = {
  id: string;
  emirateCode: string;
  parentId: string | null;
  kind: PlaceKind;
  nameEn: string;
  nameAr: string | null;
  externalCode: string | null;
  lat: number | null;
  lng: number | null;
  sourceId: string | null;
  sourceName: string | null;
  status: "active" | "inactive";
  version: number;
  aliases: number;
  updatedAt: string;
};

type PlaceRow = {
  id: string; emirate_code: string; parent_id: string | null; kind: PlaceKind; name_en: string; name_ar: string | null; external_code: string | null;
  lat: number | null; lng: number | null; source_id: string | null; source_name: string | null; status: "active" | "inactive"; version: number; aliases: number; updated_at: string;
};
const fromRow = (r: PlaceRow): Place => ({
  id: r.id, emirateCode: r.emirate_code, parentId: r.parent_id, kind: r.kind, nameEn: r.name_en, nameAr: r.name_ar, externalCode: r.external_code,
  lat: r.lat, lng: r.lng, sourceId: r.source_id, sourceName: r.source_name, status: r.status, version: r.version, aliases: r.aliases, updatedAt: r.updated_at,
});

export async function listPlaces(core: Db): Promise<Place[]> {
  const { results } = await core
    .prepare(
      `SELECT p.*, s.name AS source_name, (SELECT COUNT(*) FROM geo_aliases a WHERE a.place_id = p.id) AS aliases
         FROM geo_places p LEFT JOIN reference_sources s ON s.id = p.source_id
        ORDER BY p.emirate_code, p.kind, p.name_en COLLATE NOCASE`,
    )
    .all<PlaceRow>();
  return results.map(fromRow);
}

export type Alias = { id: string; placeId: string; alias: string; language: "en" | "ar" | "other"; origin: string; createdAt: string; createdBy: string };

export async function listAliases(core: Db): Promise<Alias[]> {
  const { results } = await core
    .prepare("SELECT id, place_id, alias, language, origin, created_at, created_by FROM geo_aliases ORDER BY alias COLLATE NOCASE")
    .all<{ id: string; place_id: string; alias: string; language: Alias["language"]; origin: string; created_at: string; created_by: string }>();
  return results.map((r) => ({ id: r.id, placeId: r.place_id, alias: r.alias, language: r.language, origin: r.origin, createdAt: r.created_at, createdBy: r.created_by }));
}

export type ReferenceSource = { id: string; name: string; publisher: string | null; url: string | null; licence: string; retrievedOn: string | null; notes: string | null };

export async function listReferenceSources(core: Db): Promise<ReferenceSource[]> {
  const { results } = await core.prepare("SELECT * FROM reference_sources ORDER BY created_at DESC").all<{ id: string; name: string; publisher: string | null; url: string | null; licence: string; retrieved_on: string | null; notes: string | null }>();
  return results.map((r) => ({ id: r.id, name: r.name, publisher: r.publisher, url: r.url, licence: r.licence, retrievedOn: r.retrieved_on, notes: r.notes }));
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const optStr = (v: unknown, max: number) => {
  const s = str(v, max);
  return s ? s : null;
};
function optNum(v: unknown): number | null | "bad" {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).trim());
  return Number.isFinite(n) ? n : "bad";
}

export type PlaceInput = { id?: string; version?: number; emirateCode: string; parentId?: string | null; kind: string; nameEn: string; nameAr?: string | null; externalCode?: string | null; lat?: unknown; lng?: unknown; sourceId?: string | null };

async function parentProblem(core: Db, id: string | undefined, emirate: string, parentId: string | null): Promise<string | null> {
  if (!parentId) return null;
  let cur: string | null = parentId;
  for (let depth = 0; cur && depth < 10; depth++) {
    if (cur === id) return "A place can't be inside itself.";
    const p: { emirate_code: string; parent_id: string | null } | null = await core.prepare("SELECT emirate_code, parent_id FROM geo_places WHERE id = ?").bind(cur).first();
    if (!p) return "Parent place not found.";
    if (depth === 0 && p.emirate_code !== emirate) return "The parent place must be in the same emirate.";
    cur = p.parent_id;
  }
  return null;
}

/** Creates a place, or updates one (compare-and-set on version). */
export async function savePlace(core: Db, raw: PlaceInput, actor: Actor): Promise<{ ok: true; id: string } | Fail> {
  const emirate = str(raw.emirateCode, 10);
  if (!EMIRATE_CODES.includes(emirate as (typeof EMIRATE_CODES)[number])) return fail(400, "Choose an emirate.");
  if (!PLACE_KINDS.includes(raw.kind as PlaceKind)) return fail(400, "Choose a place type.");
  const nameEn = str(raw.nameEn, 200);
  if (!nameEn) return fail(400, "Enter the English name.");
  const nameAr = optStr(raw.nameAr, 200);
  if (nameAr && !isArabic(nameAr)) return fail(400, "The Arabic name should be written in Arabic.");
  const lat = optNum(raw.lat);
  const lng = optNum(raw.lng);
  if (lat === "bad" || lng === "bad") return fail(400, "Coordinates must be numbers.");
  if ((lat === null) !== (lng === null)) return fail(400, "Enter both latitude and longitude, or neither.");
  if (lat !== null && (lat < 22 || lat > 27 || lng! < 51 || lng! > 57)) return fail(400, "Those coordinates are outside the UAE.");
  const parentId = optStr(raw.parentId, 64);
  const pp = await parentProblem(core, raw.id, emirate, parentId);
  if (pp) return fail(400, pp);
  const at = nowIso();
  const values = [emirate, parentId, raw.kind, nameEn, nameAr, normalizeName(nameEn), optStr(raw.externalCode, 60), lat, lng, optStr(raw.sourceId, 64)];
  try {
    if (raw.id) {
      const res = await core.batch([
        core
          .prepare(
            `UPDATE geo_places SET emirate_code = ?, parent_id = ?, kind = ?, name_en = ?, name_ar = ?, name_normalized = ?, external_code = ?, lat = ?, lng = ?, source_id = ?,
                    version = version + 1, updated_at = ?, updated_by = ? WHERE id = ? AND version = ?`,
          )
          .bind(...values, at, actor.email, raw.id, raw.version ?? -1),
        auditStatement(core, { actor: actor.email, action: "reference.place_saved", targetType: "geo_place", targetId: raw.id, ip: actor.ip, detail: { nameEn, kind: raw.kind, emirate } }, at),
      ]);
      if (!res[0].meta.changes) return fail(409, "This place was changed by someone else. Reload and try again.");
      return { ok: true, id: raw.id };
    }
    const id = newId();
    await core.batch([
      core
        .prepare(
          `INSERT INTO geo_places (emirate_code, parent_id, kind, name_en, name_ar, name_normalized, external_code, lat, lng, source_id, id, created_at, created_by, updated_at, updated_by)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(...values, id, at, actor.email, at, actor.email),
      auditStatement(core, { actor: actor.email, action: "reference.place_saved", targetType: "geo_place", targetId: id, ip: actor.ip, detail: { nameEn, kind: raw.kind, emirate, created: true } }, at),
    ]);
    return { ok: true, id };
  } catch (e) {
    if (String(e).includes("UNIQUE")) return fail(409, "A place of this type with this name already exists in that emirate.");
    throw e;
  }
}

export async function setPlaceStatus(core: Db, id: string, status: "active" | "inactive", actor: Actor): Promise<{ ok: true } | Fail> {
  if (status !== "active" && status !== "inactive") return fail(400, "Unknown status.");
  const at = nowIso();
  const res = await core.batch([
    core.prepare("UPDATE geo_places SET status = ?, version = version + 1, updated_at = ?, updated_by = ? WHERE id = ?").bind(status, at, actor.email, id),
    auditStatement(core, { actor: actor.email, action: "reference.place_status", targetType: "geo_place", targetId: id, ip: actor.ip, detail: { status } }, at),
  ]);
  return res[0].meta.changes ? { ok: true } : fail(404, "Place not found.");
}

export function aliasStatement(core: Db, placeId: string, alias: string, origin: "admin" | "reference" | "review", actor: string, at = nowIso()): DbStatement {
  return core
    .prepare("INSERT INTO geo_aliases (id, place_id, alias, alias_normalized, language, origin, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (place_id, alias_normalized) DO NOTHING")
    .bind(newId(), placeId, alias, normalizeName(alias), isArabic(alias) ? "ar" : "en", origin, at, actor);
}

export async function addAlias(core: Db, placeId: string, raw: unknown, actor: Actor, origin: "admin" | "review" = "admin"): Promise<{ ok: true } | Fail> {
  const alias = str(raw, 200);
  if (!alias || !normalizeName(alias)) return fail(400, "Enter the alias.");
  const place = await core.prepare("SELECT name_normalized FROM geo_places WHERE id = ?").bind(placeId).first<{ name_normalized: string }>();
  if (!place) return fail(404, "Place not found.");
  const at = nowIso();
  await core.batch([
    aliasStatement(core, placeId, alias, origin, actor.email, at),
    auditStatement(core, { actor: actor.email, action: "reference.alias_added", targetType: "geo_place", targetId: placeId, ip: actor.ip, detail: { alias, origin } }, at),
  ]);
  return { ok: true };
}

export async function removeAlias(core: Db, aliasId: string, actor: Actor): Promise<{ ok: true } | Fail> {
  const a = await core.prepare("SELECT place_id, alias FROM geo_aliases WHERE id = ?").bind(aliasId).first<{ place_id: string; alias: string }>();
  if (!a) return fail(404, "Alias not found.");
  const at = nowIso();
  await core.batch([
    core.prepare("DELETE FROM geo_aliases WHERE id = ?").bind(aliasId),
    auditStatement(core, { actor: actor.email, action: "reference.alias_removed", targetType: "geo_place", targetId: a.place_id, ip: actor.ip, detail: { alias: a.alias } }, at),
  ]);
  return { ok: true };
}

// ---------- importing a reference list ----------

export type ImportRow = { nameEn: string; nameAr?: string; code?: string; lat?: string; lng?: string; parentEn?: string; parentAr?: string };
export type PlaceImport = {
  source: { name: string; publisher?: string; url?: string; licence: string; retrievedOn?: string; notes?: string };
  emirateCode: string;
  kind: string;
  /** Type of the parent places named in rows (e.g. "municipality"); parents are found or created. */
  parentKind?: string;
  rows: ImportRow[];
};

/**
 * Imports places from a licensed reference list (e.g. Dubai Municipality communities from Dubai
 * Pulse). The source and its licence are recorded first; rows are matched by the source's own code,
 * else by emirate + type + name, so importing a newer version updates instead of duplicating.
 */
export async function importPlaces(core: Db, raw: PlaceImport, actor: Actor): Promise<{ ok: true; sourceId: string; created: number; updated: number; parentsCreated: number; skipped: Array<{ row: number; reason: string }>; possibleDuplicates: string[] } | Fail> {
  const s = raw.source ?? ({} as PlaceImport["source"]);
  const name = str(s.name, 200);
  const licence = str(s.licence, 300);
  if (!name) return fail(400, "Name the reference source.");
  if (licence.length < 2) return fail(400, "Record the source's licence or terms of use.");
  const retrievedOn = optStr(s.retrievedOn, 10);
  if (retrievedOn && !/^\d{4}-\d{2}-\d{2}$/.test(retrievedOn)) return fail(400, "Retrieved date must be YYYY-MM-DD.");
  if (!EMIRATE_CODES.includes(raw.emirateCode as (typeof EMIRATE_CODES)[number])) return fail(400, "Choose the emirate these places are in.");
  if (!PLACE_KINDS.includes(raw.kind as PlaceKind)) return fail(400, "Choose the place type.");
  if (raw.parentKind && !PLACE_KINDS.includes(raw.parentKind as PlaceKind)) return fail(400, "Choose the type of the parent places.");
  if (raw.parentKind === raw.kind) return fail(400, "Parent places must be a different type.");
  if (!Array.isArray(raw.rows) || raw.rows.length === 0) return fail(400, "The file has no rows.");
  if (raw.rows.length > 5000) return fail(400, "Import at most 5,000 places at a time.");

  const at = nowIso();
  const sourceId = newId();
  await core.batch([
    core
      .prepare("INSERT INTO reference_sources (id, name, publisher, url, licence, retrieved_on, notes, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(sourceId, name, optStr(s.publisher, 200), optStr(s.url, 500), licence, retrievedOn, optStr(s.notes, 1000), at, actor.email),
  ]);

  // Existing places in this emirate + kind, to update instead of duplicate.
  const { results } = await core
    .prepare("SELECT id, name_normalized, external_code FROM geo_places WHERE emirate_code = ? AND kind = ?")
    .bind(raw.emirateCode, raw.kind)
    .all<{ id: string; name_normalized: string; external_code: string | null }>();
  const byName = new Map(results.map((r) => [r.name_normalized, r.id]));
  const byCode = new Map(results.filter((r) => r.external_code).map((r) => [r.external_code!, r.id]));

  // Parents named in the file (e.g. a municipality column): reuse existing ones, create the rest.
  const parentIds = new Map<string, string>();
  let parentsCreated = 0;
  if (raw.parentKind) {
    const { results: parents } = await core.prepare("SELECT id, name_normalized FROM geo_places WHERE emirate_code = ? AND kind = ?").bind(raw.emirateCode, raw.parentKind).all<{ id: string; name_normalized: string }>();
    for (const p of parents) parentIds.set(p.name_normalized, p.id);
    const pstmts: DbStatement[] = [];
    for (const r of raw.rows) {
      const pn = str(r.parentEn, 200);
      const key = normalizeName(pn);
      if (!pn || !key || parentIds.has(key)) continue;
      const id = newId();
      parentIds.set(key, id);
      parentsCreated++;
      const pa = optStr(r.parentAr, 200);
      pstmts.push(
        core
          .prepare("INSERT INTO geo_places (id, emirate_code, kind, name_en, name_ar, name_normalized, source_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(id, raw.emirateCode, raw.parentKind, pn, pa && isArabic(pa) ? pa : null, key, sourceId, at, actor.email, at, actor.email),
      );
    }
    for (let i = 0; i < pstmts.length; i += 50) await core.batch(pstmts.slice(i, i + 50));
  }
  // Same name already used by another type of place in this emirate: reported, not merged.
  const { results: others } = await core
    .prepare("SELECT name_normalized, name_en, kind FROM geo_places WHERE emirate_code = ? AND kind <> ?")
    .bind(raw.emirateCode, raw.kind)
    .all<{ name_normalized: string; name_en: string; kind: string }>();
  const otherNames = new Map(others.map((o) => [o.name_normalized, `${o.name_en} (${o.kind})`]));
  const possibleDuplicates: string[] = [];

  let created = 0;
  let updated = 0;
  const skipped: Array<{ row: number; reason: string }> = [];
  const stmts: DbStatement[] = [];
  const seen = new Set<string>();
  raw.rows.forEach((r, i) => {
    const nameEn = str(r.nameEn, 200);
    const norm = normalizeName(nameEn);
    if (!nameEn || !norm) return void skipped.push({ row: i + 1, reason: "No English name" });
    if (seen.has(norm)) return void skipped.push({ row: i + 1, reason: "Same name twice in the file" });
    seen.add(norm);
    const nameAr = optStr(r.nameAr, 200);
    const code = optStr(r.code, 60);
    const lat = optNum(r.lat);
    const lng = optNum(r.lng);
    const coordsOk = lat !== "bad" && lng !== "bad" && lat !== null && lng !== null && lat >= 22 && lat <= 27 && lng >= 51 && lng <= 57;
    const existing = (code && byCode.get(code)) || byName.get(norm);
    const parentId = raw.parentKind ? (parentIds.get(normalizeName(str(r.parentEn, 200))) ?? null) : null;
    if (!existing && otherNames.has(norm) && possibleDuplicates.length < 50) possibleDuplicates.push(`${nameEn} ↔ ${otherNames.get(norm)}`);
    if (existing) {
      updated++;
      stmts.push(
        core
          .prepare(
            "UPDATE geo_places SET name_en = ?, name_ar = COALESCE(?, name_ar), name_normalized = ?, external_code = COALESCE(?, external_code), lat = COALESCE(?, lat), lng = COALESCE(?, lng), parent_id = COALESCE(?, parent_id), source_id = ?, version = version + 1, updated_at = ?, updated_by = ? WHERE id = ?",
          )
          .bind(nameEn, nameAr && isArabic(nameAr) ? nameAr : null, norm, code, coordsOk ? lat : null, coordsOk ? lng : null, parentId, sourceId, at, actor.email, existing),
      );
    } else {
      created++;
      stmts.push(
        core
          .prepare(
            `INSERT INTO geo_places (id, parent_id, emirate_code, kind, name_en, name_ar, name_normalized, external_code, lat, lng, source_id, created_at, created_by, updated_at, updated_by)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(newId(), parentId, raw.emirateCode, raw.kind, nameEn, nameAr && isArabic(nameAr) ? nameAr : null, norm, code, coordsOk ? lat : null, coordsOk ? lng : null, sourceId, at, actor.email, at, actor.email),
      );
    }
  });
  for (let i = 0; i < stmts.length; i += 50) await core.batch(stmts.slice(i, i + 50));
  await auditStatement(core, { actor: actor.email, action: "reference.places_imported", targetType: "reference_source", targetId: sourceId, ip: actor.ip, detail: { name, emirate: raw.emirateCode, kind: raw.kind, created, updated, parentsCreated, skipped: skipped.length } }, at).run();
  return { ok: true, sourceId, created, updated, parentsCreated, skipped, possibleDuplicates };
}

// ---------- matching imported values ----------

export type GeoEntry = { placeId: string; emirateCode: string; kind: PlaceKind; name: string };
export type GeoIndex = Map<string, GeoEntry[]>;

/** All active places by every normalised name they're known by (English, Arabic, aliases). */
export async function buildGeoIndex(core: Db): Promise<GeoIndex> {
  const idx: GeoIndex = new Map();
  const add = (key: string, e: GeoEntry) => {
    if (!key) return;
    const list = idx.get(key) ?? [];
    if (!list.some((x) => x.placeId === e.placeId)) list.push(e);
    idx.set(key, list);
  };
  const { results: places } = await core
    .prepare("SELECT id, emirate_code, kind, name_en, name_ar, name_normalized FROM geo_places WHERE status = 'active'")
    .all<{ id: string; emirate_code: string; kind: PlaceKind; name_en: string; name_ar: string | null; name_normalized: string }>();
  const byId = new Map<string, GeoEntry>();
  for (const p of places) {
    const e = { placeId: p.id, emirateCode: p.emirate_code, kind: p.kind, name: p.name_en };
    byId.set(p.id, e);
    add(p.name_normalized, e);
    if (p.name_ar) add(normalizeName(p.name_ar), e);
  }
  const { results: aliases } = await core.prepare("SELECT place_id, alias_normalized FROM geo_aliases").all<{ place_id: string; alias_normalized: string }>();
  for (const a of aliases) {
    const e = byId.get(a.place_id);
    if (e) add(a.alias_normalized, e);
  }
  return idx;
}

export type GeoMatch =
  | { status: "matched"; place: GeoEntry; via: "name" | "part" }
  | { status: "ambiguous"; candidates: GeoEntry[] }
  | { status: "unknown"; suggestions: Array<{ place: GeoEntry; score: number }> };

/** Similarity of two normalised names, 0–1 (character bigrams, Dice coefficient). */
export function similarity(a: string, b: string): number {
  const grams = (s: string) => {
    const t = ` ${s} `;
    const m = new Map<string, number>();
    for (let i = 0; i < t.length - 1; i++) m.set(t.slice(i, i + 2), (m.get(t.slice(i, i + 2)) ?? 0) + 1);
    return m;
  };
  const A = grams(a);
  const B = grams(b);
  let inter = 0;
  let total = 0;
  for (const [g, n] of A) inter += Math.min(n, B.get(g) ?? 0);
  for (const n of A.values()) total += n;
  for (const n of B.values()) total += n;
  return total ? (2 * inter) / total : 0;
}

/** Closest names for a person to choose from. Suggestions only: never assigned automatically. */
function suggest(idx: GeoIndex, value: string, emirateCode?: string | null): Array<{ place: GeoEntry; score: number }> {
  const v = normalizeName(value);
  const best = new Map<string, { place: GeoEntry; score: number }>();
  for (const [key, entries] of idx) {
    const score = Math.round(similarity(v, key) * 100) / 100;
    if (score < 0.6) continue;
    for (const e of entries) {
      if (emirateCode && e.emirateCode !== emirateCode) continue;
      if ((best.get(e.placeId)?.score ?? 0) < score) best.set(e.placeId, { place: e, score });
    }
  }
  return [...best.values()].sort((a, b) => b.score - a.score).slice(0, 3);
}

/**
 * Matches a source value ("Al Souq Al Kabeer - Al Fahidi") to one place, within the record's emirate
 * when known. The whole value first, then each part; more than one candidate = a person decides.
 */
export function matchPlace(idx: GeoIndex, value: string, emirateCode?: string | null): GeoMatch {
  const pick = (key: string) => (idx.get(key) ?? []).filter((e) => !emirateCode || e.emirateCode === emirateCode);
  const whole = pick(normalizeName(value));
  if (whole.length === 1) return { status: "matched", place: whole[0], via: "name" };
  if (whole.length > 1) return { status: "ambiguous", candidates: whole };
  const found = new Map<string, GeoEntry>();
  for (const part of nameParts(value)) for (const e of pick(normalizeName(part))) found.set(e.placeId, e);
  if (found.size === 0) return { status: "unknown", suggestions: suggest(idx, value, emirateCode) };
  // Several parts may name a place and its parent area; prefer the most specific kind.
  const order: PlaceKind[] = ["neighbourhood", "community", "area", "industrial_area", "free_zone", "district", "municipality", "city"];
  const sorted = [...found.values()].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  if (sorted.length === 1 || order.indexOf(sorted[0].kind) < order.indexOf(sorted[1].kind)) return { status: "matched", place: sorted[0], via: "part" };
  return { status: "ambiguous", candidates: sorted };
}

/**
 * Active places whose name or alias equals one of these names, normalised with normalizeName (exact,
 * no partial matches). Used to resolve typed locations in People search.
 */
export async function resolvePlaceIds(core: Db, normalizedNames: string[]): Promise<string[]> {
  if (!normalizedNames.length) return [];
  const { results } = await core
    .prepare(
      `SELECT id FROM geo_places WHERE status = 'active' AND name_normalized IN (SELECT value FROM json_each(?1))
       UNION SELECT a.place_id FROM geo_aliases a JOIN geo_places p ON p.id = a.place_id WHERE p.status = 'active' AND a.alias_normalized IN (SELECT value FROM json_each(?1))`,
    )
    .bind(JSON.stringify(normalizedNames.slice(0, 20)))
    .all<{ id: string }>();
  return results.map((r) => r.id);
}
