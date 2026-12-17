import { AccessDenied } from "@/components/admin/access-denied";
import { AdminFilters, pick } from "@/components/admin/admin-filters";
import { BillingPager } from "@/components/admin/billing-pager";
import { BillingTabs } from "@/components/admin/billing-tabs";
import { EVENT_LABELS, EventsTable } from "@/components/admin/billing-tables";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { EVENT_STATUSES, listEvents } from "@/lib/billing/admin-read";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function EventsPage({ searchParams }: PageProps<"/admin/billing/events">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const status = pick(sp.status, EVENT_STATUSES);
  const before = typeof sp.before === "string" ? sp.before : undefined;
  const r = await listEvents(await getCoreDb(), { status: status || undefined, before });
  return (
    <>
      <PageHeader title="Billing" description="Signed notifications from the payment provider. Only metadata is stored; each event is processed once. A failed event can be retried." />
      <BillingTabs active="events" />
      <AdminFilters
        label="Filter payment events"
        clearHref="/admin/billing/events"
        values={{ status }}
        fields={[{ kind: "select", name: "status", label: "Status", all: "Any status", options: EVENT_STATUSES.map((s) => [s, EVENT_LABELS[s]] as const) }]}
      />
      <EventsTable rows={r.rows} />
      <BillingPager path="/admin/billing/events" params={{ status }} before={before} next={r.next} />
    </>
  );
}
