import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { ActivityTable, InvitationsTable, MembersTable, NotesPanel, WorkspaceStatusControl } from "@/components/admin/customer-admin";
import { MemberLimitsTable } from "@/components/admin/credits-admin";
import { PageHeader, Panel, StatCard, StatusBadge } from "@/components/ui";
import { dubaiMonth } from "@/lib/credits/ledger";
import { creditSummary, memberLimits } from "@/lib/credits/reports";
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
  const now = new Date();
  const [notes, credits, limits] = await Promise.all([listNotes(core, "workspace", id), creditSummary(core, id, now), memberLimits(core, id, now)]);
  const w = p.workspace;
  const link = "text-brand-green underline-offset-2 hover:underline";
  const row = (k: string, v: React.ReactNode) => (
    <>
      <dt className="text-muted">{k}</dt>
      <dd>{v || "—"}</dd>
    </>
  );
  const changed = w.status_changed_at ? `Changed ${formatUaeTime(w.status_changed_at)} by ${(w.status_changed_by ?? "").replace(/^admin:/, "")}.` : null;
  return (
    <div className="space-y-6">
      <PageHeader title={w.name} description="Workspace profile. There is no way to sign in as a customer. Changes made here: suspension and member spending limits." />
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
      <nav aria-label="Related pages" className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <Link href={`/admin/credits/workspaces/${w.id}`} className={link}>Credits and transactions</Link>
        <Link href={`/admin/credits/transactions?workspace=${w.id}`} className={link}>Credit history</Link>
        <Link href={`/admin/billing/orders?workspace=${w.id}`} className={link}>Orders</Link>
        <Link href={`/admin/billing/payments?workspace=${w.id}`} className={link}>Payments</Link>
        <a href="#activity" className={link}>Activity</a>
      </nav>
      <Panel title="Credits" description="Read from the credit ledger when the page loaded. Grants, deductions, spending pauses and the review flag are changed on the credits page.">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Available" value={credits.available.toLocaleString("en-US")} />
            <StatCard label="Reserved" value={credits.reserved.toLocaleString("en-US")} />
            <StatCard label="Used, all time" value={credits.consumed.toLocaleString("en-US")} />
            <StatCard label="Received, all time" value={credits.received.toLocaleString("en-US")} />
          </div>
          <p className="flex flex-wrap gap-2 text-sm">
            <StatusBadge tone={credits.spendingBlocked ? "warn" : "ok"}>{credits.spendingBlocked ? "Spending paused" : "Spending allowed"}</StatusBadge>
            {credits.review && <StatusBadge tone="warn">Flagged for credit review</StatusBadge>}
          </p>
        </div>
      </Panel>
      <Panel title={`Members (${p.members.length})`} description="Roles are managed by the workspace's owner and admins; they're read-only here.">
        <MembersTable rows={p.members} />
      </Panel>
      <Panel title="Member spending limits" description="Turn a member's spending off or cap their credits per month. Each change needs a reason and is recorded in the audit log.">
        <MemberLimitsTable workspaceId={w.id} rows={limits} month={dubaiMonth(now)} />
      </Panel>
      <Panel title="Invitations">
        <InvitationsTable rows={p.invitations} />
      </Panel>
      <div id="activity" className="scroll-mt-20">
        <Panel title="Activity" description="Everything members did in this workspace, newest first.">
          <ActivityTable rows={p.activity} />
        </Panel>
      </div>
      <NotesPanel targetType="workspace" targetId={w.id} notes={notes} />
    </div>
  );
}
