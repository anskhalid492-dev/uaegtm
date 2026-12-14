// Industry and business-category taxonomy (Phase 3.0). Industries are top-level nodes; categories
// sit below an industry or another category, to any depth. Source category terms map onto nodes.
// Everything is data, edited in Admin → Industries & categories; nothing is hardcoded in the app.

import { auditStatement } from "@/lib/audit/log";
import { newId, nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { normalizeTerm, slugify } from "./normalize";

export type Actor = { email: string; ip?: string | null };
export type Fail = { ok: false; status: number; error: string };
const fail = (status: number, error: string): Fail => ({ ok: false, status, error });

export type TaxNode = {
  id: string;
  parentId: string | null;
  kind: "industry" | "category";
  nameEn: string;
  nameAr: string | null;
  slug: string;
  description: string | null;
  status: "active" | "inactive" | "merged";
  mergedInto: string | null;
  sortOrder: number;
  version: number;
  mappings: number;
};

type NodeRow = { id: string; parent_id: string | null; kind: TaxNode["kind"]; name_en: string; name_ar: string | null; slug: string; description: string | null; status: TaxNode["status"]; merged_into: string | null; sort_order: number; version: number; mappings: number };

export async function listNodes(core: Db): Promise<TaxNode[]> {
  const { results } = await core
    .prepare("SELECT n.*, (SELECT COUNT(*) FROM category_mappings m WHERE m.node_id = n.id) AS mappings FROM taxonomy_nodes n ORDER BY n.sort_order, n.name_en COLLATE NOCASE")
    .all<NodeRow>();
  return results.map((r) => ({ id: r.id, parentId: r.parent_id, kind: r.kind, nameEn: r.name_en, nameAr: r.name_ar, slug: r.slug, description: r.description, status: r.status, mergedInto: r.merged_into, sortOrder: r.sort_order, version: r.version, mappings: r.mappings }));
}

/** "Fitness and wellness › Yoga" for every node. */
export function nodePaths(nodes: TaxNode[]): Map<string, string> {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out = new Map<string, string>();
  for (const n of nodes) {
    const parts: string[] = [];
    let cur: TaxNode | undefined = n;
    for (let i = 0; cur && i < 12; i++) {
      parts.unshift(cur.nameEn);
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
    out.set(n.id, parts.join(" › "));
  }
  return out;
}

async function cycle(core: Db, id: string | undefined, parentId: string | null): Promise<string | null> {
  let cur = parentId;
  for (let i = 0; cur && i < 12; i++) {
    if (cur === id) return "A category can't sit inside itself.";
    const p: { parent_id: string | null; status: string } | null = await core.prepare("SELECT parent_id, status FROM taxonomy_nodes WHERE id = ?").bind(cur).first();
    if (!p) return "Parent not found.";
    if (i === 0 && p.status !== "active") return "Choose an active parent.";
    cur = p.parent_id;
  }
  return null;
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export type NodeInput = { id?: string; version?: number; parentId?: string | null; nameEn: string; nameAr?: string | null; description?: string | null; sortOrder?: number };

/** Creates an industry (no parent) or a category (with a parent), or edits one. */
export async function saveNode(core: Db, raw: NodeInput, actor: Actor): Promise<{ ok: true; id: string } | Fail> {
  const nameEn = str(raw.nameEn, 120);
  if (!nameEn) return fail(400, "Enter a name.");
  const parentId = str(raw.parentId, 64) || null;
  const nameAr = str(raw.nameAr, 120) || null;
  const description = str(raw.description, 500) || null;
  const sort = Number.isInteger(raw.sortOrder) ? Number(raw.sortOrder) : 0;
  const c = await cycle(core, raw.id, parentId);
  if (c) return fail(400, c);
  const at = nowIso();
  if (raw.id) {
    const cur = await core.prepare("SELECT kind FROM taxonomy_nodes WHERE id = ?").bind(raw.id).first<{ kind: string }>();
    if (!cur) return fail(404, "Not found.");
    if ((cur.kind === "industry") !== (parentId === null)) return fail(400, cur.kind === "industry" ? "An industry stays at the top level." : "A category needs a parent.");
    const res = await core.batch([
      core
        .prepare("UPDATE taxonomy_nodes SET parent_id = ?, name_en = ?, name_ar = ?, description = ?, sort_order = ?, version = version + 1, updated_at = ?, updated_by = ? WHERE id = ? AND version = ? AND status <> 'merged'")
        .bind(parentId, nameEn, nameAr, description, sort, at, actor.email, raw.id, raw.version ?? -1),
      auditStatement(core, { actor: actor.email, action: "reference.taxonomy_saved", targetType: "taxonomy_node", targetId: raw.id, ip: actor.ip, detail: { nameEn, parentId } }, at),
    ]);
    return res[0].meta.changes ? { ok: true, id: raw.id } : fail(409, "This item was changed by someone else, or merged. Reload and try again.");
  }
  const id = newId();
  let slug = slugify(nameEn);
  if (await core.prepare("SELECT 1 FROM taxonomy_nodes WHERE slug = ?").bind(slug).first()) slug = `${slug}-${id.slice(0, 6)}`;
  await core.batch([
    core
      .prepare("INSERT INTO taxonomy_nodes (id, parent_id, kind, name_en, name_ar, slug, description, sort_order, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(id, parentId, parentId ? "category" : "industry", nameEn, nameAr, slug, description, sort, at, actor.email, at, actor.email),
    auditStatement(core, { actor: actor.email, action: "reference.taxonomy_saved", targetType: "taxonomy_node", targetId: id, ip: actor.ip, detail: { nameEn, parentId, created: true } }, at),
  ]);
  return { ok: true, id };
}

/** Deactivate or reactivate. Deactivated nodes keep their mappings but get no new ones. */
export async function setNodeStatus(core: Db, id: string, status: "active" | "inactive", actor: Actor): Promise<{ ok: true } | Fail> {
  if (status !== "active" && status !== "inactive") return fail(400, "Unknown status.");
  const at = nowIso();
  const res = await core.batch([
    core.prepare("UPDATE taxonomy_nodes SET status = ?, version = version + 1, updated_at = ?, updated_by = ? WHERE id = ? AND status <> 'merged'").bind(status, at, actor.email, id),
    auditStatement(core, { actor: actor.email, action: "reference.taxonomy_status", targetType: "taxonomy_node", targetId: id, ip: actor.ip, detail: { status } }, at),
  ]);
  return res[0].meta.changes ? { ok: true } : fail(404, "Not found, or already merged.");
}

/**
 * Merges one node into another: its mappings and children move to the target, and it stays as a
 * "merged" row pointing at the target. One transaction.
 */
export async function mergeNode(core: Db, fromId: string, intoId: string, actor: Actor): Promise<{ ok: true } | Fail> {
  if (fromId === intoId) return fail(400, "Choose a different item to merge into.");
  const [from, into] = await Promise.all([
    core.prepare("SELECT kind, status FROM taxonomy_nodes WHERE id = ?").bind(fromId).first<{ kind: string; status: string }>(),
    core.prepare("SELECT kind, status FROM taxonomy_nodes WHERE id = ?").bind(intoId).first<{ kind: string; status: string }>(),
  ]);
  if (!from || !into) return fail(404, "Not found.");
  if (from.status === "merged" || into.status !== "active") return fail(400, "Merge an unmerged item into an active one.");
  if (from.kind !== into.kind) return fail(400, "Merge an industry into an industry, or a category into a category.");
  const c = await cycle(core, fromId, intoId);
  if (c) return fail(400, "You can't merge an item into one of its own subcategories.");
  const at = nowIso();
  await core.batch([
    core.prepare("UPDATE category_mappings SET node_id = ?, updated_at = ?, updated_by = ? WHERE node_id = ?").bind(intoId, at, actor.email, fromId),
    core.prepare("UPDATE taxonomy_nodes SET parent_id = ?, version = version + 1, updated_at = ?, updated_by = ? WHERE parent_id = ?").bind(intoId, at, actor.email, fromId),
    core.prepare("UPDATE taxonomy_nodes SET status = 'merged', merged_into = ?, version = version + 1, updated_at = ?, updated_by = ? WHERE id = ?").bind(intoId, at, actor.email, fromId),
    auditStatement(core, { actor: actor.email, action: "reference.taxonomy_merged", targetType: "taxonomy_node", targetId: fromId, ip: actor.ip, detail: { into: intoId } }, at),
  ]);
  return { ok: true };
}

// ---------- source term mappings ----------

export type Mapping = { id: string; term: string; action: "map" | "ignore"; nodeId: string | null; updatedAt: string; updatedBy: string };

export async function listMappings(core: Db): Promise<Mapping[]> {
  const { results } = await core
    .prepare("SELECT id, term, action, node_id, updated_at, updated_by FROM category_mappings ORDER BY term COLLATE NOCASE")
    .all<{ id: string; term: string; action: "map" | "ignore"; node_id: string | null; updated_at: string; updated_by: string }>();
  return results.map((r) => ({ id: r.id, term: r.term, action: r.action, nodeId: r.node_id, updatedAt: r.updated_at, updatedBy: r.updated_by }));
}

export function mappingStatement(core: Db, term: string, nodeId: string | null, actor: string, at = nowIso()): DbStatement {
  return core
    .prepare(
      `INSERT INTO category_mappings (id, term, term_normalized, action, node_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (scheme, term_normalized) DO UPDATE SET action = excluded.action, node_id = excluded.node_id, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    )
    .bind(newId(), term, normalizeTerm(term), nodeId ? "map" : "ignore", nodeId, at, actor, at, actor);
}

/** Maps a source term to a category (nodeId) or marks it as deliberately ignored (nodeId null). */
export async function setMapping(core: Db, rawTerm: unknown, nodeId: string | null, actor: Actor): Promise<{ ok: true } | Fail> {
  const term = str(rawTerm, 200);
  if (!term || !normalizeTerm(term)) return fail(400, "Enter the source term.");
  if (nodeId) {
    const n = await core.prepare("SELECT status FROM taxonomy_nodes WHERE id = ?").bind(nodeId).first<{ status: string }>();
    if (!n || n.status !== "active") return fail(400, "Choose an active category.");
  }
  const at = nowIso();
  await core.batch([
    mappingStatement(core, term, nodeId, actor.email, at),
    auditStatement(core, { actor: actor.email, action: "reference.mapping_saved", targetType: "category_mapping", targetId: normalizeTerm(term), ip: actor.ip, detail: { term, nodeId } }, at),
  ]);
  return { ok: true };
}

export async function deleteMapping(core: Db, id: string, actor: Actor): Promise<{ ok: true } | Fail> {
  const m = await core.prepare("SELECT term FROM category_mappings WHERE id = ?").bind(id).first<{ term: string }>();
  if (!m) return fail(404, "Mapping not found.");
  const at = nowIso();
  await core.batch([
    core.prepare("DELETE FROM category_mappings WHERE id = ?").bind(id),
    auditStatement(core, { actor: actor.email, action: "reference.mapping_removed", targetType: "category_mapping", targetId: id, ip: actor.ip, detail: { term: m.term } }, at),
  ]);
  return { ok: true };
}

export type CategoryIndex = Map<string, { action: "map" | "ignore"; nodeId: string | null }>;

/** Term → mapping, following merges to the surviving node. */
export async function buildCategoryIndex(core: Db): Promise<CategoryIndex> {
  const { results } = await core
    .prepare(
      `SELECT m.term_normalized, m.action, m.node_id, n.status, n.merged_into FROM category_mappings m LEFT JOIN taxonomy_nodes n ON n.id = m.node_id`,
    )
    .all<{ term_normalized: string; action: "map" | "ignore"; node_id: string | null; status: string | null; merged_into: string | null }>();
  return new Map(results.map((r) => [r.term_normalized, { action: r.action, nodeId: r.status === "merged" ? r.merged_into : r.node_id }]));
}

// ---------- category aliases and version history ----------

export type NodeAlias = { id: string; nodeId: string; alias: string };

export async function listNodeAliases(core: Db): Promise<NodeAlias[]> {
  const { results } = await core.prepare("SELECT id, node_id, alias FROM taxonomy_aliases ORDER BY alias COLLATE NOCASE").all<{ id: string; node_id: string; alias: string }>();
  return results.map((r) => ({ id: r.id, nodeId: r.node_id, alias: r.alias }));
}

export async function addNodeAlias(core: Db, nodeId: string, raw: unknown, actor: Actor): Promise<{ ok: true } | Fail> {
  const alias = str(raw, 120);
  if (!alias || !normalizeTerm(alias)) return fail(400, "Enter the alias.");
  if (!(await core.prepare("SELECT 1 FROM taxonomy_nodes WHERE id = ? AND status <> 'merged'").bind(nodeId).first())) return fail(404, "Not found.");
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO taxonomy_aliases (id, node_id, alias, alias_normalized, created_at, created_by) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (node_id, alias_normalized) DO NOTHING").bind(newId(), nodeId, alias, normalizeTerm(alias), at, actor.email),
    auditStatement(core, { actor: actor.email, action: "reference.taxonomy_saved", targetType: "taxonomy_node", targetId: nodeId, ip: actor.ip, detail: { aliasAdded: alias } }, at),
  ]);
  return { ok: true };
}

export async function removeNodeAlias(core: Db, aliasId: string, actor: Actor): Promise<{ ok: true } | Fail> {
  const a = await core.prepare("SELECT node_id, alias FROM taxonomy_aliases WHERE id = ?").bind(aliasId).first<{ node_id: string; alias: string }>();
  if (!a) return fail(404, "Alias not found.");
  const at = nowIso();
  await core.batch([
    core.prepare("DELETE FROM taxonomy_aliases WHERE id = ?").bind(aliasId),
    auditStatement(core, { actor: actor.email, action: "reference.taxonomy_saved", targetType: "taxonomy_node", targetId: a.node_id, ip: actor.ip, detail: { aliasRemoved: a.alias } }, at),
  ]);
  return { ok: true };
}

export type NodeHistory = { nodeId: string; version: number; action: string; nameEn: string; status: string; parentId: string | null; at: string; by: string };

/** Version history written by database triggers (migration 0014); newest first. */
export async function nodeHistory(core: Db, nodeId: string): Promise<NodeHistory[]> {
  const { results } = await core
    .prepare("SELECT node_id, version, action, snapshot, at, by FROM taxonomy_history WHERE node_id = ? ORDER BY seq DESC LIMIT 50")
    .bind(nodeId)
    .all<{ node_id: string; version: number; action: string; snapshot: string; at: string; by: string }>();
  return results.map((r) => {
    const s = JSON.parse(r.snapshot) as { name_en: string; status: string; parent_id: string | null };
    return { nodeId: r.node_id, version: r.version, action: r.action, nameEn: s.name_en, status: s.status, parentId: s.parent_id, at: r.at, by: r.by };
  });
}
