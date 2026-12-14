import { notFound } from "next/navigation";
import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { EntriesTable, FlagsPanel, GrantPanel, HoldsTable, LotsTable, ShortfallsTable, TrialOverride } from "@/components/admin/credits-admin";
import { Notice, PageHeader, Panel } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { SOURCES, PRODUCT_LABELS, type Source } from "@/lib/credits/model";
import { creditSummary, listEntries, listHolds, listLots, listShortfalls, usageByMember, usageByProduct } from "@/lib/credits/reports";
import { expiryFor, getPolicies, getTrialSettings } from "@/lib/credits/settings";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function WorkspaceCreditsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ before?: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { id } = await params;
  const before = Number((await searchParams).before) || undefined;
  const core = await getCoreDb();
  const ws = await core.prepare("SELECT id, name, status FROM workspaces WHERE id = ?").bind(id).first<{ id: string; name: string; status: string }>();
  if (!ws) notFound();
  const [summary, lots, entries, holds, shortfalls, byProduct, byMember, policies, trial, account, members, refunded] = await Promise.all([
    creditSummary(core, id),
    listLots(core, id),
    listEntries(core, { workspaceId: id, before }),
    listHolds(core, { workspaceId: id }),
    listShortfalls(core, id),
    usageByProduct(core, id),
    usageByMember(core, id),
    getPolicies(core),
    getTrialSettings(core),
    core.prepare("SELECT review_reason FROM credit_accounts WHERE workspace_id = ?").bind(id).first<{ review_reason: string | null }>(),
    core.prepare(`SELECT u.id, u.name, u.email FROM workspace_members m JOIN "user" u ON u.id = m.user_id WHERE m.workspace_id = ? ORDER BY m.role, u.email`).bind(id).all<{ id: string; name: string; email: string }>(),
    core.prepare("SELECT related_entry_id FROM credit_ledger WHERE workspace_id = ? AND type = 'refund'").bind(id).all<{ related_entry_id: string }>(),
  ]);
  const done = new Set(refunded.results.map((r) => r.related_entry_id));
  const defaults = Object.fromEntries(SOURCES.map((s) => [s, expiryFor(policies.sources[s].expiry)])) as Record<Source, string | null>;
  const stat = (label: string, value: number) => (
    <div className="rounded border border-line px-4 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value.toLocaleString("en-US")}</p>
    </div>
  );
  return (
    <div className="space-y-6">
      <PageHeader title={`Credits: ${ws.name}`} description="Allocations, reserved credits and the full credit history of this workspace." actions={<Link href={`/admin/workspaces/${id}`} className="text-sm underline underline-offset-4">Workspace profile</Link>} />
      <CreditTabs active="" />
      {ws.status !== "active" && <Notice tone="warn">This workspace is {ws.status}. Members can&apos;t spend credits; admin corrections still work.</Notice>}
      <div className="grid gap-3 sm:grid-cols-4">
        {stat("Available", summary.available)}
        {stat("Reserved", summary.reserved)}
        {stat("Consumed", summary.consumed)}
        {stat("Received", summary.received)}
      </div>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <GrantPanel workspaceId={id} defaults={defaults} />
        <FlagsPanel workspaceId={id} blocked={summary.spendingBlocked} review={summary.review} reviewReason={account?.review_reason ?? null} />
      </div>
      <Panel title="Allocations">
        <LotsTable rows={lots} />
      </Panel>
      <Panel title="Reserved credits">
        <HoldsTable rows={holds} showWorkspace={false} />
      </Panel>
      <Panel title="Transactions" description="Newest first. Corrections are new entries; nothing here is ever edited.">
        <EntriesTable rows={entries.rows.map((e) => ({ ...e, refundable: ["spend", "settle"].includes(e.type) && e.charged > 0 && !done.has(e.id) }))} allowRefund />
        {entries.nextBefore && (
          <div className="border-t border-line p-3 text-sm">
            <Link href={`?before=${entries.nextBefore}`} className="underline underline-offset-4">Older transactions</Link>
          </div>
        )}
      </Panel>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Usage by product">
          {byProduct.length ? (
            <ul className="divide-y divide-line text-sm">{byProduct.map((u) => <li key={u.product} className="flex justify-between px-4 py-2"><span>{PRODUCT_LABELS[u.product]}</span><span className="tabular-nums">{u.credits.toLocaleString("en-US")}</span></li>)}</ul>
          ) : <p className="px-4 py-4 text-sm text-muted">No credits used yet.</p>}
        </Panel>
        <Panel title="Usage by member">
          {byMember.length ? (
            <ul className="divide-y divide-line text-sm">{byMember.map((u) => <li key={u.user_id} className="flex justify-between px-4 py-2"><span>{u.name || u.email || "Former member"}</span><span className="tabular-nums">{u.credits.toLocaleString("en-US")}</span></li>)}</ul>
          ) : <p className="px-4 py-4 text-sm text-muted">No credits used yet.</p>}
        </Panel>
      </div>
      {shortfalls.length > 0 && (
        <Panel title="Unrecovered credits">
          <ShortfallsTable rows={shortfalls} />
        </Panel>
      )}
      <TrialOverride workspaceId={id} members={members.results.map((m) => ({ id: m.id, label: m.name ? `${m.name} (${m.email})` : m.email }))} defaults={{ credits: trial.credits, days: trial.expiryDays }} />
    </div>
  );
}
