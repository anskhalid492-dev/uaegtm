// Protection around customer search (founder, 2026-12-15, "concurrent customer protection"):
// one customer, one burst or one slow moment of the database must not take search down for others.
//
// Per request, in order:
// 1. Rate limits per user and per workspace: an exact count per isolate, always; the Workers Rate
//    Limiting binding (approximate, per location); and the strict shared limit (a Durable Object per
//    workspace, limiter.ts) that holds across every instance.
// 2. Circuit breaker: after repeated database overload errors, requests fail fast with "busy, retry"
//    for a few seconds so the database can recover, then one probe request is let through.
// 3. Counts are optional: at most a few run at once per isolate; beyond that they answer "busy"
//    immediately rather than queue behind each other.
// 4. Identical concurrent requests share one database call (de-duplication).
// 5. Bounded counts are cached briefly, keyed by the index version (a publish changes the key).
// 6. Results and profiles retry an overload error at most twice, with exponential backoff and
//    jitter; counts never retry. No unbounded retries.
// 7. Errors leave as SearchBusy / RateLimited / SearchUnavailable: no internal database message
//    ever reaches a customer.
// 8. When the breaker opens, background jobs are told to back off (search/pressure.ts).

import { InvalidQuery, SortUnavailable } from "./types";

export class RateLimited extends Error {
  constructor(public retryAfterSec: number) {
    super("rate_limited");
  }
}
export class SearchBusy extends Error {
  constructor(public retryAfterSec: number) {
    super("busy");
  }
}
export class SearchUnavailable extends Error {
  constructor() {
    super("unavailable");
  }
}

export type Limiter = { limit(o: { key: string }): Promise<{ success: boolean }> };
export type OpKind = "results" | "counts" | "profile";
export type CountsCache = { get(key: string): Promise<unknown | null>; put(key: string, value: unknown, ttlSec: number): Promise<void> };

export type ProtectDeps = {
  /** Strict limits shared by every Worker instance (Durable Object per workspace, limiter.ts). */
  shared?: { take(userId: string, workspaceId: string, kind: OpKind): Promise<void> };
  userLimiter?: Limiter;
  workspaceLimiter?: Limiter;
  cache?: CountsCache;
  /** Current index version (cheap; cached per isolate for a moment): part of every cache key. */
  version?: () => Promise<number>;
  /** Told when the breaker opens, so background jobs can back off. */
  onPressure?: () => void;
  now?: () => number;
  random?: () => number;
  sleep?: (ms: number) => Promise<void>;
};

export const POLICY = {
  /** Exact per-isolate limits (the binding's own limits live in wrangler.jsonc). */
  userPer10s: 40,
  workspacePer10s: 150,
  breaker: { failures: 3, windowMs: 10_000, openMs: 5_000 },
  maxConcurrentCounts: 4,
  retries: 2,
  backoffMs: 100,
  countsCacheSec: 30,
};

/** Is this an overload / capacity error from D1 (worth backing off), as opposed to a bug? */
export function isOverload(e: unknown): boolean {
  const m = e instanceof Error ? e.message : String(e);
  return /overloaded|Too many requests queued|queued for too long|Too many resources|exceeded timeout|Network connection lost|reset because its code was updated/i.test(m);
}

// ── Per-isolate state (each Worker isolate protects itself; the rate limits are shared per location) ──

type Bucket = { start: number; n: number };
const memLimits = new Map<string, Bucket>();
function memLimit(key: string, per10s: number, now: number): boolean {
  const b = memLimits.get(key);
  if (!b || now - b.start >= 10_000) {
    memLimits.set(key, { start: now, n: 1 });
    if (memLimits.size > 10_000) memLimits.clear();
    return true;
  }
  b.n++;
  return b.n <= per10s;
}

const breaker = { failures: [] as number[], openUntil: 0, probing: false };
let countsRunning = 0;
const inflight = new Map<string, Promise<unknown>>();

/** For tests. */
export function resetProtection() {
  memLimits.clear();
  breaker.failures = [];
  breaker.openUntil = 0;
  breaker.probing = false;
  countsRunning = 0;
  inflight.clear();
}
export function breakerState(now = Date.now()) {
  return now < breaker.openUntil ? "open" : breaker.probing ? "half_open" : "closed";
}

function recordOverload(deps: ProtectDeps, now: number) {
  breaker.failures = [...breaker.failures.filter((t) => now - t < POLICY.breaker.windowMs), now];
  if (breaker.failures.length >= POLICY.breaker.failures) {
    breaker.openUntil = now + POLICY.breaker.openMs;
    breaker.failures = [];
    deps.onPressure?.();
  }
}

/**
 * Runs one customer search operation under every protection above. `key` identifies the operation
 * exactly (normalised query + kind), for de-duplication and caching.
 */
export async function protect<T>(op: { kind: OpKind; key: string; userId: string; workspaceId: string }, run: () => Promise<T>, deps: ProtectDeps = {}): Promise<T> {
  const now = deps.now ?? Date.now;
  const t = now();
  // 1. Rate limits.
  // The isolate's own exact count always applies (measured 2026-12-15: the binding alone let 60 of
  // 60 simultaneous searches through once the Worker ran in one placed location); the binding adds
  // the count across isolates in that location.
  if (!memLimit(`u:${op.userId}`, POLICY.userPer10s, t) || !memLimit(`w:${op.workspaceId}`, POLICY.workspacePer10s, t)) throw new RateLimited(10);
  const userOk = deps.userLimiter ? (await deps.userLimiter.limit({ key: `u:${op.userId}` })).success : true;
  const wsOk = deps.workspaceLimiter ? (await deps.workspaceLimiter.limit({ key: `w:${op.workspaceId}` })).success : true;
  if (!userOk || !wsOk) throw new RateLimited(10);
  // Shared across instances: strict per member and per workspace (throws RateLimited).
  if (deps.shared) await deps.shared.take(op.userId, op.workspaceId, op.kind);
  // 2. Circuit breaker: open → fail fast; after the open period one probe goes through.
  if (t < breaker.openUntil) throw new SearchBusy(Math.ceil((breaker.openUntil - t) / 1000));
  let probe = false;
  if (breaker.openUntil && !breaker.probing) {
    breaker.probing = true;
    probe = true;
  } else if (breaker.openUntil && breaker.probing) throw new SearchBusy(1);
  // 3. Counts: bounded concurrency, no queueing.
  if (op.kind === "counts" && countsRunning >= POLICY.maxConcurrentCounts && !inflight.has(op.key)) {
    if (probe) breaker.probing = false;
    throw new SearchBusy(1);
  }
  // 4. De-duplication.
  const shared = inflight.get(op.key) as Promise<T> | undefined;
  if (shared) return shared;
  const p = (async () => {
    if (op.kind === "counts") countsRunning++;
    try {
      // 5. Short cache for counts, keyed by index version.
      const cacheKey = op.kind === "counts" && deps.cache && deps.version ? `${await deps.version()}:${op.key}` : null;
      if (cacheKey) {
        const hit = await deps.cache!.get(cacheKey).catch(() => null);
        if (hit !== null) return hit as T;
      }
      const value = await withRetries(op.kind, run, deps);
      if (cacheKey) await deps.cache!.put(cacheKey, value, POLICY.countsCacheSec).catch(() => undefined);
      // A successful probe closes the breaker.
      if (probe) {
        breaker.openUntil = 0;
        breaker.probing = false;
      }
      return value;
    } catch (e) {
      if (probe) {
        breaker.probing = false;
        breaker.openUntil = now() + POLICY.breaker.openMs;
      }
      throw e;
    } finally {
      if (op.kind === "counts") countsRunning--;
      inflight.delete(op.key);
    }
  })();
  inflight.set(op.key, p);
  return p;
}

async function withRetries<T>(kind: OpKind, run: () => Promise<T>, deps: ProtectDeps): Promise<T> {
  const sleep = deps.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const random = deps.random ?? Math.random;
  const tries = kind === "counts" ? 1 : 1 + POLICY.retries;
  for (let attempt = 1; ; attempt++) {
    try {
      return await run();
    } catch (e) {
      if (e instanceof InvalidQuery) throw e;
      if (!isOverload(e)) {
        console.error("search failed", { kind, error: String((e as Error)?.message ?? e).slice(0, 200) });
        throw new SearchUnavailable();
      }
      recordOverload(deps, (deps.now ?? Date.now)());
      if (attempt >= tries || (deps.now ?? Date.now)() < breaker.openUntil) throw new SearchBusy(2);
      // Exponential backoff with full jitter: 0–100 ms, then 0–200 ms.
      await sleep(random() * POLICY.backoffMs * 2 ** (attempt - 1));
    }
  }
}

/** Cache API (free, per data centre) adapter for bounded counts. */
export function cacheApi(cache: Cache | undefined): CountsCache | undefined {
  if (!cache) return undefined;
  const url = (k: string) => `https://search-cache.uaegtm.internal/${encodeURIComponent(k).slice(0, 1800)}`;
  return {
    async get(k) {
      const r = await cache.match(url(k));
      return r ? r.json() : null;
    },
    async put(k, v, ttl) {
      await cache.put(url(k), new Response(JSON.stringify(v), { headers: { "content-type": "application/json", "cache-control": `max-age=${ttl}` } }));
    },
  };
}

/** The HTTP answer for a protection error: friendly, with Retry-After, never an internal message. */
export function errorResponse(e: unknown): Response {
  const body = (status: number, error: string, message: string, retryAfter?: number) =>
    Response.json({ error, message, ...(retryAfter ? { retryAfter } : {}) }, { status, headers: { "Cache-Control": "no-store", ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}) } });
  if (e instanceof InvalidQuery) return body(400, "invalid_query", e.message);
  if (e instanceof SortUnavailable) return body(422, "sort_unavailable", e.message);
  if (e instanceof RateLimited) return body(429, "rate_limited", "You're searching faster than we can keep up. Try again in a few seconds.", e.retryAfterSec);
  if (e instanceof SearchBusy) return body(503, "busy", "Search is busy right now. Your filters are kept: try again in a moment.", e.retryAfterSec);
  return body(503, "unavailable", "Search is temporarily unavailable. Your filters are kept: try again in a moment.", 5);
}
