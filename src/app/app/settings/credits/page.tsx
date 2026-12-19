import type { Metadata } from "next";
import { BellRing, UsersRound } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClass, Credits, StatCard } from "@/components/ui";
import { SettingsPageHeader as PageHeader, SettingsPanel as Panel } from "@/components/settings/kit";
import { creditSummary, memberLimits } from "@/lib/credits/reports";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { getPolicy } from "@/lib/workspaces/policies";
import { LowCreditAlert } from "./alert";
import { MemberLimits } from "./member-limits";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Credits & spending · UAEGTM" };

// Workspace credits and who may spend them. Balances come from the credit service's reports;
// limits change only through the credits.set_member_limit action (owner only, checked on the server).
export default async function CreditSettingsPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  if (!can(context.role, "credits.view")) notFound();
  const seeTeam = can(context.role, "credits.view_team");
  const [summary, limits, policy] = await Promise.all([creditSummary(core, ws), seeTeam ? memberLimits(core, ws) : Promise.resolve([]), getPolicy(core, ws)]);
  const canManage = can(context.role, "credits.manage_limits");
  return (
    <div className="space-y-5">
      <PageHeader title="Credits & spending" description="The workspace balance and how much each member can spend." actions={<Link href="/app/credits" className={buttonClass({ variant: "secondary", size: "sm" })}>Usage & transactions</Link>} />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Available" value={<Credits value={summary.available} />} />
        <StatCard label="Reserved for running jobs" value={<Credits value={summary.reserved} />} />
        <StatCard label="Used to date" value={<Credits value={summary.consumed} />} />
      </div>
      <Panel icon={BellRing} title="Low balance alert">
        <LowCreditAlert workspaceId={ws} policy={policy} canManage={can(context.role, "policies.manage")} />
      </Panel>
      {seeTeam ? (
        <Panel icon={UsersRound} title="Member spending" description={canManage ? "Turn spending off for someone or set a monthly limit (UAE calendar month). Limits are enforced by the database." : "Only the workspace owner can change these."}>
          <MemberLimits workspaceId={ws} rows={limits} canManage={canManage} selfId={actor.userId} />
        </Panel>
      ) : (
        <p className="text-sm text-muted">Your owner or an admin can see how the team spends credits.</p>
      )}
    </div>
  );
}
