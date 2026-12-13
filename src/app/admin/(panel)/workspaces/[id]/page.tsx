import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { ActivityTable, InvitationsTable, MembersTable, NotesPanel, WorkspaceStatusControl } from "@/components/admin/customer-admin";
import { PageHeader, Panel } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { getWorkspaceAdmin, listNotes } from "@/lib/workspaces/admin";
import { PRIMARY_USES } from "@/lib/workspaces/model";

export const dynamic = "force-dynamic";

export default async function WorkspaceAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { id } = await params;
  const core = await getCoreDb();
  const p = await getWorkspaceAdmin(core, id);
  if (!p) notFound();
  const notes = await listNotes(core, "workspace", id);
  const w = p.workspace;
  const row = (k: string, v: React.ReactNode) => (
    <>
      <dt className="text-muted">{k}</dt>
      <dd>{v || "—"}</dd>
    </>
  );
  const changed = w.status_changed_at ? `Changed ${formatUaeTime(w.status_changed_at)} by ${(w.status_changed_by ?? "").replace(/^admin:/, "")}.` : null;
  return (
    <div className="space-y-6">
      <PageHeader title={w.name} description="Workspace profile. There is no way to sign in as a customer; suspension is the only change made here." />
      <Panel title="Status">
        <div className="p-4">
          <WorkspaceStatusControl id={w.id} name={w.name} status={w.status} reason={w.status_reason} changed={changed} />
        </div>
      </Panel>
      <Panel title="Details">
        <dl className="grid grid-cols-[11rem_1fr] gap-y-2 p-4 text-sm">
          {row("Created", formatUaeTime(w.created_at))}
          {row("Website", w.website)}
          {row("Industry", w.industry)}
          {row("Company size", w.company_size ? `${w.company_size} people` : null)}
          {row("Main use", w.primary_use ? PRIMARY_USES[w.primary_use] : null)}
          {row("Workspace ID", <code className="text-xs">{w.id}</code>)}
        </dl>
      </Panel>
      <Panel title={`Members (${p.members.length})`}>
        <MembersTable rows={p.members} />
      </Panel>
      <Panel title="Invitations">
        <InvitationsTable rows={p.invitations} />
      </Panel>
      <Panel title="Activity" description="Everything members did in this workspace, newest first.">
        <ActivityTable rows={p.activity} />
      </Panel>
      <NotesPanel targetType="workspace" targetId={w.id} notes={notes} />
    </div>
  );
}
