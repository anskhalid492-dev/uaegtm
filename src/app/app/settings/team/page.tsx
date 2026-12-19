import type { Metadata } from "next";
import { StatCard } from "@/components/ui";
import { SettingsPageHeader as PageHeader } from "@/components/settings/kit";
import { can, canChangeRole, canRemove, invitableRoles } from "@/lib/workspaces/authz";
import { listWorkspaceInvitations } from "@/lib/workspaces/invitations";
import { ROLES } from "@/lib/workspaces/model";
import { listMembers } from "@/lib/workspaces/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { TeamManager, type TeamInvitation, type TeamMember } from "./team";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Team · UAEGTM" };

export default async function TeamPage() {
  const { core, actor, context } = await requireActiveWorkspacePage();
  const ws = context.workspace;
  const me = context.role;
  const [m, inv, seen] = await Promise.all([
    listMembers(core, actor, ws.id),
    listWorkspaceInvitations(core, actor, ws.id),
    // "Last active" = the newest sign-in session activity. Expired sessions are cleaned up nightly, so
    // someone inactive for longer than a session lasts shows no date.
    core
      .prepare(`SELECT s."userId" AS user_id, MAX(s."updatedAt") AS at FROM "session" s JOIN workspace_members m ON m.user_id = s."userId" AND m.workspace_id = ? GROUP BY s."userId"`)
      .bind(ws.id)
      .all<{ user_id: string; at: string }>(),
  ]);
  const lastSeen = new Map(seen.results.map((r) => [r.user_id, r.at]));
  const members: TeamMember[] = m.ok
    ? m.members.map((r) => ({
        userId: r.user_id,
        name: r.name,
        email: r.email,
        role: r.role,
        joinedAt: r.joined_at,
        lastActiveAt: lastSeen.get(r.user_id) ?? null,
        isMe: r.user_id === actor.userId,
        roleOptions: r.user_id === actor.userId ? [] : ROLES.filter((next) => next !== r.role && canChangeRole(me, r.role, next)),
        canRemove: r.user_id !== actor.userId && canRemove(me, r.role),
      }))
    : [];
  const owners = members.filter((x) => x.role === "owner").length;
  const invitations: TeamInvitation[] = inv.ok
    ? inv.invitations.map((i) => ({ id: i.id, email: i.email, role: i.role ?? "member", sentAt: i.last_sent_at, expiresAt: i.expires_at, canManage: invitableRoles(me).includes(i.role ?? "member") }))
    : [];

  return (
    <div>
      <PageHeader title="Team & permissions" description={`People who can use ${ws.name}. Owners manage everything, admins manage people, members use the product.`} />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Members" value={members.length} />
        <StatCard label="Pending invitations" value={invitations.length} />
        <StatCard label="Owners and admins" value={members.filter((x) => x.role !== "member").length} />
        <StatCard label="Member role" value={members.filter((x) => x.role === "member").length} />
      </div>
      <TeamManager
        workspaceId={ws.id}
        workspaceName={ws.name}
        myRole={me}
        members={members}
        invitations={invitations}
        canInvite={can(me, "members.invite")}
        inviteRoles={invitableRoles(me).filter((r) => r !== "owner")}
        canTransfer={can(me, "ownership.transfer")}
        canLeave={me !== "owner" || owners > 1}
      />
    </div>
  );
}
