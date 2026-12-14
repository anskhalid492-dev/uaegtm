import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { BalancesTable } from "@/components/admin/credits-admin";
import { buttonClass, Input, Notice, PageHeader, Select } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listBalances } from "@/lib/credits/reports";
import { getTrialSettings } from "@/lib/credits/settings";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function CreditsPage({ searchParams }: { searchParams: Promise<{ q?: string; flag?: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const flag = typeof sp.flag === "string" ? sp.flag : "";
  const core = await getCoreDb();
  const [rows, trial, priced] = await Promise.all([
    listBalances(core, q, flag),
    getTrialSettings(core),
    core.prepare("SELECT COUNT(*) AS n FROM credit_prices p WHERE p.is_test = 1 AND p.version = (SELECT MAX(version) FROM credit_prices x WHERE x.action_key = p.action_key)").first<{ n: number }>(),
  ]);
  return (
    <>
      <PageHeader title="Credit management" description="Workspace credit balances, allocations, prices and the credit ledger. Every manual change needs a reason and is audit-logged." />
      <CreditTabs active="" />
      <div className="mb-4 space-y-2">
        {(priced?.n ?? 0) > 0 && <Notice tone="warn" title="Prices are test values">{priced!.n} billable actions use test prices. Nothing in the product spends credits until search and reveals launch (Phase 3).</Notice>}
        {!trial.enabled && <Notice tone="info">Automatic free trials are off. Purchases and subscriptions arrive with billing (Phase 2.5).</Notice>}
      </div>
      <form method="get" role="search" className="mb-4 flex max-w-2xl flex-wrap gap-2">
        <label htmlFor="q" className="sr-only">Search workspaces</label>
        <Input id="q" name="q" defaultValue={q} placeholder="Search by workspace name" className="min-w-64 flex-1" />
        <label htmlFor="flag" className="sr-only">Filter</label>
        <Select id="flag" name="flag" defaultValue={flag} className="w-48">
          <option value="">All workspaces</option>
          <option value="credits">With credits</option>
          <option value="review">Flagged for review</option>
          <option value="blocked">Spending blocked</option>
        </Select>
        <button type="submit" className={buttonClass({ variant: "secondary" })}>Apply</button>
      </form>
      <BalancesTable rows={rows} />
    </>
  );
}
