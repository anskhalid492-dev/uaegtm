import type { Metadata } from "next";
import { Notice, PageHeader, Panel } from "@/components/ui";
import { can } from "@/lib/workspaces/authz";
import { PRODUCT_LABELS } from "@/lib/credits/model";
import { creditSummary, listEntries, listLots, upcomingExpirations, usageByMember, usageByProduct } from "@/lib/credits/reports";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { AllocationsTable, ExpirationsList, TransactionsTable } from "./tables";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Credits & usage · UAEGTM" };

export default async function CreditsPage() {
  const { core, actor, context } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const team = can(context.role, "credits.view_team");
  const [summary, expiring, byProduct, byMember, entries, lots, mine] = await Promise.all([
    creditSummary(core, ws),
    upcomingExpirations(core, ws),
    usageByProduct(core, ws, team ? undefined : actor.userId),
    team ? usageByMember(core, ws) : Promise.resolve([]),
    listEntries(core, { workspaceId: ws, actorId: team ? undefined : actor.userId }),
    team ? listLots(core, ws) : Promise.resolve([]),
    team ? Promise.resolve(null) : core.prepare("SELECT COALESCE(SUM(charged), 0) AS n FROM credit_ledger WHERE workspace_id = ? AND actor_id = ?").bind(ws, actor.userId).first<{ n: number }>(),
  ]);
  const stat = (label: string, value: number, hint?: string) => (
    <div className="rounded border border-line px-4 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value.toLocaleString("en-US")}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
  const usageList = (rows: { key: string; label: string; credits: number }[], empty: string) =>
    rows.length ? (
      <ul className="divide-y divide-line text-sm">
        {rows.map((r) => (
          <li key={r.key} className="flex justify-between gap-3 px-4 py-2.5">
            <span className="truncate">{r.label}</span>
            <span className="tabular-nums">{r.credits.toLocaleString("en-US")}</span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="px-4 py-5 text-sm text-muted">{empty}</p>
    );

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader
        title="Credits & usage"
        description={`Credits belong to ${context.workspace.name} and everyone in it uses the same balance. Searching and browsing are free; credits are used to unlock contact details and run enrichment.`}
      />
      {summary.spendingBlocked && <Notice tone="warn" title="Credit spending is paused">UAEGTM has paused credit spending for this workspace. Contact support to resolve it.</Notice>}
      <div className="grid gap-3 sm:grid-cols-3">
        {stat("Available", summary.available)}
        {stat("Reserved", summary.reserved, "Held for jobs that are running")}
        {team ? stat("Used", summary.consumed, "By the whole workspace") : stat("Used by you", mine?.n ?? 0)}
      </div>
      {summary.available === 0 && summary.received === 0 && (
        <Notice tone="info" title="No credits yet">Credits come with plans when UAEGTM launches. You&apos;ll be able to see every credit received and used here.</Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Upcoming expirations" description="Credits that expire in the next 60 days. The soonest-expiring credits are used first.">
          <ExpirationsList rows={expiring} />
        </Panel>
        <Panel title={team ? "Usage by product" : "Your usage by product"}>
          {usageList(byProduct.map((u) => ({ key: u.product, label: PRODUCT_LABELS[u.product], credits: u.credits })), "No credits used yet.")}
        </Panel>
      </div>

      {team && (
        <Panel title="Usage by team member">
          {usageList(byMember.map((u) => ({ key: u.user_id, label: u.name || u.email || "Former member", credits: u.credits })), "No credits used yet.")}
        </Panel>
      )}

      {team && (
        <Panel title="Credits received" description="Every allocation, with its own expiry.">
          <AllocationsTable rows={lots} />
        </Panel>
      )}

      <Panel title={team ? "Transactions" : "Your transactions"} description="Newest first. Corrections appear as new lines; history is never edited.">
        <TransactionsTable rows={entries.rows} />
      </Panel>
    </div>
  );
}
