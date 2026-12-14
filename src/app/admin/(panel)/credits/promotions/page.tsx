import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { PageHeader, Panel } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { PromotionsTable } from "./table";

export const dynamic = "force-dynamic";

export default async function PromotionsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { results } = await (await getCoreDb())
    .prepare(
      `SELECT COALESCE(campaign, '') AS campaign, source, COUNT(*) AS allocations, COUNT(DISTINCT workspace_id) AS workspaces, SUM(granted) AS granted,
              SUM(CASE WHEN status = 'active' THEN remaining ELSE 0 END) AS remaining, MIN(created_at) AS first_at, MAX(created_at) AS last_at
         FROM credit_lots WHERE source IN ('promotional', 'referral') GROUP BY COALESCE(campaign, ''), source ORDER BY last_at DESC`,
    )
    .all<{ campaign: string; source: string; allocations: number; workspaces: number; granted: number; remaining: number; first_at: string; last_at: string }>();
  return (
    <div className="space-y-6">
      <PageHeader title="Credit management" description="Promotional and referral credits by campaign. Grant them from a workspace's credit page, choosing Promotional or Referral and a campaign name." />
      <CreditTabs active="promotions" />
      <Panel>
        <PromotionsTable rows={results} />
      </Panel>
    </div>
  );
}
