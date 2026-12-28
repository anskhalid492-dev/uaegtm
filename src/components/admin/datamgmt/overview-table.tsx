"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, DataTable, Notice, StatusBadge, type Column } from "@/components/ui";
import { adminPost } from "./api";

export type OverviewRow = {
  sourceId: string;
  name: string;
  product: string;
  jobStatus: string | null;
  jobId: string | null;
  staged: number;
  rejected: number | null;
  open: number;
  candidates: number;
  checked: string | null;
  geo: string | null;
  cat: string | null;
  readiness: string[];
};

const PRODUCT: Record<string, string> = { b2b: "B2B", local: "Local business", creator: "Creator" };

export function OverviewTable({ rows }: { rows: OverviewRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function check(r: OverviewRow) {
    setBusy(r.sourceId);
    setMsg(null);
    const res = await adminPost<{ summary: { records: number } }>("/api/admin/datamgmt", { action: "checks.run", sourceId: r.sourceId });
    setBusy(null);
    if (!res.ok) return setMsg({ tone: "error", text: res.error });
    setMsg({ tone: "success", text: `Checked ${r.name}: ${res.data.summary.records.toLocaleString("en-US")} records.` });
    router.refresh();
  }

  const columns: Column<OverviewRow>[] = [
    {
      key: "name",
      header: "Dataset",
      sortValue: (r) => r.name,
      render: (r) => (
        <div className="min-w-40">
          <Link href={`/admin/data-profiling/${r.sourceId}`} className="font-medium text-ink underline-offset-2 hover:underline">
            {r.name}
          </Link>
          <div className="text-xs text-muted">
            {PRODUCT[r.product] ?? r.product} · {r.checked ? `checked ${r.checked}` : "never checked"}
          </div>
        </div>
      ),
    },
    { key: "import", header: "Latest import", render: (r) => (r.jobStatus ? <StatusBadge tone={r.jobStatus === "completed" ? "ok" : r.jobStatus === "failed" ? "error" : "neutral"}>{r.jobStatus}</StatusBadge> : <span className="text-muted">None</span>) },
    {
      key: "records",
      header: "Records",
      sortValue: (r) => r.staged,
      render: (r) => (
        <div className="whitespace-nowrap">
          <div>{r.staged.toLocaleString("en-US")} staged</div>
          <div className="text-xs text-muted">{r.rejected === null ? "—" : r.rejected.toLocaleString("en-US")} rejected</div>
        </div>
      ),
    },
    {
      key: "mapped",
      header: "Mapped",
      render: (r) =>
        r.geo ? (
          <div className="whitespace-nowrap text-sm">
            <div>Places {r.geo}</div>
            <div>Categories {r.cat}</div>
          </div>
        ) : (
          <span className="text-muted">Not checked</span>
        ),
    },
    {
      key: "open",
      header: "Open review",
      sortValue: (r) => r.open,
      render: (r) =>
        r.open ? (
          <Link href={`/admin/review-queue?source=${r.sourceId}`} className="whitespace-nowrap underline-offset-2 hover:underline">
            {r.open.toLocaleString("en-US")} items
            {r.candidates ? <span className="block text-xs text-muted">{r.candidates} duplicate/branch</span> : null}
          </Link>
        ) : (
          "0"
        ),
    },
    {
      key: "ready",
      header: "Publication",
      render: (r) => (
        <details className="max-w-64 text-sm">
          <summary className="cursor-pointer whitespace-nowrap">
            <StatusBadge tone="warn">Not ready</StatusBadge> <span className="text-xs text-muted">{r.readiness.length} reasons</span>
          </summary>
          <ul className="mt-1 list-disc ps-5 text-xs text-muted">
            {r.readiness.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </details>
      ),
    },
    {
      key: "act",
      header: "",
      render: (r) => (
        <Button size="sm" variant="secondary" onClick={() => check(r)} disabled={busy !== null || r.product === "creator"}>
          {busy === r.sourceId ? "Checking…" : r.checked ? "Re-run checks" : "Run checks"}
        </Button>
      ),
    },
  ];
  return (
    <div className="space-y-3">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <DataTable columnsKey="data-overview"
        caption="Datasets"
        columns={columns}
        rows={rows}
        rowKey={(r) => r.sourceId}
        empty={{ title: "No datasets yet", body: "Register a data source and import a file in the Import center to see it here." }}
      />
    </div>
  );
}
