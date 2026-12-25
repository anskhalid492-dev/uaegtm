import type { Metadata } from "next";
import { BellRing, Gauge } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClass, Credits, StatCard } from "@/components/ui";
import { SettingsPageHeader as PageHeader, SettingsPanel as Panel } from "@/components/settings/kit";
import { creditSummary } from "@/lib/credits/reports";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { getPolicy } from "@/lib/workspaces/policies";
import { LowCreditAlert } from "./alert";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Credits · UAEGTM" };

// Workspace credits and who may spend them. Balances come from the credit service's reports;
// limits change only through the credits.set_member_limit action (owner only, checked on the server).
export default async function CreditSettingsPage() {
  const { core, context } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  if (!can(context.role, "credits.view")) notFound();
  const [summary, policy] = await Promise.all([creditSummary(core, ws), getPolicy(core, ws)]);
  return (
    <div className="space-y-5">
      <PageHeader title="Credits" description="The workspace balance, reservations and the low balance alert." actions={<Link href="/app/credits" className={buttonClass({ variant: "secondary", size: "sm" })}>Usage & transactions</Link>} />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Available" value={<Credits value={summary.available} />} />
        <StatCard label="Reserved for running jobs" value={<Credits value={summary.reserved} />} />
        <StatCard label="Used to date" value={<Credits value={summary.consumed} />} />
      </div>
      <Panel icon={BellRing} title="Low balance alert">
        <LowCreditAlert workspaceId={ws} policy={policy} canManage={can(context.role, "policies.manage")} />
      </Panel>
      <Panel icon={Gauge} title="Spending limits" description="Monthly limits for the workspace and each member, with alerts at 80% and 100%.">
        <div className="px-5 pb-5 pt-3"><Link href="/app/settings/spending" className={buttonClass({ variant: "secondary", size: "sm" })}>Open spending limits</Link></div>
      </Panel>
    </div>
  );
}
