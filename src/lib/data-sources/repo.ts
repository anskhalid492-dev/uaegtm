import { auditStatement } from "../audit/log";
import { isUniqueViolation, newId, nowIso, type Db } from "../db/types";
import { sourceKey } from "@/lib/sources/key";
import { changedFields, type DataSource, type FieldErrors, type SourceInput } from "./model";

type Row = {
  id: string;
  name: string;
  product: DataSource["product"];
  data_kind: DataSource["dataKind"];
  description: string | null;
  owner: string;
  collection_method: string;
  collected_on: string | null;
  usage_permission: DataSource["usagePermission"];
  usage_notes: string | null;
  publish_allowed: number;
  refresh_cadence: DataSource["refreshCadence"];
  status: DataSource["status"];
  version: number;
  created_at: string;
  created_by: string;
  updated_at: string;
  updated_by: string;
};

const fromRow = (r: Row): DataSource => ({
  id: r.id,
  name: r.name,
  product: r.product,
  dataKind: r.data_kind ?? "real",
  description: r.description,
  owner: r.owner,
  collectionMethod: r.collection_method,
  collectedOn: r.collected_on,
  usagePermission: r.usage_permission,
  usageNotes: r.usage_notes,
  publishAllowed: r.publish_allowed === 1,
  refreshCadence: r.refresh_cadence,
  status: r.status,
  version: r.version,
  createdAt: r.created_at,
  createdBy: r.created_by,
  updatedAt: r.updated_at,
  updatedBy: r.updated_by,
});

export type SourceWithCounts = DataSource & { importCount: number };

export async function listSources(db: Db): Promise<SourceWithCounts[]> {
  const { results } = await db
    .prepare(
      `SELECT s.*, (SELECT count(*) FROM import_jobs j WHERE j.source_id = s.id) AS import_count
       FROM data_sources s ORDER BY s.status = 'archived', s.name COLLATE NOCASE`,
    )
    .all<Row & { import_count: number }>();
  return results.map((r) => ({ ...fromRow(r), importCount: r.import_count }));
}

export async function getSource(db: Db, id: string): Promise<DataSource | null> {
  const r = await db.prepare("SELECT * FROM data_sources WHERE id = ?").bind(id).first<Row>();
  return r ? fromRow(r) : null;
}

type Actor = { email: string; ip?: string | null };
export type SaveResult = { ok: true; source: DataSource } | { ok: false; status: 400 | 404 | 409; errors: FieldErrors };

const duplicateName: SaveResult = { ok: false, status: 409, errors: { name: "A source with this name already exists." } };

export async function createSource(db: Db, input: SourceInput, actor: Actor): Promise<SaveResult> {
  // The product and identity databases store a source by its first 8 characters (sources/key.ts):
  // pick an id whose key no other source has (core 0017 enforces it too).
  let id = newId();
  for (let i = 0; i < 5 && (await db.prepare("SELECT 1 AS x FROM data_sources WHERE substr(id, 1, 8) = ?").bind(sourceKey(id)).first()); i++) id = newId();
  const at = nowIso();
  try {
    await db.batch([
      db
        .prepare(
          `INSERT INTO data_sources (id, name, product, description, owner, collection_method, collected_on,
             usage_permission, usage_notes, publish_allowed, refresh_cadence, status, created_at, created_by, updated_at, updated_by, data_kind)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          id, input.name, input.product, input.description, input.owner, input.collectionMethod, input.collectedOn,
          input.usagePermission, input.usageNotes, input.publishAllowed ? 1 : 0, input.refreshCadence, input.status,
          at, actor.email, at, actor.email, input.dataKind ?? "real",
        ),
      auditStatement(
        db,
        { actor: actor.email, action: "data_source.created", targetType: "data_source", targetId: id, ip: actor.ip, detail: { product: input.product, dataKind: input.dataKind ?? "real" } },
        at,
      ),
    ]);
  } catch (e) {
    if (isUniqueViolation(e, "data_sources.name")) return duplicateName;
    throw e;
  }
  return { ok: true, source: (await getSource(db, id))! };
}

/**
 * Updates a source. `expectedVersion` is the version the admin's form was loaded
 * from: if someone else saved in between, nothing changes and 409 is returned.
 */
export async function updateSource(
  db: Db,
  id: string,
  input: SourceInput,
  expectedVersion: number,
  actor: Actor,
): Promise<SaveResult> {
  const before = await getSource(db, id);
  if (!before) return { ok: false, status: 404, errors: { form: "This source no longer exists." } };
  if (before.version !== expectedVersion)
    return { ok: false, status: 409, errors: { form: "Someone else changed this source. Reload the page to see the latest version." } };
  if (input.product !== before.product)
    return { ok: false, status: 400, errors: { product: "The product can't be changed after a source is created." } };
  if ((input.dataKind ?? before.dataKind) !== before.dataKind)
    return { ok: false, status: 400, errors: { dataKind: "Real or synthetic can't be changed after a source is created." } };

  const changed = changedFields(before, input);
  if (changed.length === 0) return { ok: true, source: before };

  const at = nowIso();
  let results;
  try {
    results = await db.batch([
      db
        .prepare(
          `UPDATE data_sources SET name = ?, description = ?, owner = ?, collection_method = ?, collected_on = ?,
             usage_permission = ?, usage_notes = ?, publish_allowed = ?, refresh_cadence = ?, status = ?, updated_at = ?, updated_by = ?,
             version = version + 1
           WHERE id = ? AND version = ?`,
        )
        .bind(
          input.name, input.description, input.owner, input.collectionMethod, input.collectedOn, input.usagePermission,
          input.usageNotes, input.publishAllowed ? 1 : 0, input.refreshCadence, input.status, at, actor.email,
          id, expectedVersion,
        ),
      // Only logged if the update above applied (same transaction, same guard).
      db
        .prepare(
          `INSERT INTO admin_audit_log (at, actor, action, target_type, target_id, ip, detail)
           SELECT ?, ?, 'data_source.updated', 'data_source', ?, ?, ? WHERE EXISTS
             (SELECT 1 FROM data_sources WHERE id = ? AND version = ?)`,
        )
        .bind(at, actor.email, id, actor.ip ?? null, JSON.stringify({ changed }), id, expectedVersion + 1),
    ]);
  } catch (e) {
    if (isUniqueViolation(e, "data_sources.name")) return duplicateName;
    throw e;
  }
  if (!results[0].meta.changes)
    return { ok: false, status: 409, errors: { form: "Someone else changed this source. Reload the page to see the latest version." } };
  return { ok: true, source: (await getSource(db, id))! };
}
