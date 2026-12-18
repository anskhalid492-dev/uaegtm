"use client";

// Credits tables. They receive display-ready rows only: the page maps every ledger row on the server
// to the fields shown here, so internal reasons, admin identities and campaign notes never reach the
// browser (not even in the page source).

import { DataTable, StatusBadge, Tabs } from "@/components/ui";

const n = (v: number) => v.toLocaleString("en-US");
const signed = (v: number) => (v > 0 ? `+${n(v)}` : v < 0 ? `−${n(-v)}` : "0");

export type ExpirationView = { id: string; credits: number; type: string; expires: string };
export type AllocationView = { id: string; received: string; receivedSort: string; type: string; granted: number; left: number; expires: string; expiresSort: string; active: boolean; status: string };
export type TransactionView = { id: string; when: string; what: string; detail: string | null; product: string | null; by: string; credits: number; reserved: boolean; balance: number };

export function ExpirationsList({ rows }: { rows: ExpirationView[] }) {
  return (
    <table className="mt-2.5 w-full border-collapse text-[13.5px]">
      <thead>
        <tr className="border-b border-line text-xs text-muted">
          <th scope="col" className="py-1.5 text-start font-semibold">
            Credits
          </th>
          <th scope="col" className="py-1.5 text-end font-semibold">
            Expires (UAE)
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id} className="border-b border-line last:border-b-0">
            <td className="py-2 pe-3 tabular-nums">
              {n(r.credits)} <span className="text-muted">· {r.type}</span>
            </td>
            <td className="py-2 text-end">{r.expires}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Owners and admins: credits received and transactions as two tabs (both rendered on the server). */
export function CreditTabs({ initial, received, transactions }: { initial: "received" | "transactions"; received: React.ReactNode; transactions: React.ReactNode }) {
  return (
    <Tabs
      label="Credit history"
      defaultValue={initial}
      className="[&_[role=tab]]:h-10 [&_[role=tab]]:px-3.5 [&_[role=tab]]:font-semibold [&_[role=tab][aria-selected=true]]:text-[#0b5d2e] [&>[role=tabpanel]]:bg-white [&>[role=tabpanel]]:pt-0 [&>[role=tabpanel]]:overflow-hidden [&>[role=tabpanel]]:rounded-b [&>[role=tabpanel]]:border [&>[role=tabpanel]]:border-t-0 [&>[role=tabpanel]]:border-line"
      tabs={[
        { id: "received", label: "Credits received", content: received },
        { id: "transactions", label: "Transactions", content: transactions },
      ]}
    />
  );
}

export function AllocationsTable({ rows }: { rows: AllocationView[] }) {
  return (
    <DataTable
      caption="Credits received"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No credits received yet" }}
      columns={[
        { key: "at", header: "Received (UAE)", sortValue: (r) => r.receivedSort, render: (r) => r.received },
        { key: "source", header: "Type", render: (r) => r.type },
        { key: "granted", header: "Credits", align: "right", render: (r) => n(r.granted) },
        { key: "remaining", header: "Left", align: "right", render: (r) => n(r.left) },
        { key: "expires", header: "Expires (UAE)", sortValue: (r) => r.expiresSort, render: (r) => r.expires },
        { key: "status", header: "Status", render: (r) => <StatusBadge tone={r.active ? "ok" : "neutral"}>{r.status}</StatusBadge> },
      ]}
    />
  );
}

export function TransactionsTable({ rows }: { rows: TransactionView[] }) {
  return (
    <DataTable
      caption="Credit transactions"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No transactions yet", body: "Credits received and used will be listed here." }}
      columns={[
        { key: "at", header: "When (UAE)", render: (r) => r.when },
        { key: "what", header: "What", render: (r) => <span>{r.what}{r.detail && <span className="text-muted"> · {r.detail}</span>}</span> },
        { key: "product", header: "Product", render: (r) => r.product ?? "—" },
        { key: "by", header: "By", render: (r) => r.by },
        { key: "amount", header: "Credits", align: "right", render: (r) => (r.reserved ? `${signed(r.credits)} reserved` : signed(r.credits)) },
        { key: "balance", header: "Balance", align: "right", render: (r) => n(r.balance) },
      ]}
    />
  );
}
