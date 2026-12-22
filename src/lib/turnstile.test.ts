import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyTurnstile } from "./turnstile";

afterEach(() => vi.unstubAllGlobals());

const ADMIN = ["admin.uaegtm.com"];
const reply = (body: object) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }));

describe("verifyTurnstile", () => {
  it("fails without a secret or token, without calling Cloudflare", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect(await verifyTurnstile("t", undefined, null, ADMIN)).toEqual({ ok: false, errors: ["missing-secret"] });
    expect(await verifyTurnstile(null, "s", null, ADMIN)).toEqual({ ok: false, errors: ["missing-input-response"] });
    expect(f).not.toHaveBeenCalled();
  });

  it("accepts a successful token from an allowed hostname", async () => {
    vi.stubGlobal("fetch", reply({ success: true, hostname: "admin.uaegtm.com" }));
    expect(await verifyTurnstile("t", "s", null, ADMIN)).toEqual({ ok: true, errors: [] });
  });

  it("rejects a successful token from another hostname, including UAEGTM's other addresses", async () => {
    for (const hostname of ["evil.example", "uaegtm.com", "app.uaegtm.com"]) {
      vi.stubGlobal("fetch", reply({ success: true, hostname }));
      expect(await verifyTurnstile("t", "s", null, ADMIN)).toEqual({ ok: false, errors: ["hostname-mismatch"] });
    }
  });

  it("passes through Cloudflare error codes", async () => {
    vi.stubGlobal("fetch", reply({ success: false, "error-codes": ["timeout-or-duplicate"] }));
    expect(await verifyTurnstile("t", "s", null, ADMIN)).toEqual({ ok: false, errors: ["timeout-or-duplicate"] });
  });
});
