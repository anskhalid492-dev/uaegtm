// Saved items and lists (Phase 3.3 step 6c; migration core/0018). Every call checks workspace access
// on the server through authorize(…, "lists.manage"); a workspace or list id from the browser is
// only a hint.
//
// Who may do what:
// - Private lists (including each person's "Saved" lists) are visible to and changed by their creator only.
// - Workspace lists are visible to every member; any member may add or remove items (shared work);
//   renaming or deleting one needs its creator, or a workspace owner/admin.
// - Records are added only if they exist and are published (the caller passes `exists`, which reads
//   the product databases); items are references only, never copies of values.

import type { Db } from "@/lib/db/types";
import { authorize } from "@/lib/workspaces/service";
import { fail, type Actor, type Fail } from "@/lib/workspaces/model";

export type ListKind = "people" | "companies" | "businesses";
export type List = { id: string; kind: ListKind; name: string; visibility: "private" | "workspace"; system: "saved" | null; createdBy: string; itemCount: number; updatedAt: string; mine: boolean; canManage: boolean };
export type Exists = (refs: string[]) => Promise<Set<string>>;

export const MAX_LISTS_PER_WORKSPACE = 200;
export const MAX_ITEMS_PER_LIST = 10_000;
export const MAX_REFS_PER_CALL = 100;
const KIND_OF: Record<string, ListKind> = { "b2b:ct": "people", "b2b:co": "companies", "local:loc": "businesses" };
const REF = /^(b2b:ct_[a-f0-9]{24}|b2b:co_[a-f0-9]{24}|local:loc_[A-Za-z0-9_-]{1,80})$/;
export const kindOfRef = (ref: string): ListKind | null => (REF.test(ref) ? (KIND_OF[ref.slice(0, ref.indexOf("_"))] ?? null) : null);
const SAVED_NAME: Record<ListKind, string> = { people: "Saved people", companies: "Saved companies", businesses: "Saved businesses" };

type Row = { id: string; kind: ListKind; name: string; visibility: "private" | "workspace"; system: "saved" | null; created_by: string; item_count: number; updated_at: string };
const now = () => new Date().toISOString();
const newId = () => `lst_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;

async function access(core: Db, actor: Actor, workspaceId: string) {
  return authorize(core, actor, workspaceId, "lists.manage");
}
const toList = (r: Row, actor: Actor, admin: boolean): List => ({
  id: r.id,
  kind: r.kind,
  name: r.name,
  visibility: r.visibility,
  system: r.system,
  createdBy: r.created_by,
  itemCount: r.item_count,
  updatedAt: r.updated_at,
  mine: r.created_by === actor.userId,
  canManage: !r.system && (r.created_by === actor.userId || (r.visibility === "workspace" && admin)),
});

/** A list this person may see, or a failure that doesn't reveal whether a private list exists. */
async function visible(core: Db, actor: Actor, workspaceId: string, listId: string): Promise<{ ok: true; row: Row; admin: boolean } | Fail> {
  const a = await access(core, actor, workspaceId);
  if (!a.ok) return a;
  const row = await core
    .prepare("SELECT id, kind, name, visibility, system, created_by, item_count, updated_at FROM lists WHERE id = ? AND workspace_id = ? AND deleted_at IS NULL")
    .bind(listId, workspaceId)
    .first<Row>();
  if (!row || (row.visibility === "private" && row.created_by !== actor.userId)) return fail(404, "List not found.");
  return { ok: true, row, admin: a.context.role === "owner" || a.context.role === "admin" };
}

export function validName(raw: unknown): string | null {
  const n = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  return n.length >= 1 && n.length <= 80 ? n : null;
}

export async function listLists(core: Db, actor: Actor, workspaceId: string, kind?: ListKind): Promise<{ ok: true; lists: List[] } | Fail> {
  const a = await access(core, actor, workspaceId);
  if (!a.ok) return a;
  const { results } = await core
    .prepare(
      `SELECT id, kind, name, visibility, system, created_by, item_count, updated_at FROM lists
       WHERE workspace_id = ? AND deleted_at IS NULL AND (visibility = 'workspace' OR created_by = ?) AND (? IS NULL OR kind = ?)
       ORDER BY system IS NULL, updated_at DESC LIMIT ?`,
    )
    .bind(workspaceId, actor.userId, kind ?? null, kind ?? null, MAX_LISTS_PER_WORKSPACE)
    .all<Row>();
  const admin = a.context.role === "owner" || a.context.role === "admin";
  return { ok: true, lists: results.map((r) => toList(r, actor, admin)) };
}

export async function createList(core: Db, actor: Actor, workspaceId: string, input: { name: unknown; kind: unknown; visibility: unknown }): Promise<{ ok: true; list: List } | Fail> {
  const a = await access(core, actor, workspaceId);
  if (!a.ok) return a;
  const name = validName(input.name);
  if (!name) return fail(400, "Give the list a name (up to 80 characters).");
  if (input.kind !== "people" && input.kind !== "companies" && input.kind !== "businesses") return fail(400, "Choose what the list holds.");
  if (input.visibility !== "private" && input.visibility !== "workspace") return fail(400, "Choose who can see the list.");
  const n = await core.prepare("SELECT COUNT(*) AS n FROM lists WHERE workspace_id = ? AND deleted_at IS NULL").bind(workspaceId).first<{ n: number }>();
  if ((n?.n ?? 0) >= MAX_LISTS_PER_WORKSPACE) return fail(409, `A workspace can have up to ${MAX_LISTS_PER_WORKSPACE} lists. Delete one you no longer need.`);
  const at = now();
  const row: Row = { id: newId(), kind: input.kind, name, visibility: input.visibility, system: null, created_by: actor.userId, item_count: 0, updated_at: at };
  await core.prepare("INSERT INTO lists (id, workspace_id, kind, name, visibility, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(row.id, workspaceId, row.kind, name, row.visibility, actor.userId, at, at).run();
  return { ok: true, list: toList(row, actor, false) };
}

export async function renameList(core: Db, actor: Actor, workspaceId: string, listId: string, rawName: unknown): Promise<{ ok: true } | Fail> {
  const v = await visible(core, actor, workspaceId, listId);
  if (!v.ok) return v;
  if (!toList(v.row, actor, v.admin).canManage) return fail(403, "Only the person who made this list, or a workspace admin, can rename it.");
  const name = validName(rawName);
  if (!name) return fail(400, "Give the list a name (up to 80 characters).");
  await core.prepare("UPDATE lists SET name = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL").bind(name, now(), listId).run();
  return { ok: true };
}

/**
 * Share a list with the workspace or make it private again (Saved lists page, 2026-12-19). Same rule as
 * rename: its creator, or an owner/admin for a shared list. A private list stays visible to its creator;
 * the "Saved" lists are always private (also a CHECK in the table). Items and counts don't change.
 */
export async function setListVisibility(core: Db, actor: Actor, workspaceId: string, listId: string, visibility: unknown): Promise<{ ok: true } | Fail> {
  if (visibility !== "private" && visibility !== "workspace") return fail(400, "Choose who can see the list.");
  const v = await visible(core, actor, workspaceId, listId);
  if (!v.ok) return v;
  if (v.row.system) return fail(400, "Your Saved lists are always private.");
  if (!toList(v.row, actor, v.admin).canManage) return fail(403, "Only the person who made this list, or a workspace admin, can change who sees it.");
  await core.prepare("UPDATE lists SET visibility = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL").bind(visibility, now(), listId).run();
  return { ok: true };
}

export async function deleteList(core: Db, actor: Actor, workspaceId: string, listId: string): Promise<{ ok: true } | Fail> {
  const v = await visible(core, actor, workspaceId, listId);
  if (!v.ok) return v;
  if (!toList(v.row, actor, v.admin).canManage) return fail(403, "Only the person who made this list, or a workspace admin, can delete it.");
  await core.prepare("UPDATE lists SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL").bind(now(), now(), listId).run();
  return { ok: true };
}

function checkRefs(raw: unknown, kind: ListKind): string[] | Fail {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_REFS_PER_CALL) return fail(400, `Add between 1 and ${MAX_REFS_PER_CALL} records at a time.`);
  const refs = [...new Set(raw.filter((r): r is string => typeof r === "string"))];
  if (refs.length !== new Set(raw).size || refs.some((r) => kindOfRef(r) !== kind)) return fail(400, "These records don't belong in this list.");
  return refs;
}

export async function addItems(core: Db, actor: Actor, workspaceId: string, listId: string, rawRefs: unknown, exists: Exists): Promise<{ ok: true; added: number; unavailable: number } | Fail> {
  const v = await visible(core, actor, workspaceId, listId);
  if (!v.ok) return v;
  const refs = checkRefs(rawRefs, v.row.kind);
  if (!Array.isArray(refs)) return refs;
  // Only published, visible records can be added (never drafts, never suppressed people).
  const live = await exists(refs);
  const ok = refs.filter((r) => live.has(r));
  if (!ok.length) return { ok: true, added: 0, unavailable: refs.length };
  try {
    // RETURNING counts the rows really added (D1's change count includes the triggers' updates).
    const { results } = await core
      .prepare("INSERT INTO list_items (list_id, entity_ref, added_by, added_at) SELECT ?1, value, ?2, ?3 FROM json_each(?4) WHERE true ON CONFLICT DO NOTHING RETURNING entity_ref")
      .bind(listId, actor.userId, now(), JSON.stringify(ok))
      .all<{ entity_ref: string }>();
    return { ok: true, added: results.length, unavailable: refs.length - ok.length };
  } catch (e) {
    const m = String((e as Error)?.message ?? e);
    if (/item_count|CHECK/i.test(m)) return fail(409, `A list can hold up to ${MAX_ITEMS_PER_LIST.toLocaleString("en-US")} records.`);
    if (/list_deleted/.test(m)) return fail(404, "List not found.");
    throw e;
  }
}

export async function removeItems(core: Db, actor: Actor, workspaceId: string, listId: string, rawRefs: unknown): Promise<{ ok: true; removed: number } | Fail> {
  const v = await visible(core, actor, workspaceId, listId);
  if (!v.ok) return v;
  const refs = checkRefs(rawRefs, v.row.kind);
  if (!Array.isArray(refs)) return refs;
  const { results } = await core.prepare("DELETE FROM list_items WHERE list_id = ? AND entity_ref IN (SELECT value FROM json_each(?)) RETURNING entity_ref").bind(listId, JSON.stringify(refs)).all<{ entity_ref: string }>();
  return { ok: true, removed: results.length };
}

/** The person's own "Saved" list for a kind, created when first needed. */
async function savedList(core: Db, actor: Actor, workspaceId: string, kind: ListKind): Promise<string> {
  const find = () => core.prepare("SELECT id FROM lists WHERE workspace_id = ? AND created_by = ? AND kind = ? AND system = 'saved' AND deleted_at IS NULL").bind(workspaceId, actor.userId, kind).first<{ id: string }>();
  const hit = await find();
  if (hit) return hit.id;
  const at = now();
  await core
    .prepare("INSERT INTO lists (id, workspace_id, kind, name, visibility, system, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, 'private', 'saved', ?, ?, ?) ON CONFLICT DO NOTHING")
    .bind(newId(), workspaceId, kind, SAVED_NAME[kind], actor.userId, at, at)
    .run();
  return (await find())!.id;
}

export async function setSaved(core: Db, actor: Actor, workspaceId: string, ref: unknown, save: boolean, exists: Exists): Promise<{ ok: true; saved: boolean } | Fail> {
  const kind = typeof ref === "string" ? kindOfRef(ref) : null;
  if (!kind) return fail(400, "Unknown record.");
  const a = await access(core, actor, workspaceId);
  if (!a.ok) return a;
  // Check first, so a "Saved" list is never created for a record that can't be saved.
  if (save && !(await exists([ref as string])).has(ref as string)) return fail(404, "This record isn't available.");
  const listId = await savedList(core, actor, workspaceId, kind);
  const r = save ? await addItems(core, actor, workspaceId, listId, [ref], exists) : await removeItems(core, actor, workspaceId, listId, [ref]);
  if (!r.ok) return r;
  if (save && "unavailable" in r && r.unavailable) return fail(404, "This record isn't available.");
  return { ok: true, saved: save };
}

/** For one record: whether this person saved it, and which of the lists they can see contain it. */
export async function membership(core: Db, actor: Actor, workspaceId: string, ref: string): Promise<{ saved: boolean; lists: { id: string; name: string }[] }> {
  const kind = kindOfRef(ref);
  if (!kind) return { saved: false, lists: [] };
  // Probe each visible list of this kind by primary key (list_id, entity_ref): no scan of all items.
  const { results } = await core
    .prepare(
      `SELECT l.id, l.name, l.system FROM lists l
       WHERE l.workspace_id = ? AND l.kind = ? AND l.deleted_at IS NULL AND (l.visibility = 'workspace' OR l.created_by = ?)
         AND EXISTS (SELECT 1 FROM list_items i WHERE i.list_id = l.id AND i.entity_ref = ?)
       LIMIT 200`,
    )
    .bind(workspaceId, kind, actor.userId, ref)
    .all<{ id: string; name: string; system: string | null }>();
  return { saved: results.some((r) => r.system === "saved"), lists: results.filter((r) => !r.system).map((r) => ({ id: r.id, name: r.name })) };
}

/** A page of a list's items, newest first (references; the page resolves what is still available). */
export async function listItems(core: Db, actor: Actor, workspaceId: string, listId: string, cursor?: string): Promise<{ ok: true; list: List; refs: string[]; next: string | null } | Fail> {
  const v = await visible(core, actor, workspaceId, listId);
  if (!v.ok) return v;
  const page = 50;
  // Cursor = "added_at|entity_ref" of the last item shown (items added together share added_at).
  const [at, ref] = cursor && /^[0-9T:.\-Z]{20,30}\|[a-z0-9]+:[A-Za-z0-9_-]{1,90}$/.test(cursor) ? cursor.split("|") : [null, null];
  const { results } = await core
    .prepare(`SELECT entity_ref, added_at FROM list_items WHERE list_id = ? ${at ? "AND (added_at, entity_ref) < (?, ?)" : ""} ORDER BY added_at DESC, entity_ref DESC LIMIT ?`)
    .bind(...(at ? [listId, at, ref, page + 1] : [listId, page + 1]))
    .all<{ entity_ref: string; added_at: string }>();
  const last = results[page - 1];
  return { ok: true, list: toList(v.row, actor, v.admin), refs: results.slice(0, page).map((r) => r.entity_ref), next: results.length > page ? `${last.added_at}|${last.entity_ref}` : null };
}

/** What a profile page needs: saved or not, the lists that hold the record, and lists it can be added to. */
export async function listContext(core: Db, actor: Actor, workspaceId: string, ref: string): Promise<{ saved: boolean; inLists: { id: string; name: string }[]; options: { id: string; name: string }[] }> {
  const kind = kindOfRef(ref);
  if (!kind) return { saved: false, inLists: [], options: [] };
  const [m, l] = await Promise.all([membership(core, actor, workspaceId, ref), listLists(core, actor, workspaceId, kind)]);
  const inIds = new Set(m.lists.map((x) => x.id));
  return { saved: m.saved, inLists: m.lists, options: l.ok ? l.lists.filter((x) => !x.system && !inIds.has(x.id)).map((x) => ({ id: x.id, name: x.name })) : [] };
}
