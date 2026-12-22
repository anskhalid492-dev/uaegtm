import type { MetadataRoute } from "next";
import { LIVE_PATHS } from "@/lib/marketing/site-map";

// Public pages only: the homepage and every live landing page in the site map (C-97, C-105).
export default function sitemap(): MetadataRoute.Sitemap {
  return LIVE_PATHS.map((p) => ({ url: `https://uaegtm.com${p === "/" ? "/" : p}`, changeFrequency: "weekly", priority: p === "/" ? 1 : 0.8 }));
}
