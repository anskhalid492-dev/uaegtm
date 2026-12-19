// Lead management on Lists (P-22, core/0028). A lead is a workspace's tracking row for one record it
// has saved in a list: status, owner, follow-up date and notes. Nothing is copied from the record.
//
// Who sees a lead: someone who can see at least one list holding its record (a workspace list, or a
// private list of their own). Everyone with lists.manage (owner, admin, member) can work on the leads
// they see; notes are edited by their author and deleted by their author or an owner/admin.
// Every change is one D1 batch with its activity events; versions stop a stale change silently
// overwriting a newer one.

import { nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { fail, type Actor, type Fail } from "@/lib/workspaces/model";
import { authorize, eventStatement } from "@/lib/workspaces/service";

import { STATUSES, type LeadStatus } from "./shared";

export { STATUSES, type LeadStatus };
export const MAX_BATCH = 100;
export const MAX_BOARD = 1000;
const REF = /^(b2b:ct_|b2b:co_|local:loc_)[a-z0-9]{1,40}$/;
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export type Lead = {
  id: string;
  ref: string;
  status: LeadStatus;
  ownerId: string | null;
  followUpOn: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  notes: number;
};
export type Note = { id: string; authorId: string; authorName: string; body: string; createdAt: string; editedAt: string | null; canEdit: boolean; canDelete: boolean };
export type HistoryItem = { id: string; action: string; actorName: string; detail: Record<string, unknown> | null; at: string };
export type FollowUp = "overdue" | "today" | "week" | "none" | "any";
export type LeadFilters = { status?: LeadStatus[]; owner?: "me" | "none" | string; followUp?: FollowUp; listId?: string };
type Row = { id: string; entity_ref: string; status: LeadStatus; owner_id: string | null; follow_up_on: string | null; version: number; created_at: string; updated_at: string; notes: number };

const toLead = (r: Row): Lead => ({ id: r.id, ref: r.entity_ref, status: r.status, ownerId: r.owner_id, followUpOn: r.follow_up_on, version: r.version, createdAt: r.created_at, updatedAt: r.updated_at, notes: r.notes });
const leadId = () => `lead_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
const noteId = () => `note_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
const j = (v: unknown) => JSON.stringify(v);

/** SQL: the record `ref` is in a list this person can see. Binds: workspace id, user id. */
const VISIBLE_REF = (ref: string) =>
  `EXISTS (SELECT 1 FROM list_items li JOIN lists l ON l.id = li.list_id WHERE li.entity_ref = ${ref} AND l.workspace_id = ? AND l.deleted_at IS NULL AND (l.visibility = 'workspace' OR l.created_by = ?))`;

async function access(core: Db, actor: Actor, ws: string) {
  const a = await authorize(core, actor, ws, "lists.manage");
  if (!a.ok) return a;
  return { ok: true as const, admin: a.context.role === "owner" || a.context.role === "admin" };
}

function ids(raw: unknown, prefix: RegExp, max = MAX_BATCH): string[] | Fail {
  if (!Array.isArray(raw) || raw.length === 0) return fail(400, "Choose at least one lead.");
  if (raw.length > max) return fail(400, `Choose at most ${max} at a time.`);
  const out = [...new Set(raw)];
  if (!out.every((x) => typeof x === "string" && prefix.test(x))) return fail(400, "Some of those aren't valid.");
  return out as string[];
}

/** The leads among `leadIds` this person can see, by id. */
async function visibleLeads(core: Db, actor: Actor, ws: string, leadIds: string[]): Promise<Map<string, Row>> {
  const { results } = await core
    .prepare(
      `SELECT d.id, d.entity_ref, d.status, d.owner_id, d.follow_up_on, d.version, d.created_at, d.updated_at, 0 AS notes
         FROM leads d WHERE d.workspace_id = ? AND d.id IN (SELECT value FROM json_each(?)) AND ${VISIBLE_REF("d.entity_ref")}`,
    )
    .bind(ws, j(leadIds), ws, actor.userId)
    .all<Row>();
  return new Map(results.map((r) => [r.id, r]));
}

/** "Today" for this person: a calendar day in their time zone (YYYY-MM-DD). */
export function todayIn(timeZone: string, now = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dubai", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  }
}
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// ---------- track / untrack ----------

/**
 * Start tracking records as leads (status New). Only records in a list this person can see; a record
 * already tracked in this workspace keeps its lead (one per workspace and record).
 */
export async function trackLeads(core: Db, actor: Actor, ws: string, rawRefs: unknown): Promise<{ ok: true; tracked: number; existing: number; skipped: number; leadIds: string[] } | Fail> {
  const a = await access(core, actor, ws);
  if (!a.ok) return a;
  const refs = ids(rawRefs, REF);
  if (!Array.isArray(refs)) return refs;
  const { results: allowed } = await core
    .prepare(`SELECT j.value AS ref FROM json_each(?) j WHERE ${VISIBLE_REF("j.value")}`)
    .bind(j(refs), ws, actor.userId)
    .all<{ ref: string }>();
  const ok = allowed.map((r) => r.ref);
  if (ok.length === 0) return fail(404, "Save these records to a list you can see before tracking them.");
  const at = nowIso();
  const fresh = ok.map((ref) => ({ id: leadId(), ref }));
  const res = await core.batch(
    fresh.map((f) =>
      core
        .prepare("INSERT INTO leads (id, workspace_id, entity_ref, status, created_by, created_at, updated_at) VALUES (?, ?, ?, 'new', ?, ?, ?) ON CONFLICT (workspace_id, entity_ref) DO NOTHING RETURNING id")
        .bind(f.id, ws, f.ref, actor.userId, at, at),
    ),
  );
  const created = fresh.filter((_, i) => (res[i]?.results?.length ?? 0) > 0);
  if (created.length) await core.batch(created.map((c) => eventStatement(core, ws, actor.userId, "lead.tracked", c.id, undefined, at)));
  const { results: all } = await core.prepare("SELECT id FROM leads WHERE workspace_id = ? AND entity_ref IN (SELECT value FROM json_each(?))").bind(ws, j(ok)).all<{ id: string }>();
  return { ok: true, tracked: created.length, existing: ok.length - created.length, skipped: refs.length - ok.length, leadIds: all.map((r) => r.id) };
}

export async function untrackLeads(core: Db, actor: Actor, ws: string, rawIds: unknown): Promise<{ ok: true; removed: number } | Fail> {
  const a = await access(core, actor, ws);
  if (!a.ok) return a;
  const list = ids(rawIds, /^lead_[a-z0-9]{1,40}$/);
  if (!Array.isArray(list)) return list;
  const seen = await visibleLeads(core, actor, ws, list);
  if (seen.size === 0) return fail(404, "Lead not found.");
  const at = nowIso();
  const stmts: DbStatement[] = [];
  for (const id of seen.keys()) {
    stmts.push(core.prepare("DELETE FROM lead_notes WHERE lead_id = ?").bind(id));
    stmts.push(core.prepare("DELETE FROM leads WHERE id = ? AND workspace_id = ?").bind(id, ws));
    stmts.push(eventStatement(core, ws, actor.userId, "lead.untracked", id, undefined, at));
  }
  await core.batch(stmts);
  return { ok: true, removed: seen.size };
}

// ---------- update ----------

export type LeadChange = { status?: unknown; ownerId?: unknown; followUpOn?: unknown };

/**
 * Change status, owner and/or follow-up date on one or more leads, as one batch. `versions` (lead id →
 * version the person saw) makes a single-lead change fail with lead_changed if someone else changed it
 * first; bulk changes from a selection apply to the current state.
 */
export async function updateLeads(
  core: Db,
  actor: Actor,
  ws: string,
  rawIds: unknown,
  change: LeadChange,
  versions?: Record<string, number>,
): Promise<{ ok: true; updated: number; unchanged: number; skipped: { notVisible: number; changed: number }; leads: Lead[] } | Fail> {
  const a = await access(core, actor, ws);
  if (!a.ok) return a;
  const list = ids(rawIds, /^lead_[a-z0-9]{1,40}$/);
  if (!Array.isArray(list)) return list;
  const set: { status?: LeadStatus; owner?: string | null; follow?: string | null } = {};
  if (change.status !== undefined) {
    if (!STATUSES.includes(change.status as LeadStatus)) return fail(400, "Choose a status.");
    set.status = change.status as LeadStatus;
  }
  if (change.ownerId !== undefined) {
    if (change.ownerId !== null && (typeof change.ownerId !== "string" || !change.ownerId)) return fail(400, "Choose a teammate.");
    if (change.ownerId !== null) {
      const m = await core.prepare("SELECT 1 AS x FROM workspace_members WHERE workspace_id = ? AND user_id = ?").bind(ws, change.ownerId).first();
      if (!m) return fail(400, "That person isn't a member of this workspace.");
    }
    set.owner = change.ownerId as string | null;
  }
  if (change.followUpOn !== undefined) {
    if (change.followUpOn !== null && (typeof change.followUpOn !== "string" || !DAY.test(change.followUpOn))) return fail(400, "Choose a follow-up date.");
    set.follow = change.followUpOn as string | null;
  }
  if (Object.keys(set).length === 0) return fail(400, "Nothing to change.");
  const seen = await visibleLeads(core, actor, ws, list);
  if (seen.size === 0) return fail(404, "Lead not found.");
  const at = nowIso();
  let changedBySomeoneElse = 0;
  const targets: Row[] = [];
  for (const r of seen.values()) {
    const v = versions?.[r.id];
    if (v !== undefined && v !== r.version) changedBySomeoneElse++;
    else targets.push(r);
  }
  const changes = targets
    .map((r) => {
      const fields: string[] = [];
      const binds: unknown[] = [];
      const events: DbStatement[] = [];
      if (set.status !== undefined && set.status !== r.status) {
        fields.push("status = ?");
        binds.push(set.status);
        events.push(eventStatement(core, ws, actor.userId, "lead.status_changed", r.id, { from: r.status, to: set.status }, at));
      }
      if (set.owner !== undefined && set.owner !== r.owner_id) {
        fields.push("owner_id = ?");
        binds.push(set.owner);
        events.push(eventStatement(core, ws, actor.userId, "lead.assigned", r.id, { from: r.owner_id, to: set.owner }, at));
      }
      if (set.follow !== undefined && set.follow !== r.follow_up_on) {
        fields.push("follow_up_on = ?");
        binds.push(set.follow);
        events.push(eventStatement(core, ws, actor.userId, "lead.follow_up_set", r.id, { from: r.follow_up_on, to: set.follow }, at));
      }
      return { r, fields, binds, events };
    })
    .filter((c) => c.fields.length > 0);
  // Each update re-checks the version it read, so a change made in between is never overwritten.
  const stmts = changes.map((c) =>
    core.prepare(`UPDATE leads SET ${c.fields.join(", ")}, version = version + 1, updated_at = ? WHERE id = ? AND workspace_id = ? AND version = ? RETURNING id`).bind(...c.binds, at, c.r.id, ws, c.r.version),
  );
  let updated = 0;
  if (stmts.length) {
    const res = await core.batch(stmts);
    const applied = changes.filter((_, i) => (res[i]?.results?.length ?? 0) > 0);
    changedBySomeoneElse += changes.length - applied.length;
    updated = applied.length;
    const ev = applied.flatMap((c) => c.events);
    if (ev.length) await core.batch(ev);
  }
  const fresh = await getLeadsById(core, ws, [...seen.keys()]);
  if (list.length === 1 && changedBySomeoneElse === 1) return fail(409, "Someone else changed this lead. It has been reloaded.");
  return { ok: true, updated, unchanged: targets.length - changes.length, skipped: { notVisible: list.length - seen.size, changed: changedBySomeoneElse }, leads: fresh };
}

async function getLeadsById(core: Db, ws: string, leadIds: string[]): Promise<Lead[]> {
  if (!leadIds.length) return [];
  const { results } = await core
    .prepare(`SELECT d.*, (SELECT COUNT(*) FROM lead_notes n WHERE n.lead_id = d.id) AS notes FROM leads d WHERE d.workspace_id = ? AND d.id IN (SELECT value FROM json_each(?))`)
    .bind(ws, j(leadIds))
    .all<Row>();
  return results.map(toLead);
}

// ---------- read ----------

/** Leads this person can see, newest change first (at most MAX_BOARD). `today` is their calendar day. */
export async function listLeads(core: Db, actor: Actor, ws: string, f: LeadFilters, today: string): Promise<{ ok: true; leads: Lead[]; truncated: boolean } | Fail> {
  const a = await access(core, actor, ws);
  if (!a.ok) return a;
  const where = ["d.workspace_id = ?", VISIBLE_REF("d.entity_ref")];
  const binds: unknown[] = [ws, ws, actor.userId];
  if (f.status?.length) {
    const s = f.status.filter((x) => STATUSES.includes(x));
    where.push(`d.status IN (SELECT value FROM json_each(?))`);
    binds.push(j(s));
  }
  const add = (sql: string, ...vals: unknown[]) => {
    where.push(sql);
    binds.push(...vals);
  };
  if (f.owner === "me") add("d.owner_id = ?", actor.userId);
  else if (f.owner === "none") add("d.owner_id IS NULL");
  else if (f.owner) add("d.owner_id = ?", f.owner);
  if (f.followUp === "overdue") add("d.follow_up_on < ? AND d.status NOT IN ('won','lost')", today);
  else if (f.followUp === "today") add("d.follow_up_on = ?", today);
  else if (f.followUp === "week") add("d.follow_up_on BETWEEN ? AND ?", today, addDays(today, 6));
  else if (f.followUp === "none") add("d.follow_up_on IS NULL");
  else if (f.followUp === "any") add("d.follow_up_on IS NOT NULL");
  if (f.listId) {
    where.push(
      "EXISTS (SELECT 1 FROM list_items li JOIN lists l ON l.id = li.list_id WHERE li.entity_ref = d.entity_ref AND l.id = ? AND l.workspace_id = ? AND l.deleted_at IS NULL AND (l.visibility = 'workspace' OR l.created_by = ?))",
    );
    binds.push(f.listId, ws, actor.userId);
  }
  const { results } = await core
    .prepare(`SELECT d.*, (SELECT COUNT(*) FROM lead_notes n WHERE n.lead_id = d.id) AS notes FROM leads d WHERE ${where.join(" AND ")} ORDER BY d.updated_at DESC, d.id LIMIT ?`)
    .bind(...binds, MAX_BOARD + 1)
    .all<Row>();
  return { ok: true, leads: results.slice(0, MAX_BOARD).map(toLead), truncated: results.length > MAX_BOARD };
}

/** The leads for these records (only the ones this person can see), for list pages. */
export async function leadsForRefs(core: Db, actor: Actor, ws: string, refs: string[]): Promise<Map<string, Lead>> {
  if (!refs.length) return new Map();
  const { results } = await core
    .prepare(`SELECT d.*, 0 AS notes FROM leads d WHERE d.workspace_id = ? AND d.entity_ref IN (SELECT value FROM json_each(?)) AND ${VISIBLE_REF("d.entity_ref")}`)
    .bind(ws, j(refs), ws, actor.userId)
    .all<Row>();
  return new Map(results.map((r) => [r.entity_ref, toLead(r)]));
}

/** One lead with its notes and history. */
export async function getLead(core: Db, actor: Actor, ws: string, id: unknown): Promise<{ ok: true; lead: Lead; notes: Note[]; history: HistoryItem[] } | Fail> {
  const a = await access(core, actor, ws);
  if (!a.ok) return a;
  if (typeof id !== "string") return fail(404, "Lead not found.");
  const seen = await visibleLeads(core, actor, ws, [id]);
  const row = seen.get(id);
  if (!row) return fail(404, "Lead not found.");
  const [notes, history] = await Promise.all([
    core
      .prepare(`SELECT n.id, n.author_id, n.body, n.created_at, n.edited_at, coalesce(nullif(trim(u.name), ''), u.email, 'Former member') AS author FROM lead_notes n LEFT JOIN "user" u ON u.id = n.author_id WHERE n.lead_id = ? ORDER BY n.created_at DESC`)
      .bind(id)
      .all<{ id: string; author_id: string; body: string; created_at: string; edited_at: string | null; author: string }>(),
    core
      .prepare(`SELECT e.id, e.action, e.detail, e.created_at, coalesce(nullif(trim(u.name), ''), u.email, 'Former member') AS who FROM workspace_events e LEFT JOIN "user" u ON u.id = e.actor_id WHERE e.workspace_id = ? AND e.target = ? ORDER BY e.created_at DESC LIMIT 100`)
      .bind(ws, id)
      .all<{ id: string; action: string; detail: string | null; created_at: string; who: string }>(),
  ]);
  return {
    ok: true,
    lead: { ...toLead(row), notes: notes.results.length },
    notes: notes.results.map((n) => ({ id: n.id, authorId: n.author_id, authorName: n.author, body: n.body, createdAt: n.created_at, editedAt: n.edited_at, canEdit: n.author_id === actor.userId, canDelete: n.author_id === actor.userId || a.admin })),
    history: history.results.map((h) => ({ id: h.id, action: h.action, actorName: h.who, detail: h.detail ? (JSON.parse(h.detail) as Record<string, unknown>) : null, at: h.created_at })),
  };
}

// ---------- notes ----------

const noteBody = (raw: unknown) => (typeof raw === "string" && raw.trim().length >= 1 && raw.trim().length <= 2000 ? raw.trim() : null);

export async function addNote(core: Db, actor: Actor, ws: string, id: unknown, body: unknown): Promise<{ ok: true; noteId: string } | Fail> {
  const a = await access(core, actor, ws);
  if (!a.ok) return a;
  const text = noteBody(body);
  if (!text) return fail(400, "Write a note of up to 2,000 characters.");
  if (typeof id !== "string" || !(await visibleLeads(core, actor, ws, [id])).has(id)) return fail(404, "Lead not found.");
  const n = noteId();
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO lead_notes (id, lead_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)").bind(n, id, actor.userId, text, at),
    core.prepare("UPDATE leads SET updated_at = ? WHERE id = ?").bind(at, id),
    eventStatement(core, ws, actor.userId, "lead.note_added", id, { note: n }, at),
  ]);
  return { ok: true, noteId: n };
}

async function noteFor(core: Db, actor: Actor, ws: string, rawNote: unknown) {
  if (typeof rawNote !== "string") return null;
  const n = await core.prepare("SELECT n.id, n.lead_id, n.author_id FROM lead_notes n JOIN leads d ON d.id = n.lead_id WHERE n.id = ? AND d.workspace_id = ?").bind(rawNote, ws).first<{ id: string; lead_id: string; author_id: string }>();
  if (!n || !(await visibleLeads(core, actor, ws, [n.lead_id])).has(n.lead_id)) return null;
  return n;
}

export async function editNote(core: Db, actor: Actor, ws: string, rawNote: unknown, body: unknown): Promise<{ ok: true } | Fail> {
  const a = await access(core, actor, ws);
  if (!a.ok) return a;
  const text = noteBody(body);
  if (!text) return fail(400, "Write a note of up to 2,000 characters.");
  const n = await noteFor(core, actor, ws, rawNote);
  if (!n) return fail(404, "Note not found.");
  if (n.author_id !== actor.userId) return fail(403, "Only the person who wrote a note can edit it.");
  const at = nowIso();
  await core.batch([core.prepare("UPDATE lead_notes SET body = ?, edited_at = ? WHERE id = ?").bind(text, at, n.id), eventStatement(core, ws, actor.userId, "lead.note_edited", n.lead_id, { note: n.id }, at)]);
  return { ok: true };
}

export async function deleteNote(core: Db, actor: Actor, ws: string, rawNote: unknown): Promise<{ ok: true } | Fail> {
  const a = await access(core, actor, ws);
  if (!a.ok) return a;
  const n = await noteFor(core, actor, ws, rawNote);
  if (!n) return fail(404, "Note not found.");
  if (n.author_id !== actor.userId && !a.admin) return fail(403, "Only the note's author, or a workspace owner or admin, can delete it.");
  const at = nowIso();
  await core.batch([core.prepare("DELETE FROM lead_notes WHERE id = ?").bind(n.id), eventStatement(core, ws, actor.userId, "lead.note_deleted", n.lead_id, { note: n.id }, at)]);
  return { ok: true };
}

/** Members of the workspace, for owner pickers and names on cards. */
export async function teammates(core: Db, ws: string): Promise<{ id: string; name: string }[]> {
  const { results } = await core
    .prepare(`SELECT u.id, coalesce(nullif(trim(u.name), ''), u.email) AS name FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = ? ORDER BY name`)
    .bind(ws)
    .all<{ id: string; name: string }>();
  return results;
}


/**
 * Apply a change to records (Habibi's confirmed lead actions): records already tracked are updated;
 * records in a visible list but not yet tracked are tracked first; others are skipped and counted.
 */
export async function applyToRecords(core: Db, actor: Actor, ws: string, rawRefs: unknown, change: LeadChange): Promise<{ ok: true; updated: number; tracked: number; skipped: number } | Fail> {
  const refs = ids(rawRefs, REF, 500);
  if (!Array.isArray(refs)) return refs;
  const known = await leadsForRefs(core, actor, ws, refs);
  const missing = refs.filter((r) => !known.has(r));
  let tracked = 0;
  let leadIdsAll = [...known.values()].map((l) => l.id);
  if (missing.length) {
    for (let i = 0; i < missing.length; i += MAX_BATCH) {
      const t = await trackLeads(core, actor, ws, missing.slice(i, i + MAX_BATCH));
      if (t.ok) {
        tracked += t.tracked;
        leadIdsAll = [...new Set([...leadIdsAll, ...t.leadIds])];
      }
    }
  }
  if (!leadIdsAll.length) return fail(404, "None of these records are in a list you can see. Save them to a list first.");
  let updated = 0;
  for (let i = 0; i < leadIdsAll.length; i += MAX_BATCH) {
    const u = await updateLeads(core, actor, ws, leadIdsAll.slice(i, i + MAX_BATCH), change);
    if (!u.ok) return u;
    updated += u.updated;
  }
  return { ok: true, updated, tracked, skipped: refs.length - leadIdsAll.length };
}
