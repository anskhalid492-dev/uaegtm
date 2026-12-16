// Decides whether a planned piece of work (e.g. one benchmark batch) still fits in the included
// allowance with the safety margin (C-50). Fails closed: a metric that can't be read means "pause".
// Analytics lag behind real usage, so usage our own jobs measured but analytics may not show yet
// ("unreported") and work already running elsewhere ("reserved") are added before deciding.

import { ALLOWANCES, D1_MAX_DATABASE_BYTES, SAFETY_MARGIN, type Metric } from "./allowances";
import type { UsageReading } from "./analytics";

export type Amounts = Partial<Record<Metric, number>>;
export type Plan = { add: Amounts; databases?: Record<string, number>; unreported?: Amounts; reserved?: Amounts };
export type Line = { metric: Metric; label: string; used: number | null; projected: number | null; included: number; limit: number; ok: boolean; note?: string };
export type Decision = { go: boolean; reasons: string[]; lines: Line[]; estimatedChargesUsd: number; databaseLines: { id: string; size: number; projected: number; limit: number; ok: boolean }[] };

/** Metrics a run needs to read before it may start. Everything the founder listed (C-50). */
export const REQUIRED: Metric[] = ["d1RowsRead", "d1RowsWritten", "d1StorageBytes", "workersRequests", "workersCpuMs", "workflowSteps", "queueOperations", "r2ClassA", "r2ClassB", "r2StorageBytes", "doRequests"];
/** Shown and priced, but a failed read doesn't pause work: the analytics field is not yet verified. */
export const REPORTED_ONLY: Metric[] = ["doDurationGbS"];

export function decide(reading: UsageReading | null, plan: Plan, opts: { margin?: number; required?: Metric[]; maxReadingAgeMs?: number; now?: Date } = {}): Decision {
  const margin = opts.margin ?? SAFETY_MARGIN;
  const required = opts.required ?? REQUIRED;
  const reasons: string[] = [];
  if (!reading) return { go: false, reasons: ["Usage could not be read"], lines: [], estimatedChargesUsd: 0, databaseLines: [] };
  const age = (opts.now ?? new Date()).getTime() - new Date(reading.readAt).getTime();
  if (age > (opts.maxReadingAgeMs ?? 15 * 60_000)) reasons.push("Usage reading is too old; read it again");
  let charges = 0;
  const lines: Line[] = (Object.keys(ALLOWANCES) as Metric[]).map((m) => {
    const a = ALLOWANCES[m];
    const used = reading.metrics[m];
    const limit = a.included * (1 - margin);
    if (used === undefined) {
      if (required.includes(m)) reasons.push(`${a.label}: unavailable (${reading.unavailable[m] ?? "not read"})`);
      return { metric: m, label: a.label, used: null, projected: null, included: a.included, limit, ok: !required.includes(m), note: "unavailable" };
    }
    const projected = used + (plan.unreported?.[m] ?? 0) + (plan.reserved?.[m] ?? 0) + (plan.add[m] ?? 0);
    const ok = projected <= limit;
    if (!ok) reasons.push(`${a.label}: ${fmt(projected)} would pass the limit of ${fmt(limit)} (${Math.round((1 - margin) * 100)}% of ${fmt(a.included)} included)`);
    charges += (Math.max(0, projected - a.included) / a.unit) * a.pricePerUnit;
    return { metric: m, label: a.label, used, projected, included: a.included, limit, ok };
  });
  const dbLimit = D1_MAX_DATABASE_BYTES * (1 - margin);
  const databaseLines = Object.entries(plan.databases ?? {}).map(([id, add]) => {
    const size = reading.databaseSizes[id];
    if (size === undefined && reading.unavailable.databaseSizes) reasons.push(`Database ${id}: size unavailable`);
    const projected = (size ?? 0) + add;
    const ok = projected <= dbLimit;
    if (!ok) reasons.push(`Database ${id}: ${fmt(projected)} bytes would pass ${fmt(dbLimit)} (80% of the 10 GB cap)`);
    return { id, size: size ?? 0, projected, limit: dbLimit, ok };
  });
  return { go: reasons.length === 0, reasons, lines, estimatedChargesUsd: Math.round(charges * 100) / 100, databaseLines };
}

const fmt = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)}G` : n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(Math.round(n)));
