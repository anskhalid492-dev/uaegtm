import type { Metadata } from "next";
import { IdCard } from "lucide-react";
import { DescriptionList } from "@/components/ui";
import { SettingsPageHeader as PageHeader, SettingsPanel as Panel } from "@/components/settings/kit";
import { formatTimeFor } from "@/lib/account/preferences-shared";
import { getPreferences } from "@/lib/account/preferences";
import { can } from "@/lib/workspaces/authz";
import { ROLE_LABELS } from "@/lib/workspaces/model";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { WorkspaceSettings } from "./settings";
import { WorkspaceLogo } from "./workspace-logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Workspace settings · UAEGTM" };

export default async function SettingsPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const timePrefs = (await getPreferences(core, actor.userId)).time;
  const fmt = (iso: string | null | undefined) => formatTimeFor(iso, timePrefs);
  const ws = context.workspace;
  // The logo flag is read here, not in the workspace service, so the service works on any schema version.
  const [owners, owner, logo] = await Promise.all([
    core.prepare("SELECT COUNT(*) AS n FROM workspace_members WHERE workspace_id = ? AND role = 'owner'").bind(ws.id).first<{ n: number }>(),
    core.prepare(`SELECT u.name, u.email FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = ? AND m.role = 'owner' ORDER BY m.joined_at LIMIT 1`).bind(ws.id).first<{ name: string; email: string }>(),
    core.prepare("SELECT logo_key IS NOT NULL AS has FROM workspaces WHERE id = ?").bind(ws.id).first<{ has: number }>(),
  ]);
  const canEdit = can(context.role, "workspace.update");
  return (
    <div className="space-y-5">
      <PageHeader title="Workspace settings" description={`Your role in ${ws.name}: ${ROLE_LABELS[context.role]}.`} />
      <Panel icon={IdCard} title="Workspace">
        <div className="space-y-5">
          <WorkspaceLogo workspaceId={ws.id} name={ws.name} hasLogo={Boolean(logo?.has)} canEdit={canEdit} />
          <DescriptionList
            columns={2}
            items={[
              { term: "Workspace ID", value: <code className="font-mono text-[13px]">{ws.id}</code> },
              { term: "Owner", value: owner ? `${owner.name || owner.email}` : "—" },
              { term: "Created", value: fmt(ws.created_at) },
              { term: "Your role", value: ROLE_LABELS[context.role] },
            ]}
          />
        </div>
      </Panel>
      <WorkspaceSettings
        workspace={{ id: ws.id, name: ws.name, website: ws.website ?? "", industry: ws.industry ?? "", companySize: ws.company_size ?? "", primaryUse: ws.primary_use ?? "" }}
        canEdit={canEdit}
        canDelete={can(context.role, "workspace.delete")}
        canLeave={context.role !== "owner" || (owners?.n ?? 0) > 1}
      />
    </div>
  );
}
