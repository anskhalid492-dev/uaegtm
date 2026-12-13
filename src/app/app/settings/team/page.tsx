import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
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
  const [m, inv] = await Promise.all([listMembers(core, actor, ws.id), listWorkspaceInvitations(core, actor, ws.id)]);
  const members: TeamMember[] = m.ok
    ? m.members.map((r) => ({
        userId: r.user_id,
        name: r.name,
        email: r.email,
        role: r.role,
        joinedAt: r.joined_at,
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
    <div className="max-w-5xl">
      <PageHeader title="Team" description={`People who can use ${ws.name}. Owners manage everything, admins manage people, members use the product.`} />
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
