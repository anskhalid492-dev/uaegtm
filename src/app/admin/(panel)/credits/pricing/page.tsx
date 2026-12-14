import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { PricingTable } from "@/components/admin/credits-admin";
import { Notice, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listPricedActions, priceHistory } from "@/lib/credits/prices";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function PricingPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const actions = await listPricedActions(core);
  const rows = await Promise.all(actions.map(async (a) => ({ ...a, history: await priceHistory(core, a.key) })));
  return (
    <>
      <PageHeader title="Credit management" description="What each action costs in credits. A change is saved as a new version with a reason; past transactions keep the price they were charged." />
      <CreditTabs active="pricing" />
      <Notice tone="info" className="mb-4">Searching, browsing and filtering are always free. Exporting fields already unlocked is free; fields not yet unlocked are charged as unlocks.</Notice>
      <PricingTable rows={rows} />
    </>
  );
}
