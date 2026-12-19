import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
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
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Integrations" description="Connect UAEGTM to the tools your team already uses." />
      <SlackIntegration workspaceId={context.workspace.id} slack={p.slack} canManage={can(context.role, "policies.manage")} />
      <section className="rounded-xl border border-line p-5">
        <h2 className="text-base font-semibold">CSV export</h2>
        <p className="mt-1 text-sm text-muted">Built in. Export people and companies from search or a list, ready for any CRM import (HubSpot, Salesforce, Zoho, Pipedrive). Direct CRM connections aren&rsquo;t available yet.</p>
      </section>
    </div>
  );
}
