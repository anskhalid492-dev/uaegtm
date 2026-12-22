// Security headers added to every response by the Worker entry (worker.ts).
// The policy is deliberately one that can't break Next.js or Turnstile: it does
// not restrict scripts (Next inlines some), but blocks framing (clickjacking),
// MIME sniffing, plugin content, cross-site form targets and base-URL hijacking.

export const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
};

const HSTS = "max-age=31536000; includeSubDomains";

/** `surface` is the part of UAEGTM this address serves (hosts.ts); app and admin addresses are never indexed. */
export function withSecurityHeaders(res: Response, url: URL, surface: "site" | "app" | "admin" = "site"): Response {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!out.headers.has(k)) out.headers.set(k, v);
  if (url.protocol === "https:") out.headers.set("Strict-Transport-Security", HSTS);
  if (surface !== "site") out.headers.set("X-Robots-Tag", "noindex, nofollow");
  if (isPrivatePath(url.pathname)) {
    // Admin and signed-in customer pages, and auth responses, must never be cached or indexed.
    out.headers.set("Cache-Control", "no-store");
    out.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return out;
}

const PRIVATE_PREFIXES = ["/admin", "/api/admin", "/app", "/api/auth", "/api/app", "/onboarding", "/invite", "/oauth", "/mcp", "/api/mcp-internal"];
/** Paths that show personal or administrative data. */
export function isPrivatePath(path: string): boolean {
  return PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}
