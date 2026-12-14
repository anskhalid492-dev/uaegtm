// Privacy and licence classification of source columns (P3-D1, P3-D7). Rule-based suggestions until
// an admin confirms a classification per data source and column (table source_field_classes).

import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";

export const PRIVACY = ["none", "possibly_personal", "personal"] as const;
export const LICENCE = ["permitted", "restricted", "uncertain"] as const;
export type Privacy = (typeof PRIVACY)[number];
export type Licence = (typeof LICENCE)[number];
export type FieldClass = { privacy: Privacy; licence: Licence; note: string | null; confirmed: boolean };

const PERSONAL_TARGETS = /^person\.(first_name|last_name|full_name|email|phone|mobile|linkedin_url)$/;
const POSSIBLY_PERSONAL = /\b(owner|e-?mail|phone|mobile|whats ?app|tel|contact person|manager)\b/i;
// Columns that hold Google Maps / Business Profile content or identifiers (C-09).
const GOOGLE = /\b(place id|cid|kgmid|google|gmb|review|rating|claimed|photo|logo|hours|open now|business status|monday|tuesday|wednesday|thursday|friday|saturday|sunday|owner)\b/i;

/** Suggestion for one column. `target` is the catalogue field it's mapped to, if any. */
// Derived flags and descriptors about a contact ("Has Email", "Phone Type", "Is Mobile") hold no contact value.
const DESCRIPTOR = /^(has|is)\b|\b(type|country)\b/i;

export function suggestClass(header: string, target: string | null, sourcePermission: string): FieldClass {
  const privacy: Privacy = DESCRIPTOR.test(header) ? "none" : target && PERSONAL_TARGETS.test(target) ? "personal" : POSSIBLY_PERSONAL.test(header) || (target ? /email|phone|whatsapp/.test(target) : false) ? "possibly_personal" : "none";
  const google = GOOGLE.test(header);
  const licence: Licence = google ? "uncertain" : sourcePermission === "approved" ? "permitted" : "uncertain";
  const note = google ? "Google Maps / Business Profile content: licence under review (C-09)" : licence === "uncertain" ? "Source usage permission not approved yet" : null;
  return { privacy, licence, note, confirmed: false };
}

export async function storedClasses(core: Db, sourceId: string): Promise<Map<string, FieldClass>> {
  const { results } = await core
    .prepare("SELECT column_header, privacy_class, licence_class, note FROM source_field_classes WHERE source_id = ?")
    .bind(sourceId)
    .all<{ column_header: string; privacy_class: Privacy; licence_class: Licence; note: string | null }>();
  return new Map(results.map((r) => [r.column_header, { privacy: r.privacy_class, licence: r.licence_class, note: r.note, confirmed: true }]));
}

export async function saveClass(core: Db, sourceId: string, header: unknown, privacy: unknown, licence: unknown, note: unknown, actor: { email: string; ip?: string | null }): Promise<{ ok: true } | { ok: false; status: number; error: string }> {
  const h = typeof header === "string" ? header.slice(0, 300) : "";
  if (!h) return { ok: false, status: 400, error: "Missing column." };
  if (!PRIVACY.includes(privacy as Privacy) || !LICENCE.includes(licence as Licence)) return { ok: false, status: 400, error: "Choose a privacy and a licence class." };
  if (!(await core.prepare("SELECT 1 FROM data_sources WHERE id = ?").bind(sourceId).first())) return { ok: false, status: 404, error: "Data source not found." };
  const n = typeof note === "string" && note.trim() ? note.trim().slice(0, 500) : null;
  const at = nowIso();
  await core.batch([
    core
      .prepare(
        `INSERT INTO source_field_classes (source_id, column_header, privacy_class, licence_class, note, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (source_id, column_header) DO UPDATE SET privacy_class = excluded.privacy_class, licence_class = excluded.licence_class, note = excluded.note, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
      )
      .bind(sourceId, h, privacy, licence, n, at, actor.email),
    auditStatement(core, { actor: actor.email, action: "reference.field_classified", targetType: "data_source", targetId: sourceId, ip: actor.ip, detail: { column: h, privacy, licence } }, at),
  ]);
  return { ok: true };
}

export const PRIVACY_LABEL: Record<Privacy, string> = { none: "Not personal", possibly_personal: "Possibly personal", personal: "Personal" };
export const LICENCE_LABEL: Record<Licence, string> = { permitted: "Permitted", restricted: "Restricted", uncertain: "Uncertain" };
