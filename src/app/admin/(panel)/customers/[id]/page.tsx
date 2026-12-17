import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { ActivityTable, InvitationsTable, NotesPanel } from "@/components/admin/customer-admin";
import { STATUS_TONE } from "@/components/admin/status-tones";
import { PageHeader, Panel, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { getCustomer, listNotes } from "@/lib/workspaces/admin";
import { ROLE_LABELS } from "@/lib/workspaces/model";

export const dynamic = "force-dynamic";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { id } = await params;
  const core = await getCoreDb();
  const c = await getCustomer(core, id);
  if (!c) notFound();
  const notes = await listNotes(core, "customer", id);
  const row = (k: string, v: React.ReactNode) => (
    <>
      <dt className="text-muted">{k}</dt>
      <dd>{v}</dd>
    </>
  );
  return (
    <div className="space-y-6">
      <PageHeader title={c.user.name || c.user.email} description="Customer profile. Read-only apart from internal notes; there is no way to sign in as a customer. Accounts can't be suspended here (deferred, C-67): suspend the workspace instead, from its page." />
      <Panel title="Account">
        <dl className="grid grid-cols-[11rem_1fr] gap-y-2 p-4 text-sm">
          {row("Email", c.user.email)}
          {row("Email verified", <StatusBadge tone={c.user.emailVerified ? "ok" : "warn"}>{c.user.emailVerified ? "Verified" : "Not verified"}</StatusBadge>)}
          {row("Sign-in methods", c.methods.length ? c.methods.join(", ") : "—")}
          {row("Signed up", formatUaeTime(c.user.createdAt))}
          {row("Last active", formatUaeTime(c.lastActive))}
          {row("Signed-in devices", c.activeSessions)}
          {row("Beta access", c.platformAccess ? `On the access list (${c.platformAccess.source === "invitation" ? "accepted an invitation" : `added by ${c.platformAccess.granted_by ?? "an admin"}`}, ${formatUaeTime(c.platformAccess.granted_at)})` : "Not on the access list")}
        </dl>
      </Panel>
      <Panel title={`Workspaces (${c.workspaces.length})`}>
        {c.workspaces.length ? (
          <ul className="divide-y divide-line">
            {c.workspaces.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                <Link href={`/admin/workspaces/${w.id}`} className="font-medium underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                  {w.name}
                </Link>
                <span className="text-muted">{ROLE_LABELS[w.role]}</span>
                <StatusBadge tone={STATUS_TONE[w.status]}>{w.status.charAt(0).toUpperCase() + w.status.slice(1)}</StatusBadge>
                <span className="ms-auto text-xs text-muted">Joined {formatUaeTime(w.joined_at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-4 text-sm text-muted">Not a member of any workspace yet.</p>
        )}
      </Panel>
      <Panel title="Invitations to this address">
        <InvitationsTable rows={c.invitations.map((i) => ({ ...i, email: c.user.email }))} showWorkspace />
      </Panel>
      <Panel title="Activity" description="Workspace actions this customer took, newest first.">
        <ActivityTable rows={c.activity} showWorkspace />
      </Panel>
      <NotesPanel targetType="customer" targetId={c.user.id} notes={notes} />
    </div>
  );
}
