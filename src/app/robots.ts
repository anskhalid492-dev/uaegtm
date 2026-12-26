import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { MetadataRoute } from "next";
import type { Db } from "@/lib/db/types";
import { DEFAULT_SEO, FIXED_DISALLOW, getSeoSettings } from "@/lib/seo/settings";

// Only the public website is meant for search engines (C-96, C-97). App and admin addresses also send
// X-Robots-Tag: noindex on every response (src/lib/security-headers.ts). The fixed rules always apply; Admin →
// Marketing → SEO → Sitemap & robots can add rules, or (with confirmation) block the whole site (C-142).
export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  let s = DEFAULT_SEO;
  try {
    const core = ((await getCloudflareContext({ async: true })).env as unknown as { DB?: Db }).DB;
    if (core) s = await getSeoSettings(core);
  } catch {
    /* fixed rules only */
  }
  return {
    rules: s.blockAll ? { userAgent: "*", disallow: "/" } : { userAgent: "*", allow: "/", disallow: [...FIXED_DISALLOW, ...s.disallow] },
    sitemap: "https://uaegtm.com/sitemap.xml",
  };
}
