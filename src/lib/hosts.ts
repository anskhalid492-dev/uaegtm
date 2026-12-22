// Which address serves which part of UAEGTM (C-96, ADR-0011).
// Production: uaegtm.com = website, app.uaegtm.com = customer app, admin.uaegtm.com = admin.
// The split is on only when PUBLIC_SITE_URL, PUBLIC_APP_URL and PUBLIC_ADMIN_URL are all set and
// all differ; otherwise (staging, previews, local) everything stays on one address, unchanged.

export type HostEnv = { PUBLIC_SITE_URL?: string; PUBLIC_APP_URL?: string; PUBLIC_ADMIN_URL?: string };
export type Surface = "site" | "app" | "admin";
export type HostPlan = { split: false } | { split: true; site: string; app: string; admin: string };

function origin(v: string | undefined): string | null {
  if (!v) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : null;
  } catch {
    return null;
  }
}

export function hostPlan(env: HostEnv): HostPlan {
  const site = origin(env.PUBLIC_SITE_URL);
  const app = origin(env.PUBLIC_APP_URL);
  const admin = origin(env.PUBLIC_ADMIN_URL);
  if (!site || !app || !admin) return { split: false };
  const hosts = new Set([new URL(site).host, new URL(app).host, new URL(admin).host]);
  return hosts.size === 3 ? { split: true, site, app, admin } : { split: false };
}

const under = (path: string, prefixes: readonly string[]) => prefixes.some((p) => path === p || path.startsWith(`${p}/`));

const ADMIN_PREFIXES = ["/admin", "/api/admin"];
// The customer app, its sign-in and everything signed-in customers or connected apps call.
const APP_PREFIXES = ["/app", "/api/app", "/sign-in", "/sign-up", "/onboarding", "/invite", "/api/auth", "/oauth", "/api/integrations", "/mcp", "/api/mcp-internal"];
// Served on every address: Next.js assets, health, provider webhooks (a webhook registered with an
// older address keeps working; it is signature-checked).
const SHARED_PREFIXES = ["/_next", "/api/health", "/api/billing/webhooks"];

/** Which part of UAEGTM a path belongs to; "shared" paths are served on every address. */
export function surfaceOf(path: string): Surface | "shared" {
  if (under(path, ADMIN_PREFIXES)) return "admin";
  if (under(path, APP_PREFIXES) || path.startsWith("/.well-known/oauth-")) return "app";
  if (under(path, SHARED_PREFIXES)) return "shared";
  // Public files (brand marks, flags, icons, manifest, robots): a dot in the last segment.
  if (/\.[a-z0-9]+$/i.test(path.slice(path.lastIndexOf("/") + 1))) return "shared";
  return "site";
}

/** The website's home page: its own address when the split is on, otherwise "/" on this address. */
export function siteHome(env: HostEnv): string {
  const plan = hostPlan(env);
  return plan.split ? `${plan.site}/` : "/";
}

/** Where the customer app lives, for links from the website: its own address when split, else "" (same address). */
export function appBase(env: HostEnv): string {
  const plan = hostPlan(env);
  return plan.split ? plan.app : "";
}

/** Which part an address serves. Unknown addresses (e.g. www) behave like the website. */
export function surfaceOfHost(plan: HostPlan, host: string): Surface {
  if (!plan.split) return "site";
  if (host === new URL(plan.app).host) return "app";
  if (host === new URL(plan.admin).host) return "admin";
  return "site";
}

export type Route = { kind: "serve" } | { kind: "redirect"; location: string; status: 307 | 308 } | { kind: "refuse"; target: string };

/** Decides what to do with a request before it reaches the app. */
export function routeRequest(plan: HostPlan, url: URL, method: string): Route {
  if (!plan.split) return { kind: "serve" };
  const here = surfaceOfHost(plan, url.host);
  const path = url.pathname;
  if (path === "/" && here === "app") return { kind: "redirect", location: `${plan.app}/app${url.search}`, status: 307 };
  if (path === "/" && here === "admin") return { kind: "redirect", location: `${plan.admin}/admin${url.search}`, status: 307 };
  const wanted = surfaceOf(path);
  if (wanted === "shared" || wanted === here) return { kind: "serve" };
  const target = plan[wanted];
  if (method !== "GET" && method !== "HEAD") return { kind: "refuse", target };
  return { kind: "redirect", location: `${target}${path}${url.search}`, status: 308 };
}

/** The response for a route that doesn't serve, or null to pass the request to the app. */
export function routeResponse(route: Route): Response | null {
  if (route.kind === "serve") return null;
  if (route.kind === "redirect") return new Response(null, { status: route.status, headers: { Location: route.location } });
  return new Response(`This address doesn't serve this request. Use ${route.target}.\n`, { status: 421, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

/**
 * Hostnames a Turnstile answer may come from for a form served at `url` (PUBLIC_APP_URL for customer
 * sign-in, PUBLIC_ADMIN_URL for admin sign-in). An apex address also allows its www. form.
 */
export function turnstileHostnames(url: string | undefined): string[] {
  const o = origin(url);
  if (!o) return [];
  const h = new URL(o).hostname;
  return !h.startsWith("www.") && h.split(".").length === 2 ? [h, `www.${h}`] : [h];
}
