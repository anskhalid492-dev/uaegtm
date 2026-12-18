import { beforeEach, describe, expect, it } from "vitest";
import { breakerState, errorResponse, isOverload, POLICY, protect, RateLimited, resetProtection, SearchBusy, SearchUnavailable, type ProtectDeps } from "./protect";
import { InvalidQuery } from "./types";

const OVERLOAD = new Error("D1_ERROR: D1 DB is overloaded. Too many requests queued.");
let clock = 1_000_000;
const deps = (over: Partial<ProtectDeps> = {}): ProtectDeps => ({ now: () => clock, random: () => 0.5, sleep: async (ms) => void (clock += ms), ...over });
const op = (kind: "results" | "counts" | "profile", key = `${kind}:q`, user = "u1", ws = "w1") => ({ kind, key, userId: user, workspaceId: ws });

beforeEach(() => {
  resetProtection();
  clock += 60_000;
});

describe("search protection", () => {
  it("rate limits per user and per workspace", async () => {
    for (let i = 0; i < POLICY.userPer10s; i++) await protect(op("results", `k${i}`), async () => 1, deps());
    await expect(protect(op("results", "kx"), async () => 1, deps())).rejects.toBeInstanceOf(RateLimited);
    // Another user in the same workspace still gets through, until the workspace limit.
    await expect(protect(op("results", "ky", "u2"), async () => 1, deps())).resolves.toBe(1);
    // The binding is used when bound.
    const limiter = { limit: async ({ key }: { key: string }) => ({ success: !key.startsWith("u:blocked") }) };
    await expect(protect(op("results", "kz", "blocked"), async () => 1, deps({ userLimiter: limiter, workspaceLimiter: limiter }))).rejects.toBeInstanceOf(RateLimited);
    // A binding that lets everything through (approximate, per location) doesn't lift the exact limit.
    resetProtection();
    const lenient = { limit: async () => ({ success: true }) };
    for (let i = 0; i < POLICY.userPer10s; i++) await protect(op("results", `l${i}`, "u3"), async () => 1, deps({ userLimiter: lenient, workspaceLimiter: lenient }));
    await expect(protect(op("results", "lx", "u3"), async () => 1, deps({ userLimiter: lenient, workspaceLimiter: lenient }))).rejects.toBeInstanceOf(RateLimited);
  });

  it("retries an overloaded results query at most twice with backoff and jitter; counts never retry", async () => {
    let calls = 0;
    const slept: number[] = [];
    const d = deps({ sleep: async (ms) => void slept.push(ms) });
    await expect(protect(op("results"), async () => (++calls < 3 ? Promise.reject(OVERLOAD) : 7), d)).resolves.toBe(7);
    expect(calls).toBe(3);
    expect(slept).toEqual([50, 100]); // random 0.5 × 100 ms × 2^n
    resetProtection();
    calls = 0;
    await expect(protect(op("counts"), async () => (++calls, Promise.reject(OVERLOAD)), d)).rejects.toBeInstanceOf(SearchBusy);
    expect(calls).toBe(1);
  });

  it("opens the circuit after repeated overloads, fails fast, tells background jobs, then lets one probe through", async () => {
    let pressure = 0;
    const d = deps({ onPressure: () => void pressure++ });
    let calls = 0;
    await expect(protect(op("results", "a"), async () => (calls++, Promise.reject(OVERLOAD)), d)).rejects.toBeInstanceOf(SearchBusy);
    expect(breakerState(clock)).toBe("open");
    expect(pressure).toBe(1);
    // While open: no database call at all.
    const before = calls;
    await expect(protect(op("results", "b"), async () => (calls++, 1), d)).rejects.toBeInstanceOf(SearchBusy);
    expect(calls).toBe(before);
    // After the open period: one probe; while it runs, others are still turned away.
    clock += POLICY.breaker.openMs + 1;
    let release!: () => void;
    const probe = protect(op("results", "c"), () => new Promise<number>((r) => (release = () => r(5))), d);
    await expect(protect(op("results", "d"), async () => 1, d)).rejects.toBeInstanceOf(SearchBusy);
    release();
    await expect(probe).resolves.toBe(5);
    expect(breakerState(clock)).toBe("closed");
    await expect(protect(op("results", "e"), async () => 2, d)).resolves.toBe(2);
  });

  it("bounds concurrent counts and shares identical requests", async () => {
    const gates: (() => void)[] = [];
    const slow = () => new Promise<number>((r) => gates.push(() => r(1)));
    const running = Array.from({ length: POLICY.maxConcurrentCounts }, (_, i) => protect(op("counts", `c${i}`), slow, deps()));
    await expect(protect(op("counts", "c-extra"), slow, deps())).rejects.toBeInstanceOf(SearchBusy);
    // The same counts request joins the running one instead of being refused or run twice.
    let calls = 0;
    const joined = protect(op("counts", "c0"), async () => (calls++, 9), deps());
    gates.forEach((g) => g());
    expect(await Promise.all(running)).toEqual([1, 1, 1, 1]);
    expect(await joined).toBe(1);
    expect(calls).toBe(0);
  });

  it("caches bounded counts by index version only", async () => {
    const store = new Map<string, unknown>();
    let version = 1;
    let calls = 0;
    const d = deps({ cache: { get: async (k) => store.get(k) ?? null, put: async (k, v) => void store.set(k, v) }, version: async () => version });
    await protect(op("counts", "q"), async () => ++calls, d);
    await protect(op("counts", "q"), async () => ++calls, d);
    expect(calls).toBe(1);
    version = 2; // a publish
    await protect(op("counts", "q"), async () => ++calls, d);
    expect(calls).toBe(2);
    // Results are never cached (each page is re-checked against the suppression registry).
    await protect(op("results", "r"), async () => ++calls, d);
    await protect(op("results", "r"), async () => ++calls, d);
    expect(calls).toBe(4);
  });

  it("never exposes internal errors", async () => {
    await expect(protect(op("results", "z"), async () => Promise.reject(new Error("SQLITE_ERROR: no such column secret_col")), deps())).rejects.toBeInstanceOf(SearchUnavailable);
    await expect(protect(op("results", "y"), async () => Promise.reject(new InvalidQuery("Invalid cursor")), deps())).rejects.toBeInstanceOf(InvalidQuery);
    for (const e of [new SearchUnavailable(), new SearchBusy(2), new RateLimited(10), new Error("D1_ERROR: internal detail")]) {
      const r = errorResponse(e);
      const body = await r.text();
      expect(body).not.toMatch(/D1|SQLITE|internal detail/);
      expect([429, 503]).toContain(r.status);
    }
    expect((await errorResponse(new SearchBusy(3)).headers.get("Retry-After"))).toBe("3");
    expect(isOverload(OVERLOAD)).toBe(true);
    expect(isOverload(new Error("D1_ERROR: too many terms in compound SELECT"))).toBe(false);
  });
});

describe("sort_unavailable (C-71)", () => {
  it("is a 422 with the limit in plain words", async () => {
    const { SortUnavailable } = await import("./types");
    const { errorResponse } = await import("./protect");
    const r = errorResponse(new SortUnavailable("Company A–Z", 5000));
    expect(r.status).toBe(422);
    expect(await r.json()).toEqual({ error: "sort_unavailable", message: 'Sorting by "Company A–Z" works when a search has 5,000 results or fewer. Add filters to narrow it, or sort by name.' });
  });
});
