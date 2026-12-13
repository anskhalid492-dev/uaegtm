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

export function withSecurityHeaders(res: Response, url: URL): Response {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!out.headers.has(k)) out.headers.set(k, v);
  if (url.protocol === "https:") out.headers.set("Strict-Transport-Security", HSTS);
  if (url.pathname === "/admin" || url.pathname.startsWith("/admin/") || url.pathname.startsWith("/api/admin/")) {
    // Admin pages and data must never be cached or indexed.
    out.headers.set("Cache-Control", "no-store");
    out.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return out;
}
