"use client";

import { DataTable, StatusBadge } from "@/components/ui";
import { ENTRY_LABELS, PRODUCT_LABELS, SOURCE_LABELS, type EntryType, type Product, type Source } from "@/lib/credits/model";
import { formatUaeTime } from "@/lib/format";

const n = (v: number) => v.toLocaleString("en-US");
const signed = (v: number) => (v > 0 ? `+${n(v)}` : v < 0 ? `−${n(-v)}` : "0");

export function ExpirationsList({ rows }: { rows: { id: string; source: Source; remaining: number; expires_at: string }[] }) {
  if (!rows.length) return <p className="px-4 py-5 text-sm text-muted">Nothing expires in the next 60 days.</p>;
  return (
    <ul className="divide-y divide-line text-sm">
      {rows.map((r) => (
        <li key={r.id} className="flex justify-between gap-3 px-4 py-2.5">
          <span>
            {n(r.remaining)} credits <span className="text-muted">· {SOURCE_LABELS[r.source]}</span>
          </span>
          <span className="text-muted">{formatUaeTime(r.expires_at)}</span>
        </li>
      ))}
    </ul>
  );
}

export function AllocationsTable({ rows }: { rows: { id: string; source: Source; granted: number; remaining: number; status: string; expires_at: string | null; created_at: string }[] }) {
  return (
    <DataTable
      caption="Credits received"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No credits received yet" }}
      columns={[
        { key: "at", header: "Received", sortValue: (r) => r.created_at, render: (r) => formatUaeTime(r.created_at) },
        { key: "source", header: "Type", render: (r) => SOURCE_LABELS[r.source] },
        { key: "granted", header: "Credits", align: "right", render: (r) => n(r.granted) },
        { key: "remaining", header: "Left", align: "right", render: (r) => n(r.remaining) },
        { key: "expires", header: "Expires", sortValue: (r) => r.expires_at ?? "9999", render: (r) => (r.expires_at ? formatUaeTime(r.expires_at) : "Never") },
        { key: "status", header: "Status", render: (r) => <StatusBadge tone={r.status === "active" ? "ok" : "neutral"}>{r.status === "active" ? "Active" : r.status === "expired" ? "Expired" : "Closed"}</StatusBadge> },
      ]}
    />
  );
}

type Row = { id: string; type: EntryType; amount: number; held_change: number; product: Product | null; action_name: string | null; actor_type: string; actor_name: string | null; actor_email: string | null; balance_after: number; created_at: string };

export function TransactionsTable({ rows }: { rows: Row[] }) {
  return (
    <DataTable
      caption="Credit transactions"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No transactions yet", body: "Credits received and used will be listed here." }}
      columns={[
        { key: "at", header: "When", render: (r) => formatUaeTime(r.created_at) },
        { key: "what", header: "What", render: (r) => <span>{ENTRY_LABELS[r.type]}{r.action_name && <span className="text-muted"> · {r.action_name}</span>}</span> },
        { key: "product", header: "Product", render: (r) => (r.product ? PRODUCT_LABELS[r.product] : "—") },
        { key: "by", header: "By", render: (r) => (r.actor_type === "customer" ? (r.actor_name || r.actor_email || "—") : "UAEGTM") },
        { key: "amount", header: "Credits", align: "right", render: (r) => (r.type === "hold" ? `${signed(r.amount)} reserved` : signed(r.amount)) },
        { key: "balance", header: "Balance", align: "right", render: (r) => n(r.balance_after) },
      ]}
    />
  );
}
