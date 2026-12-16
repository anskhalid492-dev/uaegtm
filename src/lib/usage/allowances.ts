// Included monthly allowances on Workers Paid and the price beyond them (C-50). Checked 2026-12-14:
// D1 https://developers.cloudflare.com/d1/platform/pricing/
// Workers https://developers.cloudflare.com/workers/platform/pricing/
// Workflows https://developers.cloudflare.com/workflows/reference/pricing/
// Queues https://developers.cloudflare.com/queues/platform/pricing/
// R2 https://developers.cloudflare.com/r2/pricing/
// Durable Objects https://developers.cloudflare.com/durable-objects/platform/pricing/ (checked 2026-12-16)
// Re-check these pages when prices change; nothing else in the code hardcodes an allowance.

export type Metric =
  | "d1RowsRead"
  | "d1RowsWritten"
  | "d1StorageBytes"
  | "workersRequests"
  | "workersCpuMs"
  | "workflowSteps"
  | "queueOperations"
  | "r2ClassA"
  | "r2ClassB"
  | "r2StorageBytes"
  | "doRequests"
  | "doDurationGbS";

const GB = 1e9;
export const ALLOWANCES: Record<Metric, { included: number; unit: number; pricePerUnit: number; label: string }> = {
  d1RowsRead: { included: 25e9, unit: 1e6, pricePerUnit: 0.001, label: "D1 rows read" },
  d1RowsWritten: { included: 50e6, unit: 1e6, pricePerUnit: 1, label: "D1 rows written" },
  d1StorageBytes: { included: 5 * GB, unit: GB, pricePerUnit: 0.75, label: "D1 storage (all databases)" },
  workersRequests: { included: 10e6, unit: 1e6, pricePerUnit: 0.3, label: "Workers requests" },
  workersCpuMs: { included: 30e6, unit: 1e6, pricePerUnit: 0.02, label: "Workers CPU time (ms)" },
  workflowSteps: { included: 500e3, unit: 100e3, pricePerUnit: 0.8, label: "Workflow steps" },
  queueOperations: { included: 1e6, unit: 1e6, pricePerUnit: 0.4, label: "Queue operations" },
  r2ClassA: { included: 1e6, unit: 1e6, pricePerUnit: 4.5, label: "R2 Class A operations" },
  r2ClassB: { included: 10e6, unit: 1e6, pricePerUnit: 0.36, label: "R2 Class B operations" },
  r2StorageBytes: { included: 10 * GB, unit: GB, pricePerUnit: 0.0185, label: "R2 storage" },
  doRequests: { included: 1e6, unit: 1e6, pricePerUnit: 0.15, label: "Durable Object requests" },
  doDurationGbS: { included: 400e3, unit: 1e6, pricePerUnit: 12.5, label: "Durable Object duration (GB-s)" },
};
/** D1's hard limit per database: not a price, a cap. */
export const D1_MAX_DATABASE_BYTES = 10 * GB;
export const SAFETY_MARGIN = 0.2;
