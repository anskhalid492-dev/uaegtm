// Organisations on demand (founder approval 2026-12-16; ADR-0009 §6).
//
// A standalone local business has no organisation record: its identity is the business itself
// (stable location id, origin source and record on the row). An organisation is created the first
// time one is needed: when the business is decided to be part of a chain (branch decision: the main
// business's organisation is the parent) or when it is linked to a B2B company (Phase 3.7 calls
// this too). Idempotent: the id is derived from the location id, and a business that already has
// an organisation keeps it. D1 has no cross-database transactions: the organisation is written
// first (identity), then the business points at it (local); repeating the call completes a step
// that was interrupted.

import type { Db } from "@/lib/db/types";
import { deterministicId } from "./ids";

export async function ensureOrganization(
  deps: { identity: Db; local: Db },
  locationId: string,
  now = new Date(),
): Promise<string | null> {
  const loc = await deps.local
    .prepare(
      "SELECT id, organization_id, name, name_normalized, domain, origin_source_id, origin_record_key FROM locations WHERE id = ?",
    )
    .bind(locationId)
    .first<{
      id: string;
      organization_id: string | null;
      name: string;
      name_normalized: string;
      domain: string | null;
      origin_source_id: string;
      origin_record_key: string;
    }>();
  if (!loc) return null;
  if (loc.organization_id) return loc.organization_id;
  const at = now.toISOString();
  const id = await deterministicId("org", "location", loc.id);
  await deps.identity
    .prepare(
      "INSERT INTO organizations (id, name_en, name_normalized, domain, origin_source_id, origin_record_key, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING",
    )
    .bind(
      id,
      loc.name.slice(0, 300),
      loc.name_normalized,
      loc.domain,
      loc.origin_source_id,
      loc.origin_record_key,
      at,
      at,
    )
    .run();
  // An organisation may already exist for this source record (created before this change): use it.
  const org = await deps.identity
    .prepare(
      "SELECT id FROM organizations WHERE origin_source_id = ? AND origin_record_key = ?",
    )
    .bind(loc.origin_source_id, loc.origin_record_key)
    .first<{ id: string }>();
  const orgId = org?.id ?? id;
  await deps.local
    .prepare(
      "UPDATE locations SET organization_id = ?, version = version + 1, updated_at = ? WHERE id = ? AND organization_id IS NULL",
    )
    .bind(orgId, at, loc.id)
    .run();
  return orgId;
}
