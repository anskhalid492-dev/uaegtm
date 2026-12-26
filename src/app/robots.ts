import type { MetadataRoute } from "next";

// Only the public website is meant for search engines (C-96, C-97). App and admin addresses also send
// X-Robots-Tag: noindex on every response (src/lib/security-headers.ts).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app", "/admin", "/api", "/help/search", "/blog/search", "/sign-in", "/sign-up", "/onboarding", "/invite", "/oauth"] },
    sitemap: "https://uaegtm.com/sitemap.xml",
  };
}
