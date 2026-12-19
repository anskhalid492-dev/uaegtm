import type { Metadata } from "next";
import Link from "next/link";
import { ChartColumnIncreasing, Check, Layers, Lock, type LucideIcon } from "lucide-react";
import { Button, Credits, cx, Field, Icon, Select } from "@/components/ui";
import { ENTRY_LABELS, PRODUCT_LABELS, PRODUCTS, SOURCE_LABELS, type EntryType, type Product } from "@/lib/credits/model";
import { creditSummary, listEntries, listLots, upcomingExpirations, usageByMember, usageByProduct } from "@/lib/credits/reports";
import { formatTimeFor } from "@/lib/account/preferences-shared";
import { getPreferences } from "@/lib/account/preferences";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { AllocationsTable, CreditTabs, ExpirationsList, TransactionsTable, type AllocationView, type ExpirationView, type TransactionView } from "./tables";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Credits & Usage · UAEGTM" };

const TYPES = Object.keys(ENTRY_LABELS) as EntryType[];
const pick = <T extends string>(v: unknown, allowed: readonly T[]) => (typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : undefined);

// Shared balance for everyone; usage by member, allocations and the full history for owners and admins
// (credits.view_team); members see their own usage and transactions. Every row is mapped here, on the
// server, to the fields the page shows: internal reasons, admin identities and campaign notes stay in
// the admin panel.
/** The current time, outside render for purity. */
const nowIso = () => new Date().toISOString();

/** Whole days until a time (0 = later today or already passed). Outside render for purity. */
function daysUntil(iso: string) {
  return Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000));
}

export default async function CreditsPage({ searchParams }: { searchParams: Promise<{ type?: string; product?: string; before?: string }> }) {
  const sp = await searchParams;
  const { core, actor, context } = await requireActiveWorkspacePage();
  const timePrefs = (await getPreferences(core, actor.userId)).time;
  const fmt = (iso: string | null | undefined) => formatTimeFor(iso, timePrefs);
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
  // The seven-day trial (C-86): its balance and time left, from the ledger's trial lot.
  const trial = await core
    .prepare("SELECT remaining, granted, expires_at FROM credit_lots WHERE workspace_id = ? AND source = 'trial' AND status = 'active' ORDER BY created_at DESC LIMIT 1")
    .bind(ws)
    .first<{ remaining: number; granted: number; expires_at: string | null }>();
  const trialDays = trial?.expires_at ? daysUntil(trial.expires_at) : null;
  // Available credits by kind, from active, unexpired lots (the same rule as the balance itself).
  const kinds = await core
    .prepare(
      `SELECT COALESCE(SUM(CASE WHEN source = 'purchase' THEN remaining END), 0) AS purchased,
              COALESCE(SUM(CASE WHEN source = 'trial' THEN remaining END), 0) AS trial,
              COALESCE(SUM(CASE WHEN source NOT IN ('purchase', 'trial') THEN remaining END), 0) AS other,
              MIN(CASE WHEN source = 'purchase' THEN expires_at END) AS purchase_next
         FROM credit_lots WHERE workspace_id = ? AND status = 'active' AND (expires_at IS NULL OR expires_at > ?)`,
    )
    .bind(ws, nowIso())
    .first<{ purchased: number; trial: number; other: number; purchase_next: string | null }>();

  const expirations: ExpirationView[] = expiring.map((r) => ({ id: r.id, credits: r.remaining, type: SOURCE_LABELS[r.source], expires: fmt(r.expires_at) }));
  const allocations: AllocationView[] = lots.map((l) => ({
    id: l.id,
    received: fmt(l.created_at),
    receivedSort: l.created_at,
    type: SOURCE_LABELS[l.source],
    granted: l.granted,
    left: l.remaining,
    expires: l.expires_at ? fmt(l.expires_at) : "Never",
    expiresSort: l.expires_at ?? "9999",
    active: l.status === "active",
    status: l.status === "active" ? "Active" : l.status === "expired" ? "Expired" : "Closed",
  }));
  const transactions: TransactionView[] = entries.rows.map((e) => ({
    id: e.id,
    when: fmt(e.created_at),
    what: ENTRY_LABELS[e.type],
    detail: e.action_name,
    product: e.product ? PRODUCT_LABELS[e.product] : null,
    // Workspace members are named (the team page shows them too); UAEGTM staff and systems never are.
    by: e.actor_type === "customer" ? e.actor_name || e.actor_email || "Member" : "UAEGTM",
    credits: e.amount,
    reserved: e.type === "hold",
    balance: e.balance_after,
  }));

  // Layout from the founder-approved preview (2026-12-18): balances, usage, then the history in tabs.
  const balance = (label: string, value: number, icon: LucideIcon, hint?: string, main = false) => (
    <div className="flex items-start justify-between gap-3 rounded border border-line bg-white px-4 py-3.5">
      <div>
        <p className="text-[13.5px] font-medium text-[#3c4340]">{label}</p>
        <p className="mt-1 text-[24px] font-semibold leading-tight tabular-nums sm:text-[28px]">
          <Credits value={value} unit={false} />
        </p>
        {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      </div>
      <span aria-hidden className={cx("grid h-8 w-8 shrink-0 place-items-center rounded", main ? "bg-brand-green-tint text-brand-green" : "bg-surface text-[#4a524e]")}>
        <Icon icon={icon} className="h-[17px] w-[17px]" />
      </span>
    </div>
  );
  const section = (id: string, title: string, children: React.ReactNode, sub?: string, className?: string) => (
    <section aria-labelledby={id} className={cx("rounded border border-line bg-white px-4 py-3.5", className)}>
      <h2 id={id} className="text-[15px] font-semibold">
        {title}
      </h2>
      {sub && <p className="mt-0.5 text-[12.5px] text-muted">{sub}</p>}
      {children}
    </section>
  );
  const emptyRow = (text: string, ok = false) => (
    <p className="mt-2.5 flex items-center gap-2 rounded bg-surface px-3 py-2.5 text-[13.5px] text-[#3c4340]">
      {ok && <Icon icon={Check} className="h-4 w-4 text-brand-green" />}
      {text}
    </p>
  );
  const usageTable = (first: string, rows: { key: string; label: string; credits: number }[], empty: string) => (
    <>
      <table className="mt-2.5 w-full border-collapse text-[13.5px]">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            <th scope="col" className="py-1.5 text-start font-semibold">
              {first}
            </th>
            <th scope="col" className="py-1.5 text-end font-semibold">
              Credits used
            </th>
          </tr>
        </thead>
        {rows.length > 0 && (
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-line last:border-b-0">
                <td className="max-w-0 truncate py-2 pe-3">{r.label}</td>
                <td className="py-2 text-end tabular-nums">{r.credits.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        )}
      </table>
      {rows.length === 0 && emptyRow(empty)}
    </>
  );
  const filtered = !!(type || product);
  const query = (extra: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ type, product, ...extra })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/app/credits?${s}` : "/app/credits";
  };

  const transactionsPanel = (
    <>
      <form method="get" className="flex flex-wrap items-end gap-3 border-b border-line px-4 py-3">
        <Field label="Type" className="w-48">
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
        <nav aria-label="Pagination" className="flex justify-between gap-3 border-t border-line px-4 py-2.5 text-sm">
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
    </>
  );

  return (
    <div className="max-w-[1080px] space-y-3">
      <header className="mb-2 flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
        <div>
          <h1 className="text-[24px] font-semibold leading-tight tracking-tight sm:text-[28px]">Credits &amp; Usage</h1>
          <p className="mt-1 text-sm text-muted sm:text-[14.5px]">Manage your workspace credits, usage and history.</p>
        </div>
        <Link href="/app/pricing" className="inline-flex h-10 items-center rounded-xl bg-forest px-4 text-sm font-semibold text-white hover:bg-forest-hover">
          Buy credits
        </Link>
      </header>
      {trial && (
        <p role="status" className="rounded-xl border border-mint-line bg-[#f2f8f4] px-4 py-3 text-sm">
          <strong>Free trial:</strong> {trial.remaining.toLocaleString("en-US")} of {trial.granted.toLocaleString("en-US")} trial credits left
          {trialDays !== null ? `, ${trialDays === 0 ? "ending today" : `${trialDays} ${trialDays === 1 ? "day" : "days"} left`}` : ""}
          {trial.expires_at ? ` (expires ${fmt(trial.expires_at)})` : ""}. Unused trial credits expire when the trial ends; credits you buy don&rsquo;t.{" "}
          {trialDays !== null && trialDays <= 1 && <Link href="/app/pricing" className="font-semibold text-brand-green hover:underline">Buy credits</Link>}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
        {balance("Available", summary.available, Layers, undefined, true)}
        {balance("Reserved", summary.reserved, Lock, "Held for jobs that are running")}
        <div className="max-sm:col-span-2">{team ? balance("Used", summary.consumed, ChartColumnIncreasing, "By the whole workspace") : balance("Used by you", mine?.n ?? 0, ChartColumnIncreasing)}</div>
      </div>
      <section aria-labelledby="by-kind" className="rounded border border-line bg-white px-4 py-3">
        <h2 id="by-kind" className="text-[13.5px] font-medium text-[#3c4340]">
          Balance by source
        </h2>
        <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:flex sm:flex-wrap">
          <div>
            <dt className="text-muted">Purchased</dt>
            <dd className="font-semibold tabular-nums">{(kinds?.purchased ?? 0).toLocaleString("en-US")}</dd>
            <dd className="text-xs text-muted">{kinds?.purchase_next ? `Next expiry ${fmt(kinds.purchase_next)}` : "No expiry"}</dd>
          </div>
          {trial && (
            <div>
              <dt className="text-muted">Trial</dt>
              <dd className="font-semibold tabular-nums">{(kinds?.trial ?? 0).toLocaleString("en-US")}</dd>
              {trial.expires_at && <dd className="text-xs text-muted">Expire {fmt(trial.expires_at)}</dd>}
            </div>
          )}
          {(kinds?.other ?? 0) > 0 && (
            <div>
              <dt className="text-muted">Promotional and other</dt>
              <dd className="font-semibold tabular-nums">{(kinds?.other ?? 0).toLocaleString("en-US")}</dd>
              <dd className="text-xs text-muted">See allocations for dates</dd>
            </div>
          )}
        </dl>
      </section>

      <div className="grid gap-3 lg:grid-cols-2">
        {section("expiring", "Expiring soon", expirations.length ? <ExpirationsList rows={expirations} /> : emptyRow("No upcoming expirations", true), "Credits that expire in the next 60 days.")}
        {section(
          "by-product",
          team ? "Usage by product" : "Your usage by product",
          usageTable("Product", byProduct.map((u) => ({ key: u.product, label: PRODUCT_LABELS[u.product], credits: u.credits })), "No usage yet"),
        )}
      </div>
      {team && section("by-member", "Usage by team member", usageTable("Team member", byMember.map((u) => ({ key: u.user_id, label: u.name || u.email || "Former member", credits: u.credits })), "No team usage yet"))}

      <div className="pt-4">
        {team ? (
          <CreditTabs
            initial={filtered || before ? "transactions" : "received"}
            received={<AllocationsTable rows={allocations} />}
            transactions={transactionsPanel}
          />
        ) : (
          <section aria-labelledby="your-transactions" className="overflow-hidden rounded border border-line bg-white">
            <h2 id="your-transactions" className="border-b border-line px-4 py-3 text-[15px] font-semibold">
              Your transactions
            </h2>
            {transactionsPanel}
          </section>
        )}
      </div>
    </div>
  );
}
