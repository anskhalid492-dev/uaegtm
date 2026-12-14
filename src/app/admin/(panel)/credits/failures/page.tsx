import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { FailuresTable, ShortfallsTable } from "@/components/admin/credits-admin";
import { PageHeader, Panel } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listFailures, listShortfalls } from "@/lib/credits/reports";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function FailuresPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [failures, shortfalls] = await Promise.all([listFailures(core), listShortfalls(core)]);
  return (
    <div className="space-y-6">
      <PageHeader title="Credit management" description="Refused charges and credits that couldn't be recovered after a chargeback." />
      <CreditTabs active="failures" />
      <Panel title="Unrecovered credits (chargebacks)">
        <ShortfallsTable rows={shortfalls} />
      </Panel>
      <Panel title="Failed attempts (last 90 days)">
        <FailuresTable rows={failures} />
      </Panel>
    </div>
  );
}
