import { describe, expect, it } from "vitest";
import { withSecurityHeaders } from "./security-headers";

const apply = (path: string, init?: ResponseInit, origin = "https://uaegtm.com") =>
  withSecurityHeaders(new Response("ok", init), new URL(path, origin)).headers;

describe("withSecurityHeaders", () => {
  it("blocks framing and sniffing on every page", () => {
    const h = apply("/");
    expect(h.get("x-frame-options")).toBe("DENY");
    expect(h.get("x-content-type-options")).toBe("nosniff");
    expect(h.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(h.get("strict-transport-security")).toContain("max-age=");
  });

  it("never caches or indexes admin pages and APIs", () => {
    for (const p of ["/admin", "/admin/imports", "/api/admin/health", "/app", "/app/account", "/api/auth/get-session"]) {
      const h = apply(p, { headers: { "cache-control": "public, max-age=600" } });
      expect(h.get("cache-control")).toBe("no-store");
      expect(h.get("x-robots-tag")).toContain("noindex");
    }
    expect(apply("/administrator").get("x-robots-tag")).toBeNull();
    expect(apply("/apps").get("x-robots-tag")).toBeNull();
    expect(apply("/sign-in").get("x-robots-tag")).toBeNull();
  });

  it("never lets the app or admin address be indexed, whatever the path (C-96)", () => {
    for (const surface of ["app", "admin"] as const) expect(withSecurityHeaders(new Response("x"), new URL("https://x.uaegtm.com/pricing"), surface).headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(withSecurityHeaders(new Response("x"), new URL("https://uaegtm.com/pricing"), "site").headers.get("x-robots-tag")).toBeNull();
  });

  it("sends HSTS only over https", () => {
    expect(apply("/", undefined, "http://localhost:8799").get("strict-transport-security")).toBeNull();
  });

  it("keeps the response status and body", async () => {
    const res = withSecurityHeaders(new Response("moved", { status: 302, headers: { location: "/x" } }), new URL("https://uaegtm.com/"));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("/x");
    expect(await res.text()).toBe("moved");
  });
});
