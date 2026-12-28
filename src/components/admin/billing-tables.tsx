"use client";

// Server-rendered tables for Admin → Billing (W3.6). Read-only rows from src/lib/billing/admin-read.ts.
import Link from "next/link";
import { DataTable, StatusBadge } from "@/components/ui";
import type { DisputeRow, EventRow, OrderRow, PaymentRow, RefundRow, ReviewRow } from "@/lib/billing/admin-read";
import { REVIEW_KIND_LABELS } from "@/lib/billing/admin-read";
import { formatMoney, formatUaeTime } from "@/lib/format";
import { DecideReview, RetryEvent } from "./billing-admin";

const link = "font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";
const ws = (id: string | null, name: string | null) => (id ? <Link href={`/admin/workspaces/${id}`} className={link}>{name ?? id}</Link> : "—");
const id = (v: string | null) => (v ? <code className="text-xs">{v}</code> : "—");

const ORDER_TONES: Record<string, "ok" | "warn" | "error" | "neutral"> = { paid: "ok", created: "neutral", pending: "warn", needs_review: "warn", failed: "error", expired: "neutral", cancelled: "neutral" };
export const ORDER_LABELS: Record<string, string> = { created: "Created", pending: "Pending", paid: "Paid", failed: "Failed", expired: "Expired", cancelled: "Cancelled", needs_review: "Needs review" };
export const EVENT_LABELS: Record<string, string> = { received: "Received", processed: "Processed", ignored: "Ignored", unmatched: "Unmatched", failed: "Failed" };

export function OrdersTable({ rows }: { rows: OrderRow[] }) {
  return (
    <DataTable columnsKey="billing-orders"
      caption="Orders, newest first"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No orders", body: "Orders appear here when a workspace starts a purchase." }}
      columns={[
        { key: "created", header: "Created", render: (r) => formatUaeTime(r.createdAt) },
        { key: "ws", header: "Workspace", render: (r) => ws(r.workspaceId, r.workspaceName) },
        { key: "pack", header: "Credits", align: "right", render: (r) => r.credits.toLocaleString("en-US") },
        { key: "amount", header: "Amount", align: "right", render: (r) => formatMoney(r.amountMinor, r.currency) },
        { key: "mode", header: "Mode", render: (r) => (r.mode === "test" ? "Test" : "Live") },
        { key: "status", header: "Status", render: (r) => <StatusBadge tone={ORDER_TONES[r.status] ?? "neutral"}>{ORDER_LABELS[r.status] ?? r.status}</StatusBadge> },
        { key: "payment", header: "Payment", render: (r) => (r.paymentId ? <Link href={`/admin/billing/payments/${r.paymentId}`} className={link} aria-label={`Open payment for order ${r.id}`}>Open</Link> : "—") },
        { key: "id", header: "Order ID", render: (r) => id(r.id) },
      ]}
    />
  );
}

export function PaymentsTable({ rows }: { rows: PaymentRow[] }) {
  return (
    <DataTable columnsKey="billing-payments"
      caption="Payments, newest first"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No payments", body: "Verified payments appear here with the credits they granted." }}
      columns={[
        { key: "created", header: "Paid", render: (r) => formatUaeTime(r.createdAt) },
        { key: "ws", header: "Workspace", render: (r) => ws(r.workspaceId, r.workspaceName) },
        { key: "amount", header: "Amount", align: "right", render: (r) => formatMoney(r.amountMinor, r.currency) },
        { key: "credits", header: "Credits granted", align: "right", render: (r) => r.creditsGranted.toLocaleString("en-US") },
        { key: "refunded", header: "Refunded", align: "right", render: (r) => (r.refundedMinor ? formatMoney(r.refundedMinor, r.currency) : "—") },
        { key: "dispute", header: "Dispute", render: (r) => (r.openDisputes ? <StatusBadge tone="error">Open</StatusBadge> : r.disputed ? <StatusBadge tone="neutral">Closed</StatusBadge> : "—") },
        { key: "open", header: "Details", render: (r) => <Link href={`/admin/billing/payments/${r.id}`} className={link} aria-label={`Open payment ${r.id}`}>Open</Link> },
      ]}
    />
  );
}

function basisLine(json: string | null) {
  if (!json) return null;
  try {
    const b = JSON.parse(json) as Record<string, number>;
    return `Granted ${b.granted}, paid ${b.paid}, refunded ${b.refunded}, lost disputes ${b.lostDisputes}; cap ${b.cap}, already approved ${b.approved}, waived ${b.waived}.`;
  } catch {
    return null;
  }
}

export function ReviewsTable({ rows, canDecide }: { rows: ReviewRow[]; canDecide: boolean }) {
  return (
    <DataTable columnsKey="billing-reviews"
      caption="Billing reviews"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No reviews", body: "Refunds, disputes and payments that don't match open a review here. Credits never move without a decision." }}
      columns={[
        { key: "created", header: "Opened", render: (r) => formatUaeTime(r.createdAt) },
        { key: "kind", header: "Review", render: (r) => <span>{REVIEW_KIND_LABELS[r.kind] ?? r.kind}<span className="block text-xs text-muted">{basisLine(r.basis)}</span></span> },
        { key: "ws", header: "Workspace", render: (r) => ws(r.workspaceId, r.workspaceName) },
        { key: "proposed", header: "Proposed credits", align: "right", render: (r) => r.proposedCredits.toLocaleString("en-US") },
        {
          key: "decision",
          header: "Decision",
          render: (r) =>
            r.decisions.length ? (
              <span className="text-sm">
                {r.decisions.map((d) => (
                  <span key={d.id} className="block">
                    {d.decision === "approve" ? "Approved" : d.decision === "reduce" ? "Reduced" : "Dismissed"}: {d.approvedCredits.toLocaleString("en-US")} of {d.proposedCredits.toLocaleString("en-US")}
                    <span className="block text-xs text-muted">{d.adminEmail}, {formatUaeTime(d.createdAt)}: {d.reason}</span>
                  </span>
                ))}
              </span>
            ) : (
              <StatusBadge tone="warn">Waiting</StatusBadge>
            ),
        },
        { key: "payment", header: "Payment", render: (r) => (r.paymentId ? <Link href={`/admin/billing/payments/${r.paymentId}`} className={link} aria-label={`Open payment for review ${r.id}`}>Open</Link> : "—") },
        ...(canDecide ? [{ key: "act", header: "Actions", align: "right" as const, render: (r: ReviewRow) => (r.status === "open" ? <DecideReview reviewId={r.id} proposed={r.proposedCredits} label={r.id} /> : null) }] : []),
      ]}
    />
  );
}

export function EventsTable({ rows }: { rows: EventRow[] }) {
  return (
    <DataTable
      caption="Payment events from the provider, newest first"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No payment events", body: "Signed notifications from the payment provider appear here. Only metadata is stored." }}
      columns={[
        { key: "received", header: "Received", render: (r) => formatUaeTime(r.receivedAt) },
        { key: "type", header: "Type", render: (r) => <code className="text-xs">{r.type}</code> },
        { key: "status", header: "Status", render: (r) => <StatusBadge tone={r.status === "processed" ? "ok" : r.status === "failed" ? "error" : r.status === "unmatched" ? "warn" : "neutral"}>{EVENT_LABELS[r.status] ?? r.status}</StatusBadge> },
        { key: "attempts", header: "Attempts", align: "right", render: (r) => r.attempts },
        { key: "error", header: "Last error", render: (r) => (r.lastError ? <code className="text-xs">{r.lastError}</code> : "—") },
        { key: "mode", header: "Mode", render: (r) => (r.mode === "test" ? "Test" : "Live") },
        { key: "act", header: "Actions", align: "right", render: (r) => (r.status === "failed" ? <RetryEvent eventId={r.id} label={`event ${r.eventId}`} /> : null) },
      ]}
    />
  );
}

const REFUND_LABELS: Record<string, string> = { requested: "Requested", pending: "Pending", succeeded: "Succeeded", failed: "Failed" };

export function RefundsTable({ rows }: { rows: RefundRow[] }) {
  return (
    <DataTable
      caption="Refunds of this payment"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No refunds", body: "Refunds sent from here or by the provider appear here." }}
      columns={[
        { key: "at", header: "Requested", render: (r) => formatUaeTime(r.createdAt) },
        { key: "amount", header: "Amount", align: "right", render: (r) => formatMoney(r.amountMinor, r.currency) },
        { key: "status", header: "Status", render: (r) => <StatusBadge tone={r.status === "succeeded" ? "ok" : r.status === "failed" ? "error" : "warn"}>{REFUND_LABELS[r.status] ?? r.status}</StatusBadge> },
        { key: "by", header: "By", render: (r) => r.initiatedBy },
        { key: "reason", header: "Reason", render: (r) => r.reason ?? "—" },
      ]}
    />
  );
}

export function DisputesTable({ rows }: { rows: DisputeRow[] }) {
  return (
    <DataTable
      caption="Disputes of this payment"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No disputes", body: "A dispute pauses the workspace's spending until it's decided." }}
      columns={[
        { key: "at", header: "Opened", render: (r) => formatUaeTime(r.createdAt) },
        { key: "amount", header: "Amount", align: "right", render: (r) => formatMoney(r.amountMinor, r.currency) },
        { key: "status", header: "Status", render: (r) => <StatusBadge tone={r.status === "open" ? "error" : r.status === "won" ? "ok" : "neutral"}>{r.status === "open" ? "Open" : r.status === "won" ? "Won" : "Lost"}</StatusBadge> },
        { key: "updated", header: "Last update", render: (r) => formatUaeTime(r.updatedAt) },
      ]}
    />
  );
}
