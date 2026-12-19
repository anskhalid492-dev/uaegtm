import type { Metadata } from "next";
import { FileSpreadsheet } from "lucide-react";
import { SettingsPageHeader as PageHeader, SettingsPanel } from "@/components/settings/kit";
import { StatusBadge } from "@/components/ui";
import { can } from "@/lib/workspaces/authz";
import { getPolicy } from "@/lib/workspaces/policies";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { SlackIntegration } from "./slack";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Integrations · UAEGTM" };

export default async function IntegrationsPage() {
  const { core, context } = await requireActiveWorkspacePage();
  const p = await getPolicy(core, context.workspace.id);
  return (
    <div className="space-y-5">
      <PageHeader title="Integrations" description="Connect UAEGTM to the tools your team already uses." />
      <SlackIntegration workspaceId={context.workspace.id} slack={p.slack} canManage={can(context.role, "policies.manage")} />
      <SettingsPanel icon={FileSpreadsheet} title="CSV export" actions={<StatusBadge tone="ok">Built in</StatusBadge>}>
        <p className="text-sm text-muted">Export people and companies from search or a list, ready for any CRM import (HubSpot, Salesforce, Zoho, Pipedrive). Direct CRM connections aren&rsquo;t available yet.</p>
      </SettingsPanel>
    </div>
  );
}
