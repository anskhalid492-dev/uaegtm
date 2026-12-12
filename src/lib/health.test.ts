import { describe, expect, it, vi } from "vitest";
import { BUILD_INFO } from "@/generated/build-info";
import { deepHealth, deepHealthAllowed, safeEqual, shallowHealth, type HealthEnv } from "./health";

function fakeEnv(overrides: Partial<HealthEnv> = {}): HealthEnv & { writes: string[] } {
  const writes: string[] = [];
  const kv = new Map<string, string>();
  const r2 = new Map<string, string>();
  return {
    writes,
    APP_ENV: "production",
    DB: { prepare: () => ({ first: async <T,>() => ({ one: 1, tables: 3 }) as T }) },
    KV: {
      get: async (k) => kv.get(k) ?? null,
      put: async (k, v) => {
        writes.push(`kv:${k}`);
        kv.set(k, v);
      },
    },
    FILES: {
      put: async (k, v) => {
        writes.push(`r2:${k}`);
        r2.set(k, v);
      },
      get: async (k) => r2.get(k) ?? null,
      delete: async (k) => {
        r2.delete(k);
      },
    },
    JOBS: {
      send: async () => {
        writes.push("queue");
      },
    },
    TURNSTILE_SITE_KEY: "site",
    TURNSTILE_SECRET_KEY: "secret",
    RESEND_API_KEY: "key",
    ...overrides,
  };
}

describe("shallowHealth (public)", () => {
  it("is read-only: performs no KV, R2 or Queue writes", async () => {
    const env = fakeEnv();
    const res = await shallowHealth(env);
    // The build stamp differs per environment (local / staging / production), so compare to the generated value.
    expect(res).toEqual({ ok: true, env: "production", build: BUILD_INFO });
    expect(env.writes).toEqual([]);
  });

  it("reports not ok when D1 fails, without leaking the error", async () => {
    const env = fakeEnv({
      DB: {
        prepare: () => ({
          first: async () => {
            throw new Error("internal detail");
          },
        }),
      },
    });
    const res = await shallowHealth(env);
    expect(res.ok).toBe(false);
    expect(JSON.stringify(res)).not.toContain("internal detail");
  });
});

describe("deepHealth", () => {
  it("round-trips all bindings and cleans up the R2 probe", async () => {
    const env = fakeEnv();
    const res = await deepHealth(env, new Date("2026-12-12T00:00:00Z"));
    expect(res.ok).toBe(true);
    expect(Object.keys(res.checks).sort()).toEqual(["d1", "kv", "queues", "r2", "resend", "turnstile"]);
    expect(await env.FILES.get("health/deep_check.txt")).toBeNull();
  });

  it("does not require a Resend key outside production when email is disabled", async () => {
    const res = await deepHealth(fakeEnv({ APP_ENV: "staging", RESEND_API_KEY: undefined }));
    expect(res.checks.resend.ok).toBe(true);
    const enabled = await deepHealth(
      fakeEnv({ APP_ENV: "staging", RESEND_API_KEY: undefined, EMAIL_SEND_IN_NONPROD: "true" }),
    );
    expect(enabled.checks.resend.ok).toBe(false);
  });

  it("flags missing secrets", async () => {
    const res = await deepHealth(fakeEnv({ RESEND_API_KEY: undefined }));
    expect(res.ok).toBe(false);
    expect(res.checks.resend.ok).toBe(false);
  });
});

describe("deepHealthAllowed", () => {
  it("is disabled in production when no token is configured", () => {
    expect(deepHealthAllowed(fakeEnv({ HEALTH_CHECK_TOKEN: undefined }), "Bearer anything")).toBe(false);
  });
  it("requires the exact bearer token in production", () => {
    const env = fakeEnv({ HEALTH_CHECK_TOKEN: "s3cret-token" });
    expect(deepHealthAllowed(env, null)).toBe(false);
    expect(deepHealthAllowed(env, "Bearer wrong")).toBe(false);
    expect(deepHealthAllowed(env, "s3cret-token")).toBe(false);
    expect(deepHealthAllowed(env, "Bearer s3cret-token")).toBe(true);
  });
  it("is open in staging and development", () => {
    expect(deepHealthAllowed(fakeEnv({ APP_ENV: "staging" }), null)).toBe(true);
    expect(deepHealthAllowed(fakeEnv({ APP_ENV: undefined }), null)).toBe(true);
  });
});

describe("safeEqual", () => {
  it("compares correctly", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
    expect(safeEqual("", "")).toBe(true);
  });
});

vi.restoreAllMocks();
