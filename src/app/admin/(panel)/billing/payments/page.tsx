import { AccessDenied } from "@/components/admin/access-denied";
import { AdminFilters, pick } from "@/components/admin/admin-filters";
import { BillingPager } from "@/components/admin/billing-pager";
import { BillingTabs } from "@/components/admin/billing-tabs";
import { PaymentsTable } from "@/components/admin/billing-tables";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listPayments } from "@/lib/billing/admin-read";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function PaymentsPage({ searchParams }: PageProps<"/admin/billing/payments">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const show = pick(sp.show, ["refunded", "disputed"] as const);
  const workspace = typeof sp.workspace === "string" && /^[\w-]{1,64}$/.test(sp.workspace) ? sp.workspace : "";
  const before = typeof sp.before === "string" ? sp.before : undefined;
  const r = await listPayments(await getCoreDb(), { refunded: show === "refunded", disputed: show === "disputed", workspaceId: workspace || undefined, before });
  return (
    <>
      <PageHeader title="Billing" description="Verified payments, with the credits each one granted, refunds and disputes." />
      <BillingTabs active="payments" />
      <AdminFilters
        label="Filter payments"
        clearHref="/admin/billing/payments"
        values={{ show }}
        hidden={{ workspace }}
        fields={[{ kind: "select", name: "show", label: "Show", all: "All payments", options: [["refunded", "With refunds"], ["disputed", "With disputes"]] }]}
      />
      <PaymentsTable rows={r.rows} />
      <BillingPager path="/admin/billing/payments" params={{ show, workspace }} before={before} next={r.next} />
    </>
  );
}
