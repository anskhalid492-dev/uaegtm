// Admin controls for the Phase 3.2 benchmark: start the 20k pipeline run, start or resume the search
// load, pause. Server-side checks only (the page just shows buttons): staging only, both benchmark
// databases bound, one run at a time, usage readable before anything starts. Starting is the admin's
// approval to run inside the current billing cycle; a later cycle needs a new Start (C-50).

import { writeAudit } from "@/lib/audit/log";
import type { Db } from "@/lib/db/types";
import type { UsageResult } from "@/lib/usage/from-env";
import { BENCH, readControl, readState, writeControl, type BenchState, type Store } from "./run";

export type BenchKind = "load" | "pipeline" | "refresh_counts" | "rebuild_words";

export type BenchWorkflow = {
  create(o: { id: string; params: { action: BenchKind; actor: string } }): Promise<unknown>;
  get(id: string): Promise<{ status(): Promise<{ status: string; error?: unknown }> }>;
};
export type BenchAdminCtx = { appEnv: string | undefined; core: Db; store: Store; workflow: BenchWorkflow | undefined; databasesBound: boolean; usage: () => Promise<UsageResult>; now?: () => Date };
export type BenchView = { available: boolean; reason: string | null; state: BenchState; instance: string | null; paused: boolean; approvedPeriodStart: string | null };

const LIVE = new Set(["queued", "running", "waiting", "waitingForPause", "paused"]);

export function availability(ctx: Pick<BenchAdminCtx, "appEnv" | "workflow" | "databasesBound">): string | null {
  if (ctx.appEnv !== "staging") return "The benchmark runs on staging only.";
  if (!ctx.workflow || !ctx.databasesBound) return "The benchmark Workflow or databases aren't bound in this environment.";
  return null;
}

async function instanceStatus(ctx: BenchAdminCtx, id: string | null): Promise<string | null> {
  if (!id || !ctx.workflow) return null;
  try {
    return (await (await ctx.workflow.get(id)).status()).status;
  } catch {
    return "unknown";
  }
}

export async function benchView(ctx: BenchAdminCtx): Promise<BenchView> {
  const reason = availability(ctx);
  const [state, control] = await Promise.all([readState(ctx.store), readControl(ctx.store)]);
  const instance = await instanceStatus(ctx, state.instanceId);
  // The run's own record says running, but Cloudflare says the run has ended: show what Cloudflare
  // says, so the page never claims work is happening when it isn't.
  if (state.status === "running" && instance && !LIVE.has(instance) && instance !== "unknown") {
    state.status = instance === "complete" ? "idle" : "failed";
    state.message = instance === "complete" ? `The run ended without recording a result (${state.message ?? "no message"}). Check the step history in Cloudflare → Workflows → uaegtm-staging-benchmark.` : `The run ${instance === "errored" ? "failed" : instance}. Its last recorded message: ${state.message ?? "none"}.`;
  }
  return { available: !reason, reason, state, instance, paused: !!control?.pause, approvedPeriodStart: control?.approvedPeriodStart ?? null };
}

export async function startBench(ctx: BenchAdminCtx, kind: BenchKind, actor: string): Promise<{ ok: true; instanceId: string } | { ok: false; error: string }> {
  const reason = availability(ctx);
  if (reason) return { ok: false, error: reason };
  const state = await readState(ctx.store);
  const status = await instanceStatus(ctx, state.instanceId);
  if (status && LIVE.has(status)) return { ok: false, error: "A benchmark run is already in progress. Pause it first, or wait for it to finish." };
  if (kind === "pipeline" && state.pipeline?.status === "finished") return { ok: false, error: "The pipeline benchmark has already run." };
  if ((kind === "refresh_counts" || kind === "rebuild_words") && state.loaded === 0) return { ok: false, error: "Nothing is loaded yet." };
  if (kind === "load" && state.loaded >= BENCH.target && BENCH.suiteAt.every((s) => state.suites.some((x) => x.size === s))) return { ok: false, error: "The search benchmark has finished." };
  // Fail closed: nothing starts unless usage can be read now (the run re-checks before every part).
  const u = await ctx.usage();
  if (!u.ok) return { ok: false, error: `Usage can't be read (${u.reason}), so nothing was started.` };
  const at = (ctx.now?.() ?? new Date()).toISOString();
  await writeControl(ctx.store, { pause: false, approvedPeriodStart: u.reading.period.start, by: actor, at });
  const id = `bench-${kind.replaceAll("_", "-")}-${Date.now().toString(36)}`;
  // Record the start BEFORE the run exists: the run writes the same state as soon as it starts, so
  // writing after create() could overwrite what the run already recorded (found 2026-12-15).
  const fresh = await readState(ctx.store);
  fresh.instanceId = id;
  fresh.status = "running";
  fresh.message = { pipeline: "Pipeline benchmark starting", refresh_counts: "Recomputing counts", rebuild_words: "Rebuilding the keyword index", load: "Search load starting" }[kind];
  fresh.updatedAt = at;
  await ctx.store.put("benchmarks/phase-3.2/state.json", JSON.stringify(fresh));
  await ctx.workflow!.create({ id, params: { action: kind, actor } });
  await writeAudit(ctx.core, { actor, action: "benchmark.started", targetType: "benchmark", targetId: id, detail: { kind, billingPeriodStart: u.reading.period.start } });
  return { ok: true, instanceId: id };
}

/** Asks the run to pause before its next batch or suite (the current chunk finishes). */
export async function pauseBench(ctx: BenchAdminCtx, actor: string): Promise<{ ok: true }> {
  const c = await readControl(ctx.store);
  await writeControl(ctx.store, { pause: true, approvedPeriodStart: c?.approvedPeriodStart ?? null, by: actor, at: (ctx.now?.() ?? new Date()).toISOString() });
  await writeAudit(ctx.core, { actor, action: "benchmark.pause_requested", targetType: "benchmark" });
  return { ok: true };
}
