import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { BalancesTable } from "@/components/admin/credits-admin";
import { AdminFilters, pick } from "@/components/admin/admin-filters";
import { Notice, PageHeader } from "@/components/ui";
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
  const flag = pick(sp.flag, ["credits", "review", "blocked"] as const);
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
        {(priced?.n ?? 0) > 0 && <Notice tone="warn" title="Prices are test values">{priced!.n} billable actions use test prices. Commercial prices wait for approval (O-03).</Notice>}
        {!trial.enabled && <Notice tone="info">Automatic free trials are off. Credits come from admin grants and one-time purchases (test mode on staging). Subscriptions are deferred (C-61).</Notice>}
      </div>
      <AdminFilters
        label="Filter workspaces"
        clearHref="/admin/credits"
        values={{ q, flag }}
        fields={[
          { kind: "search", name: "q", label: "Workspace name" },
          { kind: "select", name: "flag", label: "Show", all: "All workspaces", options: [["credits", "With credits"], ["review", "Flagged for review"], ["blocked", "Spending paused"]] },
        ]}
      />
      <BalancesTable rows={rows} />
    </>
  );
}
