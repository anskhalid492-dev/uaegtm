import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { PoliciesForm } from "@/components/admin/credits-admin";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getPolicies } from "@/lib/credits/settings";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function RulesPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const p = await getPolicies(await getCoreDb());
  return (
    <div className="space-y-6">
      <PageHeader title="Credit management" description="Starting values, not commercial decisions: final expiry periods and rollover are set with pricing (O-03)." />
      <CreditTabs active="rules" />
      <PoliciesForm initial={p} />
    </div>
  );
}
