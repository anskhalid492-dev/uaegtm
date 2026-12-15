"use client";

// Phase 3.2 benchmark (C-50): start, follow and pause the staging benchmark, and read its measured
// results. Synthetic data only; counts, timings and costs, never record values.

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ConfirmDialog, Notice, Panel, StatusBadge } from "@/components/ui";
import type { BenchView } from "@/lib/bench/admin";
import { adminPost } from "./datamgmt/api";
import { SearchTestPanel } from "./search-test-panel";

const n = (x: number | null | undefined, d = 0) => (x === null || x === undefined ? "—" : x.toLocaleString("en-US", { maximumFractionDigits: d }));
const big = (x: number | null | undefined) => (x === null || x === undefined ? "—" : x >= 1e9 ? `${(x / 1e9).toFixed(2)}B` : x >= 1e6 ? `${(x / 1e6).toFixed(2)}M` : x >= 1e3 ? `${(x / 1e3).toFixed(1)}k` : String(Math.round(x)));
const gb = (x: number | null | undefined) => (x === null || x === undefined ? "—" : `${(x / 1e9).toFixed(2)} GB`);
const ms = (x: number) => (x >= 1000 ? `${(x / 1000).toFixed(2)} s` : `${Math.round(x)} ms`);
const TONE = { idle: "neutral", running: "warn", paused: "warn", finished: "ok", failed: "error" } as const;
const LABEL = { idle: "Not started", running: "Running", paused: "Paused", finished: "Finished", failed: "Failed" } as const;

function Table({ head, rows, caption }: { head: string[]; rows: React.ReactNode[][]; caption: string }) {
  return (
    <div className="overflow-x-auto" role="region" aria-label={caption} tabIndex={0}>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-xs text-muted">
          <tr>
            {head.map((h, i) => (
              <th key={h} className={`py-1 pe-3 font-medium ${i ? "text-right" : ""}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-line">
              {r.map((c, k) => (
                <td key={k} className={`py-1 pe-3 ${k ? "text-right tabular-nums" : ""}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function BenchmarkPanel({ view }: { view: BenchView }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | "start_load" | "start_pipeline" | "refresh_counts" | "rebuild_words">(null);
  const s = view.state;
  const live = view.instance !== null && ["queued", "running", "waiting"].includes(view.instance);

  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [live, router]);

  const act = async (action: string) => {
    setBusy(true);
    setErr(null);
    const r = await adminPost("/api/admin/benchmark", { action, confirm: true });
    setBusy(false);
    setConfirm(null);
    if (!r.ok) return setErr(r.error);
    router.refresh();
  };
  const lastDecision = s.decisions[s.decisions.length - 1];
  const loadDone = s.loaded >= 1_000_000 && s.suites.length >= 3;

  return (
    <div className="space-y-6">
      {!view.available && <Notice tone="info">{view.reason}</Notice>}
      {err && <Notice tone="error">{err}</Notice>}

      <Panel
        title="Status"
        description="Synthetic data in the two staging benchmark databases only. Before every batch and suite the run reads the whole account's usage and pauses itself if the next part wouldn't fit inside the included allowance with a 20% margin, or if usage can't be read."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" disabled={busy || live || !view.available || s.pipeline?.status === "finished"} onClick={() => setConfirm("start_pipeline")}>
              Run pipeline benchmark (20k)
            </Button>
            <Button size="sm" disabled={busy || live || !view.available || loadDone} onClick={() => setConfirm("start_load")}>
              {s.loaded > 0 ? "Resume search load" : "Start search load"}
            </Button>
            <Button size="sm" variant="secondary" disabled={busy || live || !view.available || s.loaded === 0} onClick={() => setConfirm("refresh_counts")}>
              Recompute counts
            </Button>
            <Button size="sm" variant="secondary" disabled={busy || live || !view.available || s.loaded === 0} onClick={() => setConfirm("rebuild_words")}>
              Rebuild keyword index
            </Button>
            <Button size="sm" variant="quiet" disabled={busy || !live || view.paused} onClick={() => act("pause")}>
              {view.paused && live ? "Pausing…" : "Pause"}
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-sm">
          <p className="flex flex-wrap items-center gap-3">
            <StatusBadge tone={TONE[s.status]}>{LABEL[s.status]}</StatusBadge>
            <span>
              {n(s.loaded)} of 1,000,000 businesses loaded · {s.suites.length} of 3 query suites · pipeline {s.pipeline?.status ?? "not run"}
            </span>
            {view.instance && <span className="text-muted">Workflow: {view.instance}</span>}
          </p>
          <div className="h-2 w-full overflow-hidden rounded bg-line" aria-hidden>
            <div className="h-full bg-brand-green" style={{ width: `${Math.min(100, s.loaded / 10_000)}%` }} />
          </div>
          {s.message && <Notice tone={s.status === "failed" ? "error" : s.status === "paused" ? "warn" : "info"}>{s.message}</Notice>}
          {view.approvedPeriodStart && <p className="text-muted">Approved to run in the billing cycle that started {view.approvedPeriodStart.slice(0, 10)}. A new cycle pauses the run until you start it again.</p>}
        </div>
      </Panel>

      {lastDecision && (
        <Panel title="Last allowance check" description={`Before ${lastDecision.for}, at ${lastDecision.at.slice(0, 16).replace("T", " ")} UTC. "Projected" adds the planned work and this run's own recent work that analytics may not show yet.`}>
          <div className="space-y-2 text-sm">
            <p>
              <StatusBadge tone={lastDecision.go ? "ok" : "warn"}>{lastDecision.go ? "Fits" : "Paused"}</StatusBadge> Estimated charges beyond the plan: ${lastDecision.estimatedChargesUsd.toFixed(2)}
            </p>
            <Table caption="Allowance check" head={["Metric", "Used", "Projected", "Limit (80%)"]} rows={lastDecision.lines.map((l) => [l.metric, l.metric.endsWith("Bytes") ? gb(l.used) : big(l.used), l.metric.endsWith("Bytes") ? gb(l.projected) : big(l.projected), l.metric.endsWith("Bytes") ? gb(l.limit) : big(l.limit)])} />
          </div>
        </Panel>
      )}

      {s.pipeline && (
        <Panel title="Full pipeline (20k synthetic records)" description="Import (validate + import), normalise with identity resolution, and publish into the benchmark database. Rows written are D1's own billed figures, index writes included.">
          <Table
            caption="Pipeline phases"
            head={["Phase", "Time", "Records/s", "Writes per record", "Reads per record", "Steps"]}
            rows={s.pipeline.phases.map((p) => [p.name, ms(p.ms), n(p.perSecond), n((p.writes.core + p.writes.local + p.writes.identity) / p.records, 1), n((p.reads.core + p.reads.local + p.reads.identity) / p.records, 1), n(p.steps)])}
          />
          {s.pipeline.error && <Notice tone="error">{s.pipeline.error}</Notice>}
        </Panel>
      )}

      {s.batches.length > 0 && (
        <Panel title="Search load batches" description="Each batch: synthetic businesses with their search index, then the precomputed counts are refreshed.">
          <Table
            caption="Load batches"
            head={["Businesses", "Time", "Per second", "Writes per business", "Bytes per business", "Database size", "Counts refresh"]}
            rows={s.batches.map((b) => [`${n(b.from + 1)}–${n(b.to)}`, ms(b.ms), n(b.perSecond), n(b.writesPerBusiness, 2), n(b.bytesPerBusiness), gb(b.sizeAfter), `${ms(b.countsRefresh.ms)}, ${n(b.countsRefresh.countsWritten)} written`])}
          />
        </Panel>
      )}

      <SearchTestPanel datasetLoaded={s.loaded} />

      {s.suites.map((suite) => (
        <Panel key={suite.size} title={`Query suite at ${n(suite.size)} (${n(suite.visible)} searchable)`} description="Time measured inside the Worker around each search (all its queries). Rows read are D1's billed figures. Cold = first run of that search after loading.">
          <div className="space-y-4">
            <Table
              caption={`Suite at ${suite.size}`}
              head={["Search", "Cold", "p50", "p95", "p99", "Rows read (mean)", "Queries", "Errors"]}
              rows={suite.cases.map((c) => [<span key="n" title={c.description}>{c.name}</span>, ms(c.cold.ms), ms(c.warm.p50), ms(c.warm.p95), ms(c.warm.p99), big(c.warm.meanRowsRead), n(c.warm.meanQueries, 1), n(c.warm.errors)])}
            />
            <Table caption="Concurrent searches" head={["Concurrent searches", "Throughput /s", "p50", "p95", "p99", "Errors"]} rows={suite.concurrency.map((c) => [n(c.concurrency), n(c.throughputPerSec, 1), ms(c.latency.p50), ms(c.latency.p95), ms(c.latency.p99), n(c.latency.errors)])} />
          </div>
        </Panel>
      ))}

      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "start_pipeline" ? "Run the 20k pipeline benchmark?" : confirm === "refresh_counts" ? "Recompute the precomputed counts?" : confirm === "rebuild_words" ? "Rebuild the keyword index?" : s.loaded > 0 ? "Resume the search load?" : "Start the search load?"}
        confirmLabel={confirm === "start_pipeline" ? "Run pipeline benchmark" : confirm === "refresh_counts" ? "Recompute counts" : confirm === "rebuild_words" ? "Rebuild keyword index" : s.loaded > 0 ? "Resume search load" : "Start search load"}
        tone="primary"
        busy={busy}
        onConfirm={() => confirm && act(confirm)}
        onCancel={() => setConfirm(null)}
      >
        <p className="text-sm">
          {confirm === "rebuild_words"
            ? "Writes the keyword index in name order for the businesses already loaded, in chunks of 20,000 (about 2.6M rows written at 1M, 10–15 minutes). Keyword searches on the benchmark database return nothing until it finishes. Nothing is reloaded."
            : confirm === "refresh_counts"
            ? "Recomputes every precomputed count (including the new emirate × category and area counts) from the businesses already loaded. Nothing is reloaded."
            : confirm === "start_pipeline"
            ? "Generates 20,000 fictional records in 10 files, then imports, normalises and publishes them into the staging benchmark databases only."
            : "Loads fictional businesses in batches of 100,000 up to 1,000,000, with the query suite at 100k, 500k and 1M."}{" "}
          Starting approves running in the current billing cycle. The run checks the account&apos;s usage before every part and pauses itself if it wouldn&apos;t fit with the 20% margin.
        </p>
      </ConfirmDialog>
    </div>
  );
}
