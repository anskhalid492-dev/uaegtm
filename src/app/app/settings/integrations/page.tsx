import type { Metadata } from "next";
import { FileSpreadsheet } from "lucide-react";
import { SettingsPageHeader as PageHeader, SettingsPanel } from "@/components/settings/kit";
import { StatusBadge } from "@/components/ui";
import { can } from "@/lib/workspaces/authz";
import { getPolicy } from "@/lib/workspaces/policies";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { connectionsFor } from "@/lib/mcp/connections";
import { appOrigin } from "@/lib/mcp/oauth";
import { getMcpSettings } from "@/lib/mcp/settings";
import { McpIntegration } from "./mcp";
import { SlackIntegration } from "./slack";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Integrations · UAEGTM" };

export default async function IntegrationsPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const env = (await getCloudflareContext({ async: true })).env as unknown as { PUBLIC_APP_URL?: string };
  const [p, mcp, conns] = await Promise.all([getPolicy(core, context.workspace.id), getMcpSettings(core), connectionsFor(core, actor, context.workspace.id)]);
  const active = conns.rows.filter((r) => r.status === "active");
  return (
    <div className="space-y-5">
      <PageHeader title="Integrations" description="Connect UAEGTM to the tools your team already uses." />
      <SlackIntegration workspaceId={context.workspace.id} slack={p.slack} canManage={can(context.role, "policies.manage")} />
      <McpIntegration
        workspaceId={context.workspace.id}
        enabled={mcp.enabled}
        url={`${appOrigin(env)}/mcp`}
        showAll={conns.all}
        connections={active.map((r) => ({ id: r.id, clientName: r.client_name, clientKind: r.client_kind, clientDomain: r.client_domain, userEmail: r.user_email, mine: r.user_id === actor.userId, createdAt: r.created_at, lastUsedAt: r.last_used_at, scopes: JSON.parse(r.scopes) as string[] }))}
      />
      <SettingsPanel icon={FileSpreadsheet} title="CSV export" actions={<StatusBadge tone="ok">Built in</StatusBadge>}>
        <p className="text-sm text-muted">Export people and companies from search or a list, ready for any CRM import (HubSpot, Salesforce, Zoho, Pipedrive). Direct CRM connections aren&rsquo;t available yet.</p>
      </SettingsPanel>
    </div>
  );
}
