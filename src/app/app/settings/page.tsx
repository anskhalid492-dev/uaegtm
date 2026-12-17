import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { can } from "@/lib/workspaces/authz";
import { ROLE_LABELS } from "@/lib/workspaces/model";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { WorkspaceSettings } from "./settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Workspace settings · UAEGTM" };

export default async function SettingsPage() {
  const { core, context } = await requireActiveWorkspacePage();
  const ws = context.workspace;
  const owners = await core.prepare("SELECT COUNT(*) AS n FROM workspace_members WHERE workspace_id = ? AND role = 'owner'").bind(ws.id).first<{ n: number }>();
  return (
    <div className="max-w-5xl">
      <PageHeader title="Workspace settings" description={`Your role in ${ws.name}: ${ROLE_LABELS[context.role]}.`} />
      <WorkspaceSettings
        workspace={{ id: ws.id, name: ws.name, website: ws.website ?? "", industry: ws.industry ?? "", companySize: ws.company_size ?? "", primaryUse: ws.primary_use ?? "" }}
        canEdit={can(context.role, "workspace.update")}
        canDelete={can(context.role, "workspace.delete")}
        canLeave={context.role !== "owner" || (owners?.n ?? 0) > 1}
      />
    </div>
  );
}
