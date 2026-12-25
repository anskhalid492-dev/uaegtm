import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { MetadataRoute } from "next";
import type { Db } from "@/lib/db/types";
import { getSettings, isOpen, publicPaths } from "@/lib/help/service";
import { LIVE_PATHS } from "@/lib/marketing/site-map";

// Public pages only: the homepage, every live landing page in the site map (C-97, C-105) and the Help Center's
// published categories and articles (read fresh; drafts and unpublished articles never appear). The Help
// Center is left out while it is off, private or not indexed (Admin → Help Center → Settings).
export const dynamic = "force-dynamic";

const SITE = "https://uaegtm.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = LIVE_PATHS.filter((p) => p !== "/help").map((p) => ({ url: `${SITE}${p === "/" ? "/" : p}`, changeFrequency: "weekly", priority: p === "/" ? 1 : 0.8 }));
  try {
    const { env } = await getCloudflareContext({ async: true });
    const core = (env as unknown as { DB?: Db }).DB;
    if (!core) return pages;
    const s = await getSettings(core);
    if (!isOpen(s) || !s.indexing) return pages;
    const help = await publicPaths(core);
    return [
      ...pages,
      { url: `${SITE}/help`, changeFrequency: "weekly", priority: 0.7 },
      ...help.categories.map((c) => ({ url: `${SITE}/help/categories/${c}`, changeFrequency: "weekly" as const, priority: 0.6 })),
      ...help.authors.map((a) => ({ url: `${SITE}/help/authors/${a}`, changeFrequency: "monthly" as const, priority: 0.4 })),
      ...help.articles.map((a) => ({ url: `${SITE}/help/articles/${a.slug}`, lastModified: a.updatedAt, changeFrequency: "monthly" as const, priority: 0.6 })),
    ];
  } catch {
    return pages;
  }
}
