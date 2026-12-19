import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { PurchaseExpiryForm } from "@/components/admin/credits-admin";
import { PacksAdmin } from "@/components/admin/packs-admin";
import { Notice, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listPacks } from "@/lib/billing/packs";
import { getPolicies } from "@/lib/credits/settings";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function PacksPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [packs, policies] = await Promise.all([listPacks(core), getPolicies(core)]);
  return (
    <>
      <PageHeader title="Credit management" description="Credit packs customers can buy: main packages and top-ups. One-time purchases only, no subscriptions or renewals." />
      <CreditTabs active="packs" />
      <Notice tone="info" className="mb-4">
        Prices are Stripe test prices in AED until live payments are approved. A price change adds a new version; orders already started keep the price they were created with. Top-ups stay switched off until their prices are approved. Trial credits, length and eligibility are on the Trials tab.
      </Notice>
      <PacksAdmin packs={packs} />
      <div className="mt-6">
        <PurchaseExpiryForm policies={policies} />
      </div>
    </>
  );
}
