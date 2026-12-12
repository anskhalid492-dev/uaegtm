"use client";

import { useCallback, useState } from "react";
import { DataTable, type Column } from "@/components/admin/data-table";
import { StatusBadge } from "@/components/admin/status-badge";

type Check = { ok: boolean; detail?: string };
type Result = {
  ok: boolean;
  env: string;
  build: { target: string; branch: string | null; commit: string | null };
  checks: Record<string, Check>;
};
type Row = { name: string; label: string; check: Check };

const labels: Record<string, string> = {
  d1: "Database (D1)",
  kv: "Cache (KV)",
  r2: "File storage (R2)",
  queues: "Job queue",
  turnstile: "Bot protection (Turnstile)",
  resend: "Email (Resend)",
};

const columns: Column<Row>[] = [
  { key: "name", header: "Component", sortValue: (r) => r.label, render: (r) => r.label },
  {
    key: "status",
    header: "Status",
    sortValue: (r) => (r.check.ok ? 1 : 0),
    render: (r) => (r.check.ok ? <StatusBadge tone="ok">Working</StatusBadge> : <StatusBadge tone="error">Failing</StatusBadge>),
    width: "9rem",
  },
  { key: "detail", header: "Detail", render: (r) => <span className="text-muted">{r.check.detail ?? "—"}</span> },
];

export function HealthChecks() {
  const [state, setState] = useState<"idle" | "loading" | "error" | "done">("idle");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string>("");
  const [ranAt, setRanAt] = useState<Date | null>(null);

  const run = useCallback(async () => {
    setState("loading");
    try {
      const res = await fetch("/api/admin/health", { method: "POST", cache: "no-store" });
      if (!res.ok) throw new Error(res.status === 403 ? "Your admin session isn't valid. Reload the page to sign in again." : `The check request failed (HTTP ${res.status}).`);
      setResult((await res.json()) as Result);
      setRanAt(new Date());
      setState("done");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The check request failed.");
      setState("error");
    }
  }, []);

  const rows: Row[] = result
    ? Object.entries(result.checks).map(([name, check]) => ({ name, label: labels[name] ?? name, check }))
    : [];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={run}
          disabled={state === "loading"}
          className="rounded bg-brand-green px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-green-hover disabled:opacity-60"
        >
          {state === "loading" ? "Running checks…" : result ? "Run checks again" : "Run checks"}
        </button>
        {result && (
          <span className="text-sm text-muted">
            {result.ok ? <StatusBadge tone="ok">All working</StatusBadge> : <StatusBadge tone="error">Something is failing</StatusBadge>}
            {ranAt && <span className="ml-2">Last run {ranAt.toLocaleTimeString()}</span>}
          </span>
        )}
      </div>

      <div className="border border-line">
        <DataTable
          caption="System health checks"
          columns={columns}
          rows={rows}
          rowKey={(r) => r.name}
          state={
            state === "loading"
              ? { kind: "loading" }
              : state === "error"
                ? { kind: "error", title: "Checks couldn't run", body: error, onRetry: run }
                : { kind: "ready" }
          }
          empty={{ title: "No checks run yet", body: "Run the checks to see the status of each component." }}
        />
      </div>
    </div>
  );
}
