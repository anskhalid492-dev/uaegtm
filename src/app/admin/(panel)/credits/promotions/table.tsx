"use client";

import { DataTable } from "@/components/ui";
import { formatUaeTime } from "@/lib/format";

export function PromotionsTable({ rows }: { rows: { campaign: string; source: string; allocations: number; workspaces: number; granted: number; remaining: number; first_at: string; last_at: string }[] }) {
  return (
    <DataTable
      caption="Promotional and referral credits"
      rows={rows}
      rowKey={(r) => `${r.source}:${r.campaign}`}
      empty={{ title: "No promotional credits yet" }}
      columns={[
        { key: "c", header: "Campaign", render: (r) => r.campaign || "No campaign name" },
        { key: "s", header: "Type", render: (r) => (r.source === "referral" ? "Referral" : "Promotional") },
        { key: "w", header: "Workspaces", align: "right", render: (r) => r.workspaces },
        { key: "g", header: "Granted", align: "right", render: (r) => r.granted.toLocaleString("en-US") },
        { key: "r", header: "Still available", align: "right", render: (r) => r.remaining.toLocaleString("en-US") },
        { key: "l", header: "Last grant", render: (r) => formatUaeTime(r.last_at) },
      ]}
    />
  );
}
