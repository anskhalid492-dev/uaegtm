import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { PacksAdmin } from "@/components/admin/packs-admin";
import { Notice, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listPacks } from "@/lib/billing/packs";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function PacksPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const packs = await listPacks(await getCoreDb());
  return (
    <>
      <PageHeader title="Credit management" description="Credit packs customers can buy: main packages and top-ups. One-time purchases only, no subscriptions or renewals." />
      <CreditTabs active="packs" />
      <Notice tone="info" className="mb-4">
        Prices are Stripe test prices in AED until live payments are approved. A price change adds a new version; orders already started keep the price they were created with. Trial credits, length and eligibility are on the Trials tab.
      </Notice>
      <PacksAdmin packs={packs} />
    </>
  );
}
