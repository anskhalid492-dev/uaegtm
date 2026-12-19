import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClass, EmptyState, PageHeader } from "@/components/ui";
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
  "invitation.created": "Invited",
  "invitation.resent": "Resent an invitation to",
  "invitation.revoked": "Cancelled the invitation for",
  "invitation.accepted": "Joined the workspace",
  "member.removed": "Removed",
  "member.left": "Left the workspace",
  "member.role_changed": "Changed the role of",
  "ownership.transferred": "Transferred ownership to",
  "credits.member_limit_changed": "Changed the spending limit of",
  "workspace.policy_changed": "Changed the security policies",
  "integration.slack_connected": "Connected Slack",
  "integration.slack_updated": "Changed the Slack notifications",
  "integration.slack_disconnected": "Disconnected Slack",
};

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const timePrefs = (await getPreferences(core, actor.userId)).time;
  const fmt = (iso: string | null | undefined) => formatTimeFor(iso, timePrefs);
  if (!can(context.role, "workspace.update")) notFound();
  const before = (await searchParams).before;
  const cursor = before && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(before) ? before : null;
  const { results } = await core
    .prepare(
      `SELECT e.id, e.action, e.target, e.created_at, a.name AS actor_name, a.email AS actor_email, t.name AS target_name, t.email AS target_email
         FROM workspace_events e LEFT JOIN "user" a ON a.id = e.actor_id LEFT JOIN "user" t ON t.id = e.target
        WHERE e.workspace_id = ? ${cursor ? "AND e.created_at < ?" : ""} ORDER BY e.created_at DESC LIMIT ?`,
    )
    .bind(...(cursor ? [context.workspace.id, cursor, PAGE + 1] : [context.workspace.id, PAGE + 1]))
    .all<{ id: string; action: string; target: string | null; created_at: string; actor_name: string | null; actor_email: string | null; target_name: string | null; target_email: string | null }>();
  const rows = results.slice(0, PAGE);
  const more = results.length > PAGE;
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Activity log" description="Who changed what in this workspace: members, invitations, roles and settings." />
      {rows.length === 0 ? (
        <EmptyState title="No activity yet" body="Changes to members, invitations and settings will appear here." />
      ) : (
        <ol className="divide-y divide-line rounded-lg border border-line">
          {rows.map((r) => {
            const who = r.actor_name || r.actor_email || "UAEGTM";
            const whom = r.target_name || r.target_email || (r.target?.includes("@") ? r.target : null);
            const label = LABELS[r.action] ?? r.action;
            const showTarget = whom && !["invitation.accepted", "member.left", "workspace.created", "workspace.updated"].includes(r.action);
            return (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm">
                <span>
                  <span className="font-medium">{who}</span> {label.charAt(0).toLowerCase() + label.slice(1)}
                  {showTarget && <span className="font-medium"> {whom}</span>}
                </span>
                <time dateTime={r.created_at} className="text-xs text-muted">{fmt(r.created_at)}</time>
              </li>
            );
          })}
        </ol>
      )}
      {(more || cursor) && (
        <div className="flex gap-2">
          {cursor && <Link className={buttonClass({ variant: "secondary", size: "sm" })} href="/app/settings/activity">Newest</Link>}
          {more && <Link className={buttonClass({ variant: "secondary", size: "sm" })} href={`/app/settings/activity?before=${encodeURIComponent(rows[rows.length - 1].created_at)}`}>Older</Link>}
        </div>
      )}
    </div>
  );
}
