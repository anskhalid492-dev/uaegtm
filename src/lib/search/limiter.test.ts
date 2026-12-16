import { describe, expect, it } from "vitest";
import { DEFAULT_POLICY, parsePolicy, sharedLimiter, WindowCounter, type LimiterNamespace } from "./limiter";
import { RateLimited } from "./protect";

// One Durable Object per workspace, as Cloudflare runs it: a counter per name, shared by every caller.
function namespace(now: () => number) {
  const objects = new Map<string, WindowCounter>();
  let requests = 0;
  const ns: LimiterNamespace = {
    idFromName: (name) => name,
    get: (id) => ({
      lease: async (r) => {
        requests++;
        await new Promise((res) => setTimeout(res, Math.random() * 3)); // calls interleave like real RPC
        const name = String(id);
        if (!objects.has(name)) objects.set(name, new WindowCounter(now));
        return objects.get(name)!.lease(r);
      },
    }),
  };
  return { ns, requests: () => requests, objects };
}

async function settle(ps: Promise<void>[]) {
  const r = await Promise.allSettled(ps);
  return { ok: r.filter((x) => x.status === "fulfilled").length, limited: r.filter((x) => x.status === "rejected" && x.reason instanceof RateLimited).length };
}

describe("shared search rate limits", () => {
  it("blocks excess searches across many Worker instances (the staging failure: 60 of 60 got through)", async () => {
    const clock = 1_000_000_000_000;
    const { ns, requests } = namespace(() => clock);
    // 12 instances (separate clients, each with its own local leases), one user, 60 searches at once.
    const instances = Array.from({ length: 12 }, () => sharedLimiter(ns, DEFAULT_POLICY, undefined, () => clock));
    const r = await settle(Array.from({ length: 60 }, (_, i) => instances[i % 12].take("u1", "w1", "results")));
    expect(r.ok).toBe(DEFAULT_POLICY.userPer10s); // exactly the limit, never more
    expect(r.limited).toBe(60 - DEFAULT_POLICY.userPer10s);
    expect(requests()).toBeLessThan(60); // leases: fewer object requests than searches
  });

  it("limits a workspace across members, keeps workspaces apart, and costs counts more", async () => {
    let clock = 2_000_000_000_000;
    const { ns, objects } = namespace(() => clock);
    const policy = { ...DEFAULT_POLICY, userPer10s: 10, workspacePer10s: 25, lease: 1 };
    const a = sharedLimiter(ns, policy, undefined, () => clock);
    const b = sharedLimiter(ns, policy, undefined, () => clock);
    const r = await settle(Array.from({ length: 40 }, (_, i) => (i % 2 ? a : b).take(`m${i % 4}`, "w1", "results")));
    expect(r.ok).toBe(25); // workspace limit across 4 members and 2 instances
    expect((await settle([a.take("m9", "w2", "results")])).ok).toBe(1); // another workspace: its own object
    expect([...objects.keys()].sort()).toEqual(["ws:w1", "ws:w2"]);
    // A new window starts fresh; counts cost countsCost units.
    clock += 10_000;
    const c = await settle(Array.from({ length: 10 }, () => a.take("m1", "w1", "counts")));
    expect(c.ok).toBe(Math.floor(10 / policy.countsCost));
  });

  it("a refused operation consumes nothing; units never carry into the next window", async () => {
    let clock = 3_000_000_000_000;
    const counter = new WindowCounter(() => clock);
    const p = { ...DEFAULT_POLICY, userPer10s: 5 };
    expect(counter.lease({ user: "u", want: 4, need: 1, policy: p }).granted).toBe(4);
    expect(counter.lease({ user: "u", want: 2, need: 2, policy: p })).toMatchObject({ granted: 0 }); // 1 left, 2 needed
    expect(counter.lease({ user: "u", want: 1, need: 1, policy: p }).granted).toBe(1); // still 1 left
    clock += 10_000;
    expect(counter.lease({ user: "u", want: 9, need: 1, policy: p }).granted).toBe(5);
    expect(counter.lease({ user: "u", want: 1, need: 1, policy: p }).retryAfterSec).toBeGreaterThanOrEqual(1);
  });

  it("an unreachable limiter never blocks search by itself (the other protections still apply)", async () => {
    const errors: unknown[] = [];
    const broken: LimiterNamespace = { idFromName: (n) => n, get: () => ({ lease: async () => Promise.reject(new Error("unreachable")) }) };
    await expect(sharedLimiter(broken, DEFAULT_POLICY, (e) => errors.push(e)).take("u", "w", "results")).resolves.toBeUndefined();
    expect(errors).toHaveLength(1);
  });

  it("limits are configurable and clamped", () => {
    expect(parsePolicy('{"userPer10s":20,"workspacePer10s":100,"countsCost":3,"lease":2}')).toEqual({ userPer10s: 20, workspacePer10s: 100, countsCost: 3, lease: 2 });
    expect(parsePolicy('{"userPer10s":-5,"lease":999}')).toMatchObject({ userPer10s: 1, lease: 20 });
    expect(parsePolicy("not json")).toEqual(DEFAULT_POLICY);
    expect(parsePolicy(undefined)).toEqual(DEFAULT_POLICY);
  });
});
