import type { Metadata } from "next";
import Link from "next/link";
import { Button, Credits, Field, Notice, PageHeader, Panel, Select, StatCard } from "@/components/ui";
import { ENTRY_LABELS, PRODUCT_LABELS, PRODUCTS, SOURCE_LABELS, type EntryType, type Product } from "@/lib/credits/model";
import { creditSummary, listEntries, listLots, upcomingExpirations, usageByMember, usageByProduct } from "@/lib/credits/reports";
import { formatUaeTime } from "@/lib/format";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { AllocationsTable, ExpirationsList, TransactionsTable, type AllocationView, type ExpirationView, type TransactionView } from "./tables";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Credits & usage · UAEGTM" };

const TYPES = Object.keys(ENTRY_LABELS) as EntryType[];
const pick = <T extends string>(v: unknown, allowed: readonly T[]) => (typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : undefined);

// Shared balance for everyone; usage by member, allocations and the full history for owners and admins
// (credits.view_team); members see their own usage and transactions. Every row is mapped here, on the
// server, to the fields the page shows: internal reasons, admin identities and campaign notes stay in
// the admin panel.
export default async function CreditsPage({ searchParams }: { searchParams: Promise<{ type?: string; product?: string; before?: string }> }) {
  const sp = await searchParams;
  const { core, actor, context } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const team = can(context.role, "credits.view_team");
  const type = pick(sp.type, TYPES);
  const product = pick(sp.product, PRODUCTS as readonly Product[]);
  const before = sp.before && /^\d{1,15}$/.test(sp.before) ? Number(sp.before) : undefined;
  const [summary, expiring, byProduct, byMember, entries, lots, mine] = await Promise.all([
    creditSummary(core, ws),
    upcomingExpirations(core, ws),
    usageByProduct(core, ws, team ? undefined : actor.userId),
    team ? usageByMember(core, ws) : Promise.resolve([]),
    listEntries(core, { workspaceId: ws, actorId: team ? undefined : actor.userId, type, product, before }),
    team ? listLots(core, ws) : Promise.resolve([]),
    team ? Promise.resolve(null) : core.prepare("SELECT COALESCE(SUM(charged), 0) AS n FROM credit_ledger WHERE workspace_id = ? AND actor_id = ?").bind(ws, actor.userId).first<{ n: number }>(),
  ]);

  const expirations: ExpirationView[] = expiring.map((r) => ({ id: r.id, credits: r.remaining, type: SOURCE_LABELS[r.source], expires: formatUaeTime(r.expires_at) }));
  const allocations: AllocationView[] = lots.map((l) => ({
    id: l.id,
    received: formatUaeTime(l.created_at),
    receivedSort: l.created_at,
    type: SOURCE_LABELS[l.source],
    granted: l.granted,
    left: l.remaining,
    expires: l.expires_at ? formatUaeTime(l.expires_at) : "Never",
    expiresSort: l.expires_at ?? "9999",
    active: l.status === "active",
    status: l.status === "active" ? "Active" : l.status === "expired" ? "Expired" : "Closed",
  }));
  const transactions: TransactionView[] = entries.rows.map((e) => ({
    id: e.id,
    when: formatUaeTime(e.created_at),
    what: ENTRY_LABELS[e.type],
    detail: e.action_name,
    product: e.product ? PRODUCT_LABELS[e.product] : null,
    // Workspace members are named (the team page shows them too); UAEGTM staff and systems never are.
    by: e.actor_type === "customer" ? e.actor_name || e.actor_email || "Member" : "UAEGTM",
    credits: e.amount,
    reserved: e.type === "hold",
    balance: e.balance_after,
  }));

  const stat = (label: string, value: number, hint?: string) => <StatCard label={label} value={<Credits value={value} unit={false} />} hint={hint} />;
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
  const filtered = !!(type || product);
  const query = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ type, product, ...extra })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/app/credits?${s}` : "/app/credits";
  };

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader title="Credits & usage" description={`Credits belong to ${context.workspace.name} and everyone in it uses the same balance. Searching and browsing are free; credits are used to unlock contact details.`} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {stat("Available", summary.available)}
        {stat("Reserved", summary.reserved, "Held for jobs that are running")}
        {team ? stat("Used", summary.consumed, "By the whole workspace") : stat("Used by you", mine?.n ?? 0)}
      </div>
      {summary.available === 0 && summary.received === 0 && (
        <Notice tone="info" title="No credits yet">
          Credits added to this workspace will appear here, with every credit received and used.
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Upcoming expirations" description="Credits that expire in the next 60 days. The soonest-expiring credits are used first.">
          <ExpirationsList rows={expirations} />
        </Panel>
        <Panel title={team ? "Usage by product" : "Your usage by product"}>{usageList(byProduct.map((u) => ({ key: u.product, label: PRODUCT_LABELS[u.product], credits: u.credits })), "No credits used yet.")}</Panel>
      </div>

      {team && <Panel title="Usage by team member">{usageList(byMember.map((u) => ({ key: u.user_id, label: u.name || u.email || "Former member", credits: u.credits })), "No credits used yet.")}</Panel>}

      {team && (
        <Panel title="Credits received" description="Every allocation, with its own expiry.">
          <AllocationsTable rows={allocations} />
        </Panel>
      )}

      <Panel title={team ? "Transactions" : "Your transactions"} description="Newest first. Corrections appear as new lines; history is never edited.">
        <form method="get" className="mb-4 flex flex-wrap items-end gap-3">
          <Field label="Type" className="w-52">
            <Select name="type" defaultValue={type ?? ""}>
              <option value="">All types</option>
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {ENTRY_LABELS[t]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Product" className="w-56">
            <Select name="product" defaultValue={product ?? ""}>
              <option value="">All products</option>
              {(PRODUCTS as readonly Product[]).filter((p) => p !== "creator").map((p) => (
                <option key={p} value={p}>
                  {PRODUCT_LABELS[p]}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" variant="secondary">
            Show
          </Button>
          {filtered && (
            <Link href="/app/credits" className="pb-2 text-sm font-medium text-brand-green hover:underline">
              Clear
            </Link>
          )}
        </form>
        <TransactionsTable rows={transactions} />
        {(before || entries.nextBefore) && (
          <nav aria-label="Pagination" className="mt-3 flex justify-between gap-3 text-sm">
            {before ? (
              <Link href={query({})} className="font-medium text-brand-green hover:underline">
                Newest transactions
              </Link>
            ) : (
              <span />
            )}
            {entries.nextBefore && (
              <Link href={query({ before: String(entries.nextBefore) })} className="font-medium text-brand-green hover:underline">
                Older transactions
              </Link>
            )}
          </nav>
        )}
      </Panel>
    </div>
  );
}
