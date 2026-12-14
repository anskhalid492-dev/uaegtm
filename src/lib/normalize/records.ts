// Admin record management for normalised Local Business records (Phase 3.1).
// Contact values are never read here: contacts are listed by kind, line type and email domain only.

import { auditStatement } from "@/lib/audit/log";
import type { Db } from "@/lib/db/types";
import { website as cleanWebsite } from "@/lib/imports/normalize";
import { RULESET_VERSION } from "./rules";

export type LocationRow = { id: string; name: string; emirate_code: string | null; place_id: string | null; business_status: string; publish_status: string; duplicate_of: string | null; origin_source_id: string; primary_node: string | null; updated_at: string };

const STATUSES = ["draft", "published", "withdrawn"] as const;

export async function listLocations(local: Db, f: { sourceId?: string; status?: string; emirate?: string; q?: string; after?: string; limit?: number } = {}): Promise<{ rows: LocationRow[]; next: string | null }> {
  const where: string[] = [];
  const args: unknown[] = [];
  const add = (sql: string, ...v: unknown[]) => {
    where.push(sql);
    args.push(...v);
  };
  if (f.sourceId) add("l.origin_source_id = ?", f.sourceId);
  if (f.status && (STATUSES as readonly string[]).includes(f.status)) add("l.publish_status = ? AND l.duplicate_of IS NULL", f.status);
  if (f.status === "duplicate") add("l.duplicate_of IS NOT NULL");
  if (f.emirate) add("l.emirate_code = ?", f.emirate);
  if (f.q?.trim()) add("l.name_normalized LIKE ?", `%${f.q.trim().toLowerCase().replace(/[%_]/g, "")}%`);
  if (f.after) add("l.id > ?", f.after);
  const limit = Math.min(f.limit ?? 50, 200);
  const { results } = await local
    .prepare(
      `SELECT l.id, l.name, l.emirate_code, l.place_id, l.business_status, l.publish_status, l.duplicate_of, l.origin_source_id, l.updated_at,
              (SELECT node_id FROM location_categories c WHERE c.location_id = l.id AND c.is_primary = 1) AS primary_node
       FROM locations l ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY l.id LIMIT ?`,
    )
    .bind(...args, limit + 1)
    .all<LocationRow>();
  return { rows: results.slice(0, limit), next: results.length > limit ? results[limit - 1].id : null };
}

export async function getLocation(local: Db, identity: Db | null, id: string) {
  const loc = await local.prepare("SELECT * FROM locations WHERE id = ?").bind(id).first<Record<string, unknown> & { id: string; organization_id: string | null; version: number }>();
  if (!loc) return null;
  const q = <T,>(sql: string) => local.prepare(sql).bind(id).all<T>().then((r) => r.results);
  const [categories, hours, socials, externalIds, attributes, provenance, corrections] = await Promise.all([
    q<{ node_id: string; is_primary: number; source_term: string | null }>("SELECT node_id, is_primary, source_term FROM location_categories WHERE location_id = ? ORDER BY is_primary DESC"),
    q<{ weekday: number; opens: string | null; closes: string | null; is_24h: number; closed: number }>("SELECT weekday, opens, closes, is_24h, closed FROM opening_hours WHERE location_id = ? ORDER BY weekday, opens"),
    q<{ network: string; url: string; handle: string | null }>("SELECT network, url, handle FROM social_profiles WHERE location_id = ?"),
    q<{ system: string; value: string }>("SELECT system, value FROM external_ids WHERE location_id = ?"),
    q<{ key: string; value: string; value_type: string; source_id: string }>("SELECT key, value, value_type, source_id FROM location_attributes WHERE location_id = ?"),
    q<{ field: string; source_id: string; job_id: string; original_column: string | null; rule_version: number; observed_at: string; licence_class: string; privacy_class: string; verification: string; admin_correction: number; selected: number }>(
      "SELECT field, source_id, job_id, original_column, rule_version, observed_at, licence_class, privacy_class, verification, admin_correction, selected FROM field_provenance WHERE location_id = ? ORDER BY field, selected DESC",
    ),
    q<{ field: string; value: string | null; reason: string; corrected_by: string; corrected_at: string }>("SELECT field, value, reason, corrected_by, corrected_at FROM location_corrections WHERE location_id = ?"),
  ]);
  const contacts = identity
    ? (
        await identity
          .prepare("SELECT c.id, c.kind, c.line_type, c.country, c.email_domain, c.verification_status, l.role FROM contact_links l JOIN contact_points c ON c.id = l.contact_point_id WHERE l.owner_ref = ?")
          .bind(`local:${id}`)
          .all<{ id: string; kind: string; line_type: string | null; country: string | null; email_domain: string | null; verification_status: string; role: string }>()
      ).results
    : [];
  return { location: loc, categories, hours, socials, externalIds, attributes, provenance, corrections, contacts };
}

export const CORRECTABLE = { name: "Name", business_status: "Business status", place_id: "Place", website: "Website" } as const;
export type CorrectableField = keyof typeof CORRECTABLE;
const BUSINESS_STATUS = ["operational", "temporarily_closed", "permanently_closed", "unknown"];

/** An admin correction: wins over every source value, survives re-normalisation, recorded in provenance and the audit log. */
export async function correctField(
  deps: { local: Db; core: Db },
  id: string,
  field: CorrectableField,
  raw: string | null,
  reason: string,
  expectedVersion: number,
  actor: { email: string; ip?: string | null },
  now = new Date(),
): Promise<{ ok: true } | { ok: false; status: 400 | 404 | 409; error: string }> {
  if (!(field in CORRECTABLE)) return { ok: false, status: 400, error: "This field can't be corrected here." };
  const why = reason.trim();
  if (why.length < 3 || why.length > 500) return { ok: false, status: 400, error: "Give a reason (3 to 500 characters)." };
  const loc = await deps.local.prepare("SELECT id, emirate_code, version FROM locations WHERE id = ?").bind(id).first<{ id: string; emirate_code: string | null; version: number }>();
  if (!loc) return { ok: false, status: 404, error: "This record no longer exists." };
  let value: string | null = raw?.trim() || null;
  if (field === "name" && (!value || value.length > 300)) return { ok: false, status: 400, error: "Enter a name (1 to 300 characters)." };
  if (field === "business_status" && !BUSINESS_STATUS.includes(value ?? "")) return { ok: false, status: 400, error: "Choose a business status." };
  if (field === "place_id" && value) {
    const p = await deps.core.prepare("SELECT emirate_code, status FROM geo_places WHERE id = ?").bind(value).first<{ emirate_code: string; status: string }>();
    if (!p || p.status !== "active") return { ok: false, status: 400, error: "Choose an active place from the list." };
    if (loc.emirate_code && p.emirate_code !== loc.emirate_code) return { ok: false, status: 400, error: "That place is in another emirate." };
  }
  if (field === "website" && value) {
    const w = cleanWebsite(value);
    if (!w.ok) return { ok: false, status: 400, error: "Enter a valid website address." };
    value = w.value.url;
  }
  const at = now.toISOString();
  const res = await deps.local.batch([
    deps.local.prepare(`UPDATE locations SET ${field} = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ?`).bind(value, at, id, expectedVersion),
    deps.local
      .prepare(
        `INSERT INTO location_corrections (location_id, field, value, reason, corrected_by, corrected_at) SELECT ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM locations WHERE id = ? AND version = ? AND updated_at = ?)
         ON CONFLICT (location_id, field) DO UPDATE SET value = excluded.value, reason = excluded.reason, corrected_by = excluded.corrected_by, corrected_at = excluded.corrected_at`,
      )
      .bind(id, field, value, why, actor.email, at, id, expectedVersion + 1, at),
    deps.local.prepare("UPDATE field_provenance SET selected = 0 WHERE location_id = ? AND field = ? AND selected = 1 AND EXISTS (SELECT 1 FROM location_corrections WHERE location_id = ? AND field = ? AND corrected_at = ?)").bind(id, field, id, field, at),
    deps.local.prepare("DELETE FROM field_provenance WHERE location_id = ? AND field = ? AND source_id = 'admin' AND EXISTS (SELECT 1 FROM location_corrections WHERE location_id = ? AND field = ? AND corrected_at = ?)").bind(id, field, id, field, at),
    deps.local
      .prepare(
        `INSERT INTO field_provenance (location_id, field, source_id, job_id, staged_record_id, original_column, rule_version, observed_at, value_hash, licence_class, privacy_class, verification, admin_correction, selected)
         SELECT ?, ?, 'admin', 'admin', 0, NULL, ?, ?, NULL, 'permitted', 'none', 'unverified', 1, 1 WHERE EXISTS (SELECT 1 FROM location_corrections WHERE location_id = ? AND field = ? AND corrected_at = ?)`,
      )
      .bind(id, field, RULESET_VERSION, at, id, field, at),
  ]);
  if (!(res[0].meta?.changes ?? 0)) return { ok: false, status: 409, error: "Someone else changed this record. Reload to see the latest version." };
  await auditStatement(deps.core, { actor: actor.email, action: "local.record_corrected", targetType: "location", targetId: id, ip: actor.ip, detail: { field, reason: why } }, at).run();
  return { ok: true };
}

