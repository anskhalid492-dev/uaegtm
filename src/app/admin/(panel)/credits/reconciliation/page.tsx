import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { ReconciliationTable } from "@/components/admin/credits-admin";
import { Notice, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { reconcile } from "@/lib/credits/reports";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ReconciliationPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const rows = await reconcile(await getCoreDb());
  const bad = rows.filter((r) => !r.ok);
  return (
    <>
      <PageHeader title="Credit management" description="Checks every workspace: the balance must equal the sum of its ledger and of its remaining allocations, and reserved credits must equal its open holds. Nothing is fixed automatically." />
      <CreditTabs active="reconciliation" />
      {rows.length > 0 &&
        (bad.length ? (
          <Notice tone="error" title={`${bad.length} of ${rows.length} workspaces don't match`} className="mb-4">Don&apos;t adjust balances by hand. Investigate the workspace&apos;s transactions; corrections are made with a deduction, grant or refund, each with a reason.</Notice>
        ) : (
          <Notice tone="success" className="mb-4">All {rows.length} credit accounts match their history. Checked {formatUaeTime(new Date().toISOString())}.</Notice>
        ))}
      <ReconciliationTable rows={[...bad, ...rows.filter((r) => r.ok)]} />
    </>
  );
}
