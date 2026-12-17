import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { BillingPager } from "@/components/admin/billing-pager";
import { BillingTabs } from "@/components/admin/billing-tabs";
import { ReviewsTable } from "@/components/admin/billing-tables";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listReviews } from "@/lib/billing/admin-read";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function ReviewsPage({ searchParams }: PageProps<"/admin/billing/reviews">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sp = await searchParams;
  const status = sp.status === "decided" ? "decided" : "open";
  const before = typeof sp.before === "string" ? sp.before : undefined;
  const r = await listReviews(await getCoreDb(), { status, before });
  const tab = (s: "open" | "decided", label: string) => (
    <Link href={s === "open" ? "/admin/billing/reviews" : "/admin/billing/reviews?status=decided"} aria-current={status === s ? "page" : undefined} className={status === s ? "font-semibold text-ink" : "text-brand-green underline-offset-2 hover:underline"}>
      {label}
    </Link>
  );
  return (
    <>
      <PageHeader title="Billing" description="Refunds, disputes and mismatched payments wait here for a decision. Credits never move until an admin decides, with a reason; decisions can't be edited." />
      <BillingTabs active="reviews" />
      <nav aria-label="Reviews" className="mb-3 flex gap-5 text-sm">
        {tab("open", "Waiting for a decision")}
        {tab("decided", "Decided")}
      </nav>
      <ReviewsTable rows={r.rows} canDecide={status === "open"} />
      <BillingPager path="/admin/billing/reviews" params={{ status: status === "decided" ? "decided" : "" }} before={before} next={r.next} />
    </>
  );
}
