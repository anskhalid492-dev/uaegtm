import { describe, expect, it } from "vitest";
import { hostPlan, routeRequest, routeResponse, surfaceOf, surfaceOfHost, turnstileHostnames } from "./hosts";

const PROD = { PUBLIC_SITE_URL: "https://uaegtm.com", PUBLIC_APP_URL: "https://app.uaegtm.com", PUBLIC_ADMIN_URL: "https://admin.uaegtm.com" };
const plan = hostPlan(PROD);
const go = (href: string, method = "GET") => routeRequest(plan, new URL(href), method);

describe("hostPlan", () => {
  it("splits only when all three addresses are set and differ", () => {
    expect(plan).toEqual({ split: true, site: "https://uaegtm.com", app: "https://app.uaegtm.com", admin: "https://admin.uaegtm.com" });
    const staging = "https://uaegtm-staging.uaegtm.workers.dev";
    expect(hostPlan({ PUBLIC_SITE_URL: staging, PUBLIC_APP_URL: staging, PUBLIC_ADMIN_URL: staging })).toEqual({ split: false });
    expect(hostPlan({ PUBLIC_APP_URL: PROD.PUBLIC_APP_URL, PUBLIC_ADMIN_URL: PROD.PUBLIC_ADMIN_URL })).toEqual({ split: false });
    expect(hostPlan({ ...PROD, PUBLIC_ADMIN_URL: PROD.PUBLIC_APP_URL })).toEqual({ split: false });
    expect(hostPlan({ ...PROD, PUBLIC_SITE_URL: "not a url" })).toEqual({ split: false });
    expect(hostPlan({})).toEqual({ split: false });
  });

  it("never routes when the split is off", () => {
    const off = hostPlan({});
    for (const p of ["/", "/admin", "/app", "/sign-in", "/api/admin/x"]) expect(routeRequest(off, new URL(`https://x.example${p}`), "POST")).toEqual({ kind: "serve" });
  });
});

describe("surfaceOf", () => {
  it("classifies paths", () => {
    for (const p of ["/admin", "/admin/login", "/api/admin/backups"]) expect(surfaceOf(p)).toBe("admin");
    for (const p of ["/app", "/app/people", "/sign-in", "/sign-up", "/onboarding", "/invite/abc", "/api/auth/sign-in/magic-link", "/api/app/actions", "/oauth/authorize", "/oauth/token", "/oauth/register", "/mcp", "/.well-known/oauth-authorization-server", "/api/integrations/google-sheets/callback"])
      expect(surfaceOf(p)).toBe("app");
    for (const p of ["/_next/static/chunks/a.js", "/api/health", "/api/billing/webhooks/stripe", "/favicon.ico", "/brand/logo.svg", "/flags/ae.svg", "/apple-icon.png", "/manifest.webmanifest"]) expect(surfaceOf(p)).toBe("shared");
    for (const p of ["/", "/pricing", "/application", "/admins", "/apps", "/integrations", "/integrations/mcp"]) expect(surfaceOf(p)).toBe("site");
  });

  it("knows each address; unknown addresses are the website", () => {
    expect(surfaceOfHost(plan, "app.uaegtm.com")).toBe("app");
    expect(surfaceOfHost(plan, "admin.uaegtm.com")).toBe("admin");
    expect(surfaceOfHost(plan, "uaegtm.com")).toBe("site");
    expect(surfaceOfHost(plan, "www.uaegtm.com")).toBe("site");
    expect(surfaceOfHost(plan, "uaegtm.uaegtm.workers.dev")).toBe("site");
  });
});

describe("routeRequest", () => {
  it("sends app and admin pages from the website to their own addresses, keeping path and query", () => {
    expect(go("https://uaegtm.com/admin/backups?x=1")).toEqual({ kind: "redirect", location: "https://admin.uaegtm.com/admin/backups?x=1", status: 308 });
    expect(go("https://www.uaegtm.com/sign-in?next=%2Fapp")).toEqual({ kind: "redirect", location: "https://app.uaegtm.com/sign-in?next=%2Fapp", status: 308 });
    expect(go("https://uaegtm.com/api/auth/magic-link/verify?token=t")).toEqual({ kind: "redirect", location: "https://app.uaegtm.com/api/auth/magic-link/verify?token=t", status: 308 });
    expect(go("https://uaegtm.com/app/people")).toMatchObject({ location: "https://app.uaegtm.com/app/people" });
  });

  it("keeps each address to its own part", () => {
    expect(go("https://app.uaegtm.com/admin")).toMatchObject({ kind: "redirect", location: "https://admin.uaegtm.com/admin" });
    expect(go("https://admin.uaegtm.com/app/lists")).toMatchObject({ kind: "redirect", location: "https://app.uaegtm.com/app/lists" });
    expect(go("https://app.uaegtm.com/pricing")).toMatchObject({ kind: "redirect", location: "https://uaegtm.com/pricing" });
    expect(go("https://admin.uaegtm.com/pricing")).toMatchObject({ kind: "redirect", location: "https://uaegtm.com/pricing" });
  });

  it("opens the app and admin at their start pages", () => {
    expect(go("https://app.uaegtm.com/")).toEqual({ kind: "redirect", location: "https://app.uaegtm.com/app", status: 307 });
    expect(go("https://admin.uaegtm.com/")).toEqual({ kind: "redirect", location: "https://admin.uaegtm.com/admin", status: 307 });
  });

  it("serves the right part on the right address", () => {
    for (const href of ["https://uaegtm.com/", "https://www.uaegtm.com/", "https://app.uaegtm.com/app", "https://app.uaegtm.com/mcp", "https://admin.uaegtm.com/admin/login", "https://admin.uaegtm.com/api/admin/health"])
      expect(go(href, "POST")).toEqual({ kind: "serve" });
  });

  it("serves shared paths everywhere", () => {
    for (const host of ["uaegtm.com", "app.uaegtm.com", "admin.uaegtm.com"])
      for (const p of ["/_next/static/a.js", "/api/health", "/api/billing/webhooks/stripe", "/brand/logo.svg"]) expect(go(`https://${host}${p}`, "POST")).toEqual({ kind: "serve" });
  });

  it("refuses anything but GET/HEAD on the wrong address instead of redirecting it", () => {
    expect(go("https://uaegtm.com/api/admin/backups", "POST")).toEqual({ kind: "refuse", target: "https://admin.uaegtm.com" });
    expect(go("https://admin.uaegtm.com/api/app/actions", "PUT")).toEqual({ kind: "refuse", target: "https://app.uaegtm.com" });
    expect(go("https://uaegtm.com/admin", "HEAD")).toMatchObject({ kind: "redirect" });
  });

  it("builds the responses", async () => {
    expect(routeResponse({ kind: "serve" })).toBeNull();
    const r = routeResponse({ kind: "redirect", location: "https://admin.uaegtm.com/admin", status: 308 })!;
    expect([r.status, r.headers.get("location")]).toEqual([308, "https://admin.uaegtm.com/admin"]);
    const refused = routeResponse({ kind: "refuse", target: "https://admin.uaegtm.com" })!;
    expect(refused.status).toBe(421);
    expect(await refused.text()).toContain("https://admin.uaegtm.com");
  });
});

describe("turnstileHostnames", () => {
  it("allows only the address that serves the form (plus www for an apex)", () => {
    expect(turnstileHostnames("https://uaegtm.com")).toEqual(["uaegtm.com", "www.uaegtm.com"]);
    expect(turnstileHostnames("https://app.uaegtm.com")).toEqual(["app.uaegtm.com"]);
    expect(turnstileHostnames("https://admin.uaegtm.com/")).toEqual(["admin.uaegtm.com"]);
    expect(turnstileHostnames(undefined)).toEqual([]);
  });
});
