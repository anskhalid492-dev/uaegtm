// Saved searches (C-71; migration core/0023). Every call checks workspace access on the server through
// authorize(); ids from the browser are only hints.
//
// Who may do what:
// - Private (the default): seen, opened and changed by its creator only.
// - Shared with the workspace: every member can see and rerun it; only its creator, or a workspace
//   owner/admin, can rename, change, re-share or delete it.
// - At most 100 live saved searches per workspace; the limit is part of the INSERT itself, so two
//   simultaneous saves can't pass it.
// What is stored: the normalised filters of the search page (same URL keys) and an allowlisted sort.
// No results, counts or record ids: rerunning always runs the search again.
import type { Db } from "@/lib/db/types";
import { list, normalizeDomain, parseRange } from "@/lib/search/url-state";
import { fail, type Actor, type Fail } from "@/lib/workspaces/model";
import { authorize } from "@/lib/workspaces/service";
import { SORTS } from "@/lib/search/sorts";

export const SAVED_SEARCH_PRODUCTS = ["people", "companies", "local"] as const;
export type SavedSearchProduct = (typeof SAVED_SEARCH_PRODUCTS)[number];
export const MAX_SAVED_SEARCHES = 100;
export const PARAMS_VERSION = 1;

export type SavedSearch = {
  id: string;
  product: SavedSearchProduct;
  name: string;
  visibility: "private" | "workspace";
  params: string;
  sort: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  mine: boolean;
  canManage: boolean;
};
type Row = { id: string; product: SavedSearchProduct; name: string; visibility: "private" | "workspace"; params: string; sort: string | null; created_by: string; created_at: string; updated_at: string };

const FACETS: Record<SavedSearchProduct, string[]> = {
  people: ["seniority", "function", "emirate", "industry", "size"],
  companies: ["industry", "size", "emirate", "country"],
  local: ["category", "emirate"],
};
const RANGES: Record<SavedSearchProduct, string[]> = { people: ["employees"], companies: ["employees", "revenue", "founded"], local: [] };
const VALUE = /^[^|"\\,\u0000-\u001f]{1,120}$/;
const MAX_VALUES = 50;

/**
 * The search page's URL query reduced to the keys that product reads, values checked for shape only
 * (the search API validates them again whenever the search runs). Unknown keys are dropped.
 */
export function normalizeParams(product: SavedSearchProduct, raw: string): string | null {
  if (raw.length > 4000) return null;
  const p = new URLSearchParams(raw);
  const out = new URLSearchParams();
  const q = p.get("q")?.trim().replace(/\s+/g, " ");
  if (q) out.set("q", q.slice(0, 120));
  for (const f of FACETS[product])
    for (const k of [f, `${f}_not`]) {
      const vals = [...new Set(list(p.get(k)))];
      if (vals.length > MAX_VALUES || vals.some((v) => !VALUE.test(v))) return null;
      if (vals.length) out.set(k, vals.join(","));
    }
  if (product === "people") {
    const titles = [...new Set(list(p.get("title")))];
    if (titles.length > 5 || titles.some((t) => !VALUE.test(t) || t.length > 60)) return null;
    if (titles.length) out.set("title", titles.join(","));
    const company = p.get("company");
    if (company) {
      if (!/^co_[a-f0-9]{24}$/.test(company)) return null;
      out.set("company", company);
    }
  }
  if (product === "companies") {
    const d = normalizeDomain(p.get("domain") ?? "");
    if (d) out.set("domain", d);
  }
  for (const k of RANGES[product]) {
    const r = parseRange(p.get(k));
    if (r) out.set(k, `${r.min ?? ""}-${r.max ?? ""}`);
  }
  const has = [...new Set(list(p.get("has")))];
  if (has.length > 20 || has.some((h) => !/^[a-z_]{1,40}$/.test(h))) return null;
  if (has.length) out.set("has", has.join(","));
  const s = out.toString();
  return s.length <= 2000 ? s : null;
}

const now = () => new Date().toISOString();
const newId = () => `ss_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
const validName = (raw: unknown) => {
  const n = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  return n.length >= 1 && n.length <= 80 ? n : null;
};
const validProduct = (v: unknown): v is SavedSearchProduct => (SAVED_SEARCH_PRODUCTS as readonly unknown[]).includes(v);
function validSort(product: SavedSearchProduct, v: unknown): string | null | false {
  if (v === undefined || v === null || v === "") return null;
  return typeof v === "string" && SORTS[product].some((s) => s.id === v) ? v : false;
}
const isAdmin = (role: string) => role === "owner" || role === "admin";
const toSaved = (r: Row, actor: Actor, admin: boolean): SavedSearch => ({
  id: r.id,
  product: r.product,
  name: r.name,
  visibility: r.visibility,
  params: r.params,
  sort: r.sort,
  createdBy: r.created_by,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  mine: r.created_by === actor.userId,
  canManage: r.created_by === actor.userId || (r.visibility === "workspace" && admin),
});

/** Saved searches this member may see (own private + every shared one), newest first. */
export async function listSavedSearches(core: Db, actor: Actor, workspaceId: string, product?: SavedSearchProduct): Promise<{ ok: true; searches: SavedSearch[] } | Fail> {
  const a = await authorize(core, actor, workspaceId, "workspace.view");
  if (!a.ok) return a;
  if (product !== undefined && !validProduct(product)) return fail(400, "Unknown search type.");
  const { results } = await core
    .prepare(
      `SELECT id, product, name, visibility, params, sort, created_by, created_at, updated_at FROM saved_searches
       WHERE workspace_id = ?1 AND deleted_at IS NULL AND (?2 IS NULL OR product = ?2) AND (visibility = 'workspace' OR created_by = ?3)
       ORDER BY updated_at DESC LIMIT ${MAX_SAVED_SEARCHES}`,
    )
    .bind(workspaceId, product ?? null, actor.userId)
    .all<Row>();
  const admin = isAdmin(a.context.role);
  return { ok: true, searches: results.map((r) => toSaved(r, actor, admin)) };
}

/** One saved search this member may see, or 404 (a colleague's private search is never revealed). */
async function visibleRow(core: Db, actor: Actor, workspaceId: string, id: string): Promise<{ ok: true; row: Row; admin: boolean } | Fail> {
  const a = await authorize(core, actor, workspaceId, "workspace.view");
  if (!a.ok) return a;
  if (typeof id !== "string" || !/^ss_[a-f0-9]{24}$/.test(id)) return fail(404, "Saved search not found.");
  const row = await core
    .prepare("SELECT id, product, name, visibility, params, sort, created_by, created_at, updated_at FROM saved_searches WHERE id = ? AND workspace_id = ? AND deleted_at IS NULL")
    .bind(id, workspaceId)
    .first<Row>();
  if (!row || (row.visibility === "private" && row.created_by !== actor.userId)) return fail(404, "Saved search not found.");
  return { ok: true, row, admin: isAdmin(a.context.role) };
}

export async function getSavedSearch(core: Db, actor: Actor, workspaceId: string, id: string): Promise<{ ok: true; search: SavedSearch } | Fail> {
  const v = await visibleRow(core, actor, workspaceId, id);
  return v.ok ? { ok: true, search: toSaved(v.row, actor, v.admin) } : v;
}

async function manageable(core: Db, actor: Actor, workspaceId: string, id: string) {
  const v = await visibleRow(core, actor, workspaceId, id);
  if (!v.ok) return v;
  if (!toSaved(v.row, actor, v.admin).canManage) return fail(403, "Only the person who saved this search, or a workspace owner or admin, can change it.");
  return v;
}

const isUnique = (e: unknown) => /UNIQUE constraint failed/i.test(String((e as Error)?.message ?? e));

export async function createSavedSearch(
  core: Db,
  actor: Actor,
  workspaceId: string,
  input: { name: unknown; product: unknown; params: unknown; sort?: unknown; visibility?: unknown },
): Promise<{ ok: true; search: SavedSearch } | Fail> {
  const a = await authorize(core, actor, workspaceId, "workspace.view");
  if (!a.ok) return a;
  const name = validName(input.name);
  if (!name) return fail(400, "Give the search a name of up to 80 characters.");
  if (!validProduct(input.product)) return fail(400, "Unknown search type.");
  const params = typeof input.params === "string" ? normalizeParams(input.product, input.params) : null;
  if (params === null) return fail(400, "These filters can't be saved. Remove unusual characters or some values and try again.");
  const sort = validSort(input.product, input.sort);
  if (sort === false) return fail(400, "Unknown sort order.");
  const visibility = input.visibility === undefined ? "private" : input.visibility;
  if (visibility !== "private" && visibility !== "workspace") return fail(400, "Choose private or shared with the workspace.");
  const id = newId();
  const at = now();
  try {
    const r = await core
      .prepare(
        `INSERT INTO saved_searches (id, workspace_id, created_by, product, name, visibility, params, sort, params_version, created_at, updated_at)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?10
         WHERE (SELECT COUNT(*) FROM saved_searches WHERE workspace_id = ?2 AND deleted_at IS NULL) < ${MAX_SAVED_SEARCHES}`,
      )
      .bind(id, workspaceId, actor.userId, input.product, name, visibility, params, sort, PARAMS_VERSION, at)
      .run();
    if (!r.meta.changes) return fail(409, `This workspace already has ${MAX_SAVED_SEARCHES} saved searches. Delete one first.`);
  } catch (e) {
    if (isUnique(e)) return fail(409, "You already have a saved search with this name.");
    throw e;
  }
  return getSavedSearch(core, actor, workspaceId, id);
}

export async function renameSavedSearch(core: Db, actor: Actor, workspaceId: string, id: string, rawName: unknown): Promise<{ ok: true } | Fail> {
  const v = await manageable(core, actor, workspaceId, id);
  if (!v.ok) return v;
  const name = validName(rawName);
  if (!name) return fail(400, "Give the search a name of up to 80 characters.");
  try {
    await core.prepare("UPDATE saved_searches SET name = ?, updated_at = ? WHERE id = ? AND workspace_id = ? AND deleted_at IS NULL").bind(name, now(), id, workspaceId).run();
  } catch (e) {
    if (isUnique(e)) return fail(409, "A saved search with this name already exists.");
    throw e;
  }
  return { ok: true };
}

/** Replaces the filters (and sort) with the current ones from the search page. */
export async function updateSavedSearch(core: Db, actor: Actor, workspaceId: string, id: string, input: { params: unknown; sort?: unknown }): Promise<{ ok: true } | Fail> {
  const v = await manageable(core, actor, workspaceId, id);
  if (!v.ok) return v;
  const params = typeof input.params === "string" ? normalizeParams(v.row.product, input.params) : null;
  if (params === null) return fail(400, "These filters can't be saved. Remove unusual characters or some values and try again.");
  const sort = validSort(v.row.product, input.sort);
  if (sort === false) return fail(400, "Unknown sort order.");
  await core.prepare("UPDATE saved_searches SET params = ?, sort = ?, params_version = ?, updated_at = ? WHERE id = ? AND workspace_id = ? AND deleted_at IS NULL").bind(params, sort, PARAMS_VERSION, now(), id, workspaceId).run();
  return { ok: true };
}

export async function setSavedSearchVisibility(core: Db, actor: Actor, workspaceId: string, id: string, visibility: unknown): Promise<{ ok: true } | Fail> {
  const v = await manageable(core, actor, workspaceId, id);
  if (!v.ok) return v;
  if (visibility !== "private" && visibility !== "workspace") return fail(400, "Choose private or shared with the workspace.");
  // Only the creator can make a search private again (an admin making a colleague's search private
  // would hide it from everyone, the creator included).
  if (visibility === "private" && v.row.created_by !== actor.userId) return fail(403, "Only the person who saved this search can make it private.");
  await core.prepare("UPDATE saved_searches SET visibility = ?, updated_at = ? WHERE id = ? AND workspace_id = ? AND deleted_at IS NULL").bind(visibility, now(), id, workspaceId).run();
  return { ok: true };
}

export async function deleteSavedSearch(core: Db, actor: Actor, workspaceId: string, id: string): Promise<{ ok: true } | Fail> {
  const v = await manageable(core, actor, workspaceId, id);
  if (!v.ok) return v;
  await core.prepare("UPDATE saved_searches SET deleted_at = ? WHERE id = ? AND workspace_id = ? AND deleted_at IS NULL").bind(now(), id, workspaceId).run();
  return { ok: true };
}
