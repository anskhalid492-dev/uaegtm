import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { BalancesTable } from "@/components/admin/credits-admin";
import { AdminFilters, pick } from "@/components/admin/admin-filters";
import { Notice, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listBalances } from "@/lib/credits/reports";
import { getTrialSettings } from "@/lib/credits/settings";
import { ShareBar } from "@/components/admin/charts";
import { creditComposition } from "@/lib/credits/reports";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function CreditsPage({ searchParams }: { searchParams: Promise<{ q?: string; flag?: string }> }) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const flag = pick(sp.flag, ["credits", "review", "blocked"] as const);
  const core = await getCoreDb();
  const [rows, trial, priced, mix] = await Promise.all([
    listBalances(core, q, flag),
    getTrialSettings(core),
    core.prepare("SELECT COUNT(*) AS n FROM credit_prices p WHERE p.is_test = 1 AND p.version = (SELECT MAX(version) FROM credit_prices x WHERE x.action_key = p.action_key)").first<{ n: number }>(),
    creditComposition(core),
  ]);
  const f = (v: number) => v.toLocaleString("en-US");
  const spendable = mix.purchased + mix.trial + mix.granted + mix.other;
  return (
    <>
      <PageHeader title="Credit management" description="Workspace credit balances, allocations, prices and the credit ledger. Every manual change needs a reason and is audit-logged." />
      <CreditTabs active="" />
      <div className="mb-4 space-y-2">
        {(priced?.n ?? 0) > 0 && <Notice tone="warn" title="Prices are test values">{priced!.n} billable actions use test prices. Commercial prices wait for approval (O-03).</Notice>}
        {!trial.enabled && <Notice tone="info">Automatic free trials are off. Credits come from admin grants and one-time purchases (test mode on staging). Subscriptions are deferred (C-61).</Notice>}
      </div>
      <section aria-label="Credits across all workspaces" className="ui-panel mb-5 overflow-hidden rounded-lg border border-line bg-white">
        <ul className="grid grid-cols-2 gap-px bg-line md:grid-cols-4">
          {[
            ["Spendable now", spendable, "All workspaces, unexpired"],
            ["Reserved", mix.reserved, "Held for running jobs"],
            ["Used, all time", mix.used, "Charged for actions"],
            ["Expired, all time", mix.expired, "Removed when lots expired"],
          ].map(([label, v, hint]) => (
            <li key={label as string} className="bg-white px-5 py-4">
              <span className="block text-xs text-muted">{label}</span>
              <span className="mt-1.5 block text-[1.375rem] font-semibold leading-7 tabular-nums">{f(v as number)}</span>
              <span className="mt-0.5 block text-xs text-muted">{hint}</span>
            </li>
          ))}
        </ul>
        <div className="border-t border-line px-5 py-4">
          <p className="mb-2 text-xs font-medium text-muted">Spendable credits by where they came from</p>
          <ShareBar
            label="Spendable credits by where they came from"
            parts={[
              { label: "Purchased", value: mix.purchased, tone: "olive" },
              { label: "Trial", value: mix.trial, tone: "sage" },
              { label: "Granted by admins", value: mix.granted, tone: "warn" },
              { label: "Promotions, refunds and other", value: mix.other, tone: "line" },
            ]}
          />
        </div>
      </section>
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
