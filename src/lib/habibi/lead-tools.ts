// Habibi's lead tools (P-22): propose a lead change for the selected records, or show leads on the
// pipeline. Nothing changes here: a change is a confirm card whose button calls the existing
// lead.apply action (same session, workspace and permission checks). Teammate names are matched on
// our server; the AI provider never sees member emails, notes or contact values.

import { leadsForRefs, listLeads, teammates } from "@/lib/leads/service";
import { STATUS_LABELS, type LeadStatus } from "@/lib/leads/shared";
import type { Interpretation } from "./interpret";
import type { ToolAnswer, ToolCtx } from "./tools";

const n = (x: number) => x.toLocaleString("en-US");
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const day = (d: Date) => d.toISOString().slice(0, 10);
export const formatDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** A follow-up date from what the model or the customer wrote, relative to `today` (YYYY-MM-DD). */
export function parseFollowUp(text: string, today: string): { day: string } | { clear: true } | null {
  const t = text.trim().toLowerCase();
  if (!t) return null;
  if (/^(clear|none|remove|no date|no follow-?up)$/.test(t)) return { clear: true };
  const base = new Date(`${today}T00:00:00Z`);
  const plus = (k: number) => {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() + k);
    return { day: day(d) };
  };
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    const d = new Date(`${t}T00:00:00Z`);
    return Number.isNaN(d.getTime()) || day(d) !== t || t < today ? null : { day: t };
  }
  if (t === "today") return plus(0);
  if (t === "tomorrow") return plus(1);
  const inN = t.match(/^in (\d{1,3}) (day|days|week|weeks)$/);
  if (inN) return plus(Number(inN[1]) * (inN[2].startsWith("week") ? 7 : 1));
  if (t === "next week") return plus(7);
  const wd = t.match(/^(next |this |on )?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/);
  if (wd) {
    const target = DAYS.indexOf(wd[2]);
    let k = (target - base.getUTCDay() + 7) % 7;
    if (k === 0 || wd[1] === "next ") k = k === 0 ? 7 : k;
    return plus(k);
  }
  return null;
}

/** The teammate meant by a typed name: "me", "nobody", or one member by name or email. */
async function resolveOwner(ctx: ToolCtx, typed: string): Promise<{ id: string | null; name: string } | { ambiguous: string[] } | { notFound: true } | null> {
  const t = typed.trim().toLowerCase();
  if (!t) return null;
  if (["me", "myself", "i"].includes(t)) return { id: ctx.actor.userId, name: "you" };
  if (["nobody", "no one", "none", "unassigned", "unassign"].includes(t)) return { id: null, name: "nobody" };
  const mates = await teammates(ctx.core, ctx.workspaceId);
  const exact = mates.filter((m) => m.name.toLowerCase() === t);
  const hits = exact.length ? exact : mates.filter((m) => m.name.toLowerCase().split(/[\s@.]+/).some((w) => w === t) || m.name.toLowerCase().startsWith(t));
  if (hits.length === 1) return { id: hits[0].id, name: hits[0].name };
  if (hits.length > 1) return { ambiguous: hits.slice(0, 5).map((h) => h.name) };
  return { notFound: true };
}

export async function proposeLeadUpdate(ctx: ToolCtx, r: Interpretation, selected: string[], today: string): Promise<ToolAnswer> {
  if (!selected.length) return { reply: "Select the records first (tick them in a search or a list), then ask me again.", cards: [] };
  const change: { status?: LeadStatus; ownerId?: string | null; followUpOn?: string | null } = {};
  const parts: string[] = [];
  if (r.lead.status) {
    change.status = r.lead.status;
    parts.push(`mark as ${STATUS_LABELS[r.lead.status]}`);
  }
  if (r.target) {
    const o = await resolveOwner(ctx, r.target);
    if (o && "ambiguous" in o)
      return {
        reply: `More than one teammate matches "${r.target}". Which one?`,
        cards: [{ kind: "options", title: "Assign to", items: o.ambiguous.map((name) => ({ label: name, message: `Assign these leads to ${name}` })) }],
      };
    if (o && "notFound" in o) return { reply: `I couldn't find a teammate called "${r.target}" in this workspace.`, cards: [] };
    if (o) {
      change.ownerId = o.id;
      parts.push(o.id === null ? "unassign" : `assign to ${o.name}`);
    }
  }
  if (r.lead.followUp) {
    const f = parseFollowUp(r.lead.followUp, today);
    if (!f) return { reply: `I couldn't read "${r.lead.followUp}" as a date from today on. Try "next Monday" or a date like 2026-12-28.`, cards: [] };
    if ("clear" in f) {
      change.followUpOn = null;
      parts.push("clear the follow-up date");
    } else {
      change.followUpOn = f.day;
      parts.push(`follow up on ${formatDay(f.day)}`);
    }
  }
  if (!parts.length) return { reply: "What should I change: the status, the owner or the follow-up date?", cards: [] };

  // Counts from the database: already tracked, trackable (in a list this person can see), skipped.
  const known = await leadsForRefs(ctx.core, ctx.actor, ctx.workspaceId, selected);
  const { results } = await ctx.core
    .prepare(
      "SELECT COUNT(DISTINCT j.value) AS n FROM json_each(?) j WHERE EXISTS (SELECT 1 FROM list_items li JOIN lists l ON l.id = li.list_id WHERE li.entity_ref = j.value AND l.workspace_id = ? AND l.deleted_at IS NULL AND (l.visibility = 'workspace' OR l.created_by = ?))",
    )
    .bind(JSON.stringify(selected), ctx.workspaceId, ctx.actor.userId)
    .all<{ n: number }>();
  const inLists = results[0]?.n ?? 0;
  const willTrack = inLists - known.size;
  const skipped = selected.length - inLists;
  if (inLists === 0) return { reply: `None of the ${n(selected.length)} selected records are in a list you can see. Save them to a list first, then I can track them as leads.`, cards: [] };
  const what = parts.join(", ");
  const summary = `For ${n(inLists)} ${inLists === 1 ? "lead" : "leads"}: ${what}.`;
  const notes = [willTrack > 0 ? `${n(willTrack)} ${willTrack === 1 ? "isn't" : "aren't"} tracked yet and will be added to the pipeline as New first.` : "", skipped > 0 ? `${n(skipped)} ${skipped === 1 ? "isn't" : "aren't"} in any list you can see and will be skipped.` : ""].filter(Boolean).join(" ");
  return {
    reply: `${summary}${notes ? ` ${notes}` : ""} Nothing changes until you confirm.`,
    cards: [{ kind: "confirm", summary: `${summary}${notes ? ` ${notes}` : ""}`, confirmLabel: "Apply to leads", request: { action: "lead.apply", refs: selected, ...change }, done: "Leads updated." }],
  };
}

export async function showLeads(ctx: ToolCtx, r: Interpretation, today: string): Promise<ToolAnswer> {
  const q = new URLSearchParams();
  const mine = ["me", "my", "mine", "myself"].includes(r.target.trim().toLowerCase());
  if (r.lead.status) q.set("status", r.lead.status);
  if (mine) q.set("owner", "me");
  if (r.lead.view) q.set("followUp", r.lead.view);
  const res = await listLeads(ctx.core, ctx.actor, ctx.workspaceId, { status: r.lead.status ? [r.lead.status] : undefined, owner: mine ? "me" : undefined, followUp: r.lead.view ?? undefined }, today);
  if (!res.ok) return { reply: res.error, cards: [] };
  const count = res.leads.length;
  const desc = [r.lead.view === "overdue" ? "overdue follow-ups" : r.lead.view === "today" ? "follow-ups due today" : r.lead.view === "week" ? "follow-ups in the next 7 days" : "leads", r.lead.status ? `in ${STATUS_LABELS[r.lead.status]}` : "", mine ? "assigned to you" : ""].filter(Boolean).join(" ");
  const href = `/app/lists/pipeline${q.toString() ? `?${q}` : ""}`;
  const one = count === 1 && !res.truncated;
  const said = one ? desc.replace("follow-ups", "follow-up").replace(/^leads/, "lead") : desc;
  return {
    reply: count ? `You have ${res.truncated ? "more than 1,000" : n(count)} ${said}.` : `You have no ${desc}.`,
    cards: [{ kind: "link", label: "Open the pipeline with these filters", href }],
  };
}
