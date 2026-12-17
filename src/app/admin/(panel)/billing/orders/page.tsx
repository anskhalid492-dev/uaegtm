import { AccessDenied } from "@/components/admin/access-denied";
import { AdminFilters, pick } from "@/components/admin/admin-filters";
import { BillingPager } from "@/components/admin/billing-pager";
import { BillingTabs } from "@/components/admin/billing-tabs";
import { ORDER_LABELS, OrdersTable } from "@/components/admin/billing-tables";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listOrders, ORDER_STATUSES } from "@/lib/billing/admin-read";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function OrdersPage({ searchParams }: PageProps<"/admin/billing/orders">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const status = pick(sp.status, ORDER_STATUSES);
  const workspace = typeof sp.workspace === "string" && /^[\w-]{1,64}$/.test(sp.workspace) ? sp.workspace : "";
  const before = typeof sp.before === "string" ? sp.before : undefined;
  const r = await listOrders(await getCoreDb(), { status: status || undefined, workspaceId: workspace || undefined, before });
  return (
    <>
      <PageHeader title="Billing" description="Orders started by workspaces. An order becomes paid only after the payment is verified with the provider." />
      <BillingTabs active="orders" />
      <AdminFilters
        label="Filter orders"
        clearHref="/admin/billing/orders"
        values={{ status }}
        hidden={{ workspace }}
        fields={[{ kind: "select", name: "status", label: "Status", all: "Any status", options: ORDER_STATUSES.map((s) => [s, ORDER_LABELS[s]] as const) }]}
      />
      <OrdersTable rows={r.rows} />
      <BillingPager path="/admin/billing/orders" params={{ status, workspace }} before={before} next={r.next} />
    </>
  );
}
