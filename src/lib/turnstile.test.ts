import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyTurnstile } from "./turnstile";

afterEach(() => vi.unstubAllGlobals());

const reply = (body: object) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));

describe("verifyTurnstile", () => {
  it("fails without a secret or token, without calling Cloudflare", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect(await verifyTurnstile("t", undefined)).toEqual({ ok: false, errors: ["missing-secret"] });
    expect(await verifyTurnstile(null, "s")).toEqual({ ok: false, errors: ["missing-input-response"] });
    expect(f).not.toHaveBeenCalled();
  });

  it("accepts a successful token from an allowed hostname", async () => {
    vi.stubGlobal("fetch", reply({ success: true, hostname: "uaegtm.com" }));
    expect(await verifyTurnstile("t", "s")).toEqual({ ok: true, errors: [] });
  });

  it("rejects a successful token from another hostname", async () => {
    vi.stubGlobal("fetch", reply({ success: true, hostname: "evil.example" }));
    expect(await verifyTurnstile("t", "s")).toEqual({ ok: false, errors: ["hostname-mismatch"] });
  });

  it("passes through Cloudflare error codes", async () => {
    vi.stubGlobal("fetch", reply({ success: false, "error-codes": ["timeout-or-duplicate"] }));
    expect(await verifyTurnstile("t", "s")).toEqual({ ok: false, errors: ["timeout-or-duplicate"] });
  });
});
