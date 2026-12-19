import type { Metadata } from "next";
import { SettingsPageHeader as PageHeader } from "@/components/settings/kit";
import { can } from "@/lib/workspaces/authz";
import { getPolicy } from "@/lib/workspaces/policies";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { PolicyForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Security policies · UAEGTM" };

// Workspace security policies (C-81): enforced on the server for invitations, exports and reveals.
export default async function PoliciesPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const p = await getPolicy(core, context.workspace.id);
  return (
    <div className="space-y-5">
      <PageHeader title="Security policies" description="Rules for everyone in this workspace. UAEGTM checks them on the server for every invitation, export and reveal." />
      <PolicyForm workspaceId={context.workspace.id} initial={{ inviteDomains: p.inviteDomains.join(", "), exportsAdminsOnly: p.exportsAdminsOnly, revealsAdminsOnly: p.revealsAdminsOnly }} threshold={p.lowCreditThreshold} canManage={can(context.role, "policies.manage")} myDomain={actor.email.split("@").pop() ?? ""} />
    </div>
  );
}
