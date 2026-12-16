// Shared search rate limits (C-51, founder 2026-12-16): strict across every Worker instance.
//
// Why not only the Rate Limiting binding: its counts are per location, approximate and eventually
// consistent (Cloudflare docs, checked 2026-12-16); measured on staging it let 60 of 60 simultaneous
// searches from one user through. Cloudflare recommends a Durable Object for a strict limit.
//
// Design (docs/decisions/ADR-0010-search-rate-limits.md):
// - One Durable Object per workspace (idFromName("ws:<id>")): no global bottleneck; it holds the
//   workspace's count and each member's count for the current 10-second window.
// - In memory only: no storage writes. With no pending work an object hibernates after ~10 s idle
//   and its state is discarded, which is exactly when the window's counts stop mattering.
// - Leases: an instance takes a few units at a time and spends them locally, so not every search
//   is a Durable Object request. Units granted in a window never exceed the limit across all
//   instances (unspent units simply expire with the window): strict, never looser.
// - Expensive operations (counts) cost more units, which bounds concurrent expensive work per user:
//   at most limit/cost of them start per window.
// - If the object can't be reached, the per-isolate limits and the binding still apply (protect.ts);
//   search is never blocked by the limiter itself failing.

import { RateLimited } from "./protect";

export type LimitPolicy = {
  /** Units per member per 10 s window, within one workspace. */
  userPer10s: number;
  /** Units per workspace per 10 s window (all members together). */
  workspacePer10s: number;
  /** Units a counts call costs (results and profiles cost 1). */
  countsCost: number;
  /** Units an instance asks for at once (fewer Durable Object requests; never more than allowed). */
  lease: number;
};

export const DEFAULT_POLICY: LimitPolicy = { userPer10s: 40, workspacePer10s: 150, countsCost: 2, lease: 4 };
export const WINDOW_MS = 10_000;

/** Configurable limits (env var SEARCH_LIMITS, JSON), clamped to sane bounds; defaults otherwise. */
export function parsePolicy(raw: unknown): LimitPolicy {
  let o: Partial<Record<keyof LimitPolicy, unknown>> = {};
  try {
    o = typeof raw === "string" ? JSON.parse(raw) : raw && typeof raw === "object" ? (raw as typeof o) : {};
  } catch {
    o = {};
  }
  const n = (v: unknown, d: number, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.trunc(v))) : d);
  return {
    userPer10s: n(o.userPer10s, DEFAULT_POLICY.userPer10s, 1, 1000),
    workspacePer10s: n(o.workspacePer10s, DEFAULT_POLICY.workspacePer10s, 1, 10_000),
    countsCost: n(o.countsCost, DEFAULT_POLICY.countsCost, 1, 20),
    lease: n(o.lease, DEFAULT_POLICY.lease, 1, 20),
  };
}

export type LeaseRequest = { user: string; want: number; need: number; policy: LimitPolicy };
export type LeaseResult = { granted: number; windowEnds: number; retryAfterSec: number };

/**
 * The counting itself (inside the Durable Object; plain class so it is unit-tested directly).
 * Grants at most `want` units, and only if at least `need` are available for both the member and
 * the workspace: all-or-nothing for the operation at hand, so a refused operation consumes nothing.
 */
export class WindowCounter {
  private start = 0;
  private workspace = 0;
  private users = new Map<string, number>();
  constructor(private now: () => number = Date.now) {}

  lease(r: LeaseRequest): LeaseResult {
    const t = this.now();
    const start = t - (t % WINDOW_MS);
    if (start !== this.start) {
      this.start = start;
      this.workspace = 0;
      this.users.clear();
    }
    const windowEnds = start + WINDOW_MS;
    const used = this.users.get(r.user) ?? 0;
    const room = Math.min(r.policy.userPer10s - used, r.policy.workspacePer10s - this.workspace);
    const need = Math.max(1, Math.trunc(r.need));
    if (room < need) return { granted: 0, windowEnds, retryAfterSec: Math.max(1, Math.ceil((windowEnds - t) / 1000)) };
    const granted = Math.min(room, Math.max(need, Math.trunc(r.want)));
    this.users.set(r.user, used + granted);
    this.workspace += granted;
    return { granted, windowEnds, retryAfterSec: 0 };
  }
}

/** The Durable Object stub as the limiter client sees it (RPC). */
export type LimiterStub = { lease(r: LeaseRequest): Promise<LeaseResult> };
export type LimiterNamespace = { idFromName(name: string): unknown; get(id: unknown): LimiterStub };

/**
 * Per-isolate client: spends leased units locally; asks the workspace's object for more only when
 * it runs out. Throws RateLimited when the shared limit is reached; returns quietly (letting the
 * other protections decide) if the object can't be reached.
 */
export function sharedLimiter(ns: LimiterNamespace | undefined, policy: LimitPolicy, onError: (e: unknown) => void = () => {}, now: () => number = Date.now) {
  const local = new Map<string, { units: number; until: number }>();
  // Requests on this instance that need units at the same moment share one object request.
  const pending = new Map<string, Promise<LeaseResult | null>>();
  // Units the requests on this instance are waiting for, per key: a lease asks for no more than that
  // (up to `lease`), so units aren't taken that nobody here will spend.
  const waiting = new Map<string, number>();
  const lease = (key: string, userId: string, workspaceId: string, cost: number): Promise<LeaseResult | null> => {
    let p = pending.get(key);
    if (!p) {
      const want = Math.max(cost, Math.min(policy.lease, waiting.get(key) ?? cost));
      p = (async () => {
        try {
          const r = await ns!.get(ns!.idFromName(`ws:${workspaceId}`)).lease({ user: userId, want, need: cost, policy });
          const b = local.get(key);
          // Units left from an older window are gone; this window's spare units are kept.
          local.set(key, { units: (b && b.until === r.windowEnds ? b.units : 0) + r.granted, until: r.windowEnds });
          return r;
        } catch (e) {
          onError(e);
          return null;
        } finally {
          pending.delete(key);
        }
      })();
      pending.set(key, p);
    }
    return p;
  };
  return {
    async take(userId: string, workspaceId: string, kind: "results" | "counts" | "profile"): Promise<void> {
      if (!ns) return;
      const cost = kind === "counts" ? policy.countsCost : 1;
      const key = `${workspaceId}\u0000${userId}`;
      waiting.set(key, (waiting.get(key) ?? 0) + cost);
      try {
        // Ends: every round either spends, is refused, or was granted units (at most the window's limit).
        for (;;) {
          const b = local.get(key);
          if (b && b.until > now() && b.units >= cost) {
            b.units -= cost;
            return;
          }
          // Let other requests that arrive at the same moment be counted before asking.
          if (!pending.has(key)) await Promise.resolve();
          const r = await lease(key, userId, workspaceId, cost);
          if (r === null) return; // unreachable: the per-instance limits and the binding still apply
          if (r.granted === 0) throw new RateLimited(r.retryAfterSec || 1);
          if (local.size > 10_000) for (const [k, v] of local) if (v.until <= now()) local.delete(k); // expired leases
        }
      } finally {
        const w = (waiting.get(key) ?? cost) - cost;
        if (w > 0) waiting.set(key, w);
        else waiting.delete(key);
      }
    },
  };
}
export type SharedLimiter = ReturnType<typeof sharedLimiter>;
