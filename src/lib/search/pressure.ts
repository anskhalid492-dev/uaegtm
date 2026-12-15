// Search pressure signal for background jobs (founder, 2026-12-15): expensive background work must not
// monopolise the database capacity that interactive customer searches need. When search sees
// repeated overload (its circuit breaker opens), it sets a short-lived flag in KV; imports, normalise,
// publish and count refreshes check it between chunks and pause while it is set.
//
// Cost: one KV write per breaker opening (at most once a minute per isolate), one KV read per job
// chunk; both well inside the Workers Paid inclusions.

export type PressureKv = { get(key: string): Promise<string | null>; put(key: string, value: string, opts: { expirationTtl: number }): Promise<void> };

const KEY = "search:pressure";
const TTL_SEC = 120;
let lastSignal = 0;

export async function signalPressure(kv: PressureKv | undefined, now = Date.now()): Promise<void> {
  if (!kv || now - lastSignal < 60_000) return;
  lastSignal = now;
  await kv.put(KEY, new Date(now).toISOString(), { expirationTtl: TTL_SEC }).catch(() => undefined);
}

export async function underPressure(kv: PressureKv | undefined): Promise<boolean> {
  if (!kv) return false;
  return (await kv.get(KEY).catch(() => null)) !== null;
}

/**
 * For Workflow loops: between chunks, wait while search is under pressure (in 30 s steps, at most
 * `maxWaits` times, so a stuck flag can't stall a job forever; the flag itself expires after 2 min).
 */
export async function yieldToSearch(step: { do<T>(name: string, fn: () => Promise<T>): Promise<T>; sleep(name: string, d: "30 seconds"): Promise<void> }, kv: PressureKv | undefined, label: string, maxWaits = 10): Promise<number> {
  let waits = 0;
  while (waits < maxWaits && (await step.do(`pressure check ${label} ${waits}`, () => underPressure(kv)))) {
    await step.sleep(`yield to search ${label} ${waits}`, "30 seconds");
    waits++;
  }
  return waits;
}

/** For tests. */
export function resetPressure() {
  lastSignal = 0;
}
