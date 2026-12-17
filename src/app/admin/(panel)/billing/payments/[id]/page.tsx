import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { RefundPayment } from "@/components/admin/billing-admin";
import { BillingTabs } from "@/components/admin/billing-tabs";
import { DisputesTable, RefundsTable, ReviewsTable } from "@/components/admin/billing-tables";
import { DescriptionList, PageHeader, Panel } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getPayment } from "@/lib/billing/admin-read";
import { getCoreDb } from "@/lib/db/core";
import { formatMoney, formatUaeTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function PaymentPage({ params }: PageProps<"/admin/billing/payments/[id]">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { id } = await params;
  const p = await getPayment(await getCoreDb(), id);
  if (!p) notFound();
  const pending = p.refunds.filter((r) => r.status === "requested" || r.status === "pending").reduce((s, r) => s + r.amountMinor, 0);
  const refundable = Math.max(0, p.amountMinor - p.refundedMinor - pending);
  const b = p.basis;
  return (
    <div className="space-y-6">
      <PageHeader title="Billing" description={`Payment ${p.id}`} actions={<RefundPayment paymentId={p.id} refundableMinor={refundable} currency={p.currency} />} />
      <BillingTabs active="payments" />
      <Panel title="Payment">
        <DescriptionList
          columns={2}
          items={[
            { term: "Workspace", value: <Link href={`/admin/workspaces/${p.workspaceId}`} className="underline underline-offset-4">{p.workspaceName ?? p.workspaceId}</Link> },
            { term: "Paid", value: formatUaeTime(p.createdAt) },
            { term: "Amount", value: formatMoney(p.amountMinor, p.currency) },
            { term: "Refunded", value: formatMoney(p.refundedMinor, p.currency) },
            { term: "Credits granted", value: p.creditsGranted.toLocaleString("en-US") },
            { term: "Left in that allocation", value: p.lotRemaining === null ? "—" : p.lotRemaining.toLocaleString("en-US") },
            { term: "Provider payment ID", value: <code className="text-xs">{p.providerPaymentId}</code> },
            { term: "Order ID", value: <code className="text-xs">{p.orderId}</code> },
          ]}
        />
      </Panel>
      <Panel title="Take-back basis" description="How much could be taken back after refunds and lost disputes (rounded down, never above the cap). Calculated now from the records.">
        <DescriptionList
          columns={2}
          items={[
            { term: "Cap", value: `${b.cap.toLocaleString("en-US")} credits` },
            { term: "Already approved", value: b.approved.toLocaleString("en-US") },
            { term: "Waived by decisions", value: b.waived.toLocaleString("en-US") },
            { term: "Waiting in open reviews", value: b.open.toLocaleString("en-US") },
          ]}
        />
      </Panel>
      <Panel title="Refunds">
        <RefundsTable rows={p.refunds} />
      </Panel>
      <Panel title="Disputes">
        <DisputesTable rows={p.disputes} />
      </Panel>
      <Panel title="Reviews">
        <ReviewsTable rows={p.reviews} canDecide />
      </Panel>
    </div>
  );
}
