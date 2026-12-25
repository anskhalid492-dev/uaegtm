import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Activity, Coins, Kanban, MailOpen, Plug, Settings2, UsersRound } from "lucide-react";
import { Button, buttonClass, cx, EmptyState, Field, Icon, Input, Select } from "@/components/ui";
import { SettingsPageHeader as PageHeader } from "@/components/settings/kit";
import { formatTimeFor } from "@/lib/account/preferences-shared";
import { getPreferences } from "@/lib/account/preferences";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Activity log · UAEGTM" };

const PAGE = 50;
// Workspace events recorded by the workspace service (append-only). Labels for the actions we record;
// anything else shows its code so nothing is hidden.
const LABELS: Record<string, string> = {
  "workspace.created": "Created the workspace",
  "workspace.updated": "Updated workspace details",
  "workspace.logo_changed": "Changed the workspace logo",
  "workspace.logo_removed": "Removed the workspace logo",
  "workspace.suspended": "Workspace suspended",
  "workspace.reactivated": "Workspace reactivated",
  "workspace.restricted": "Workspace restricted by UAEGTM",
  "workspace.restriction_lifted": "Workspace restriction lifted by UAEGTM",
  "credits.workspace_limit_changed": "Workspace monthly credit limit changed by UAEGTM",
  "invitation.created": "Invited",
  "invitation.resent": "Resent an invitation to",
  "invitation.revoked": "Cancelled the invitation for",
  "invitation.accepted": "Joined the workspace",
  "member.removed": "Removed",
  "member.left": "Left the workspace",
  "member.role_changed": "Changed the role of",
  "ownership.transferred": "Transferred ownership to",
  "credits.member_limit_changed": "Changed the spending limit of",
  "credits.member_spending_paused": "Paused credit spending for",
  "credits.member_spending_resumed": "Resumed credit spending for",
  "credits.owner_limit_changed": "Changed the workspace monthly spending limit",
  "credits.owner_limit_removed": "Removed the workspace monthly spending limit",
  "workspace.policy_changed": "Changed the security policies",
  "integration.slack_connected": "Connected Slack",
  "integration.slack_updated": "Changed the Slack notifications",
  "integration.slack_disconnected": "Disconnected Slack",
  "integration.mcp_connected": "Connected an AI assistant",
  "integration.mcp_disconnected": "Disconnected an AI assistant",
  "lead.tracked": "Started tracking a lead",
  "lead.untracked": "Stopped tracking a lead",
  "lead.status_changed": "Changed a lead's status",
  "lead.assigned": "Changed a lead's owner",
  "lead.follow_up_set": "Set a lead's follow-up date",
  "lead.note_added": "Added a note to a lead",
  "lead.note_edited": "Edited a note on a lead",
  "lead.note_deleted": "Deleted a note on a lead",
};

// Categories for the filter and summaries, by action prefix (the action codes the service records).
const TYPES = {
  members: { label: "Members", icon: UsersRound, prefixes: ["member.", "ownership.", "invitation.accepted"] },
  invitations: { label: "Invitations", icon: MailOpen, prefixes: ["invitation.created", "invitation.resent", "invitation.revoked"] },
  settings: { label: "Settings", icon: Settings2, prefixes: ["workspace."] },
  credits: { label: "Credits", icon: Coins, prefixes: ["credits."] },
  integrations: { label: "Integrations", icon: Plug, prefixes: ["integration."] },
  leads: { label: "Leads", icon: Kanban, prefixes: ["lead."] },
} as const;
type TypeKey = keyof typeof TYPES;
const typeOf = (action: string): TypeKey | null => (Object.keys(TYPES) as TypeKey[]).find((k) => TYPES[k].prefixes.some((p) => action.startsWith(p))) ?? null;
/** The start of the summaries' window (outside render, so the page stays a pure function of its inputs). */
function daysAgo(n: number) {
  return new Date(Date.now() - n * 86_400_000).toISOString();
}
const likeFor = (k: TypeKey) => TYPES[k].prefixes.map((p) => (p.endsWith(".") ? `${p}%` : p));

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ before?: string; type?: string; q?: string }> }) {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const timePrefs = (await getPreferences(core, actor.userId)).time;
  const fmt = (iso: string | null | undefined) => formatTimeFor(iso, timePrefs);
  if (!can(context.role, "workspace.update")) notFound();
  const sp = await searchParams;
  const cursor = sp.before && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(sp.before) ? sp.before : null;
  const type = sp.type && sp.type in TYPES ? (sp.type as TypeKey) : null;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const ws = context.workspace.id;

  // Filters run on the server: category (action prefixes) and a name or email of who did it or to whom.
  const where = ["e.workspace_id = ?"];
  const args: (string | number)[] = [ws];
  if (type) {
    where.push(`(${likeFor(type).map(() => "e.action LIKE ?").join(" OR ")})`);
    args.push(...likeFor(type));
  }
  if (q) {
    where.push("(a.name LIKE ? OR a.email LIKE ? OR t.name LIKE ? OR t.email LIKE ? OR e.target LIKE ?)");
    const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    args.push(like, like, like, like, like);
  }
  if (cursor) {
    where.push("e.created_at < ?");
    args.push(cursor);
  }
  const since = daysAgo(30);
  const [{ results }, counts] = await Promise.all([
    core
      .prepare(
        `SELECT e.id, e.action, e.target, e.created_at, a.name AS actor_name, a.email AS actor_email, t.name AS target_name, t.email AS target_email
           FROM workspace_events e LEFT JOIN "user" a ON a.id = e.actor_id LEFT JOIN "user" t ON t.id = e.target
          WHERE ${where.map((w) => w.replace(/ LIKE \?/g, " LIKE ? ESCAPE '\\'")).join(" AND ")} ORDER BY e.created_at DESC LIMIT ?`,
      )
      .bind(...args, PAGE + 1)
      .all<{ id: string; action: string; target: string | null; created_at: string; actor_name: string | null; actor_email: string | null; target_name: string | null; target_email: string | null }>(),
    core.prepare("SELECT action, COUNT(*) AS n FROM workspace_events WHERE workspace_id = ? AND created_at >= ? GROUP BY action").bind(ws, since).all<{ action: string; n: number }>(),
  ]);
  const summary = new Map<TypeKey, number>();
  for (const c of counts.results) {
    const k = typeOf(c.action);
    if (k) summary.set(k, (summary.get(k) ?? 0) + c.n);
  }
  const rows = results.slice(0, PAGE);
  const more = results.length > PAGE;
  const href = (o: { type?: TypeKey | null; before?: string | null }) => {
    const p = new URLSearchParams();
    const t = o.type === undefined ? type : o.type;
    if (t) p.set("type", t);
    if (q) p.set("q", q);
    if (o.before) p.set("before", o.before);
    const s = p.toString();
    return `/app/settings/activity${s ? `?${s}` : ""}`;
  };
  const filtered = Boolean(type || q);
  return (
    <div className="space-y-5">
      <PageHeader title="Activity log" description="Who changed what in this workspace: members, invitations, roles and settings." />

      <section aria-label="Last 30 days" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {(Object.keys(TYPES) as TypeKey[]).map((k) => (
          <Link key={k} href={href({ type: type === k ? null : k })} aria-current={type === k ? "true" : undefined} className={cx("rounded-xl border px-3.5 py-3 transition-colors motion-reduce:transition-none", type === k ? "border-forest bg-[#e9f5ee]" : "border-line bg-white hover:border-mint-line hover:bg-mint")}>
            <span className="flex items-center gap-2 text-[12.5px] font-semibold text-[#4a524e]">
              <Icon icon={TYPES[k].icon} className="h-4 w-4 text-forest" />
              {TYPES[k].label}
            </span>
            <span className="mt-1 block text-[22px] font-bold tabular-nums">{(summary.get(k) ?? 0).toLocaleString("en-US")}</span>
            <span className="block text-[11.5px] text-muted">last 30 days</span>
          </Link>
        ))}
      </section>

      <form method="get" action="/app/settings/activity" role="search" className="flex flex-wrap items-end gap-2">
        <Field label="Search by person" className="min-w-56 flex-1">
          <Input name="q" type="search" defaultValue={q} placeholder="Name or email" />
        </Field>
        <Field label="Type" className="w-48">
          <Select name="type" defaultValue={type ?? ""}>
            <option value="">All activity</option>
            {(Object.keys(TYPES) as TypeKey[]).map((k) => (
              <option key={k} value={k}>
                {TYPES[k].label}
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" variant="secondary">
          Apply
        </Button>
        {filtered && (
          <Link href="/app/settings/activity" className={buttonClass({ variant: "quiet" })}>
            Clear
          </Link>
        )}
      </form>

      {rows.length === 0 ? (
        <EmptyState title={filtered ? "No activity matches" : "No activity yet"} body={filtered ? "Try another name or type." : "Changes to members, invitations and settings will appear here."} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line focus-visible:outline-2 focus-visible:outline-brand-green" role="region" aria-label="Activity" tabIndex={0}>
          <table className="w-full min-w-[560px] border-separate border-spacing-0 text-[13.5px]">
            <caption className="sr-only">Workspace activity, newest first</caption>
            <thead>
              <tr className="text-start text-[12.5px] text-[#2f3633]">
                <th scope="col" className="border-b border-line bg-[#f6faf7] px-4 py-2.5 text-start font-semibold">Activity</th>
                <th scope="col" className="border-b border-line bg-[#f6faf7] px-4 py-2.5 text-start font-semibold">Type</th>
                <th scope="col" className="border-b border-line bg-[#f6faf7] px-4 py-2.5 text-end font-semibold">When</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const who = r.actor_name || r.actor_email || "UAEGTM";
                const whom = r.target_name || r.target_email || (r.target?.includes("@") ? r.target : null);
                const label = LABELS[r.action] ?? r.action;
                const showTarget = whom && !["invitation.accepted", "member.left", "workspace.created", "workspace.updated"].includes(r.action);
                const k = typeOf(r.action);
                return (
                  <tr key={r.id} className="hover:bg-mint">
                    <td className="border-b border-[#edf0ee] px-4 py-2.5">
                      <span className="flex items-center gap-3">
                        <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#e9f5ee] text-forest">
                          <Icon icon={k ? TYPES[k].icon : Activity} className="h-4 w-4" />
                        </span>
                        <span>
                          <span className="font-semibold">{who}</span> {label.charAt(0).toLowerCase() + label.slice(1)}
                          {showTarget && <span className="font-semibold"> {whom}</span>}
                        </span>
                      </span>
                    </td>
                    <td className="border-b border-[#edf0ee] px-4 py-2.5 text-muted">{k ? TYPES[k].label : "Other"}</td>
                    <td className="border-b border-[#edf0ee] px-4 py-2.5 text-end whitespace-nowrap text-muted">
                      <time dateTime={r.created_at}>{fmt(r.created_at)}</time>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {(more || cursor) && (
        <nav aria-label="Pages" className="flex gap-2">
          {cursor && <Link className={buttonClass({ variant: "secondary", size: "sm" })} href={href({})}>Newest</Link>}
          {more && <Link className={buttonClass({ variant: "secondary", size: "sm" })} href={href({ before: rows[rows.length - 1].created_at })}>Older</Link>}
        </nav>
      )}
    </div>
  );
}
