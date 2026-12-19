// Recorded activity about one record in a workspace, for its profile page: when it was added to the
// lists this person can see (and by whom), and its lead events (C-85). Real rows only, newest first.
import type { Db } from "@/lib/db/types";
import { isStatus, STATUS_LABELS } from "@/lib/leads/shared";
import type { Actor } from "@/lib/workspaces/model";

export type RecordEvent = { id: string; kind: "list_added" | "lead"; text: string; who: string; at: string; href?: string };

const LEAD_TEXT: Record<string, (d: Record<string, unknown>) => string> = {
  "lead.tracked": () => "started tracking as a lead",
  "lead.status_changed": (d) => `moved the lead to ${isStatus(d.to) ? STATUS_LABELS[d.to] : "another status"}`,
  "lead.assigned": (d) => (d.to ? "changed the lead owner" : "unassigned the lead"),
  "lead.follow_up_set": (d) => (d.to ? `set a follow-up for ${String(d.to)}` : "cleared the follow-up date"),
  "lead.note_added": () => "added a note",
  "lead.note_edited": () => "edited a note",
  "lead.note_deleted": () => "deleted a note",
};

export async function recordActivity(core: Db, actor: Actor, ws: string, ref: string, leadId: string | null, limit = 8): Promise<RecordEvent[]> {
  const who = `coalesce(nullif(trim(u.name), ''), u.email, 'Former member')`;
  const [lists, lead] = await Promise.all([
    core
      .prepare(
        `SELECT l.id, l.name, li.added_at, ${who} AS who FROM list_items li JOIN lists l ON l.id = li.list_id LEFT JOIN "user" u ON u.id = li.added_by
          WHERE li.entity_ref = ? AND l.workspace_id = ? AND l.deleted_at IS NULL AND (l.visibility = 'workspace' OR l.created_by = ?) ORDER BY li.added_at DESC LIMIT ?`,
      )
      .bind(ref, ws, actor.userId, limit)
      .all<{ id: string; name: string; added_at: string; who: string }>(),
    leadId
      ? core
          .prepare(`SELECT e.id, e.action, e.detail, e.created_at, ${who} AS who FROM workspace_events e LEFT JOIN "user" u ON u.id = e.actor_id WHERE e.workspace_id = ? AND e.target = ? ORDER BY e.created_at DESC LIMIT ?`)
          .bind(ws, leadId, limit)
          .all<{ id: string; action: string; detail: string | null; created_at: string; who: string }>()
      : Promise.resolve({ results: [] as { id: string; action: string; detail: string | null; created_at: string; who: string }[] }),
  ]);
  const out: RecordEvent[] = [
    ...lists.results.map((l) => ({ id: `li-${l.id}`, kind: "list_added" as const, text: `added to "${l.name}"`, who: l.who, at: l.added_at, href: `/app/lists/${l.id}` })),
    ...lead.results.filter((e) => e.action in LEAD_TEXT).map((e) => ({ id: e.id, kind: "lead" as const, text: LEAD_TEXT[e.action](e.detail ? (JSON.parse(e.detail) as Record<string, unknown>) : {}), who: e.who, at: e.created_at })),
  ];
  return out.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
