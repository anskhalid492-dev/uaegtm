import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { MetadataRoute } from "next";
import type { Db } from "@/lib/db/types";
import { getSettings as blogSettings, publicPaths as blogPaths } from "@/lib/blog/service";
import { getSettings, isOpen, publicPaths } from "@/lib/help/service";
import { LIVE_PATHS } from "@/lib/marketing/site-map";
import { listOverrides } from "@/lib/seo/overrides";
import { listRedirects } from "@/lib/seo/redirects";

// Public pages only: the homepage, every live landing page in the site map (C-97, C-105) and the Help Center's
// published categories and articles (read fresh; drafts and unpublished articles never appear). The Help
// Center is left out while it is off, private or not indexed (Admin → Help Center → Settings); the Blog (C-141)
// likewise, and also while it has no published article.
export const dynamic = "force-dynamic";

const SITE = "https://uaegtm.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = LIVE_PATHS.filter((p) => p !== "/help").map((p) => ({ url: `${SITE}${p === "/" ? "/" : p}`, changeFrequency: "weekly", priority: p === "/" ? 1 : 0.8 }));
  try {
    const { env } = await getCloudflareContext({ async: true });
    const core = (env as unknown as { DB?: Db }).DB;
    if (!core) return pages;
    const all = [...pages, ...(await blogEntries(core)), ...(await helpEntries(core))];
    // SEO overrides and redirects (C-142): pages set to noindex, pointed at another canonical, or redirected away
    // are left out, so the sitemap only lists public canonical addresses.
    const [o, r] = await Promise.all([listOverrides(core).catch(() => []), listRedirects(core).catch(() => [])]);
    const drop = new Set([...o.filter((x) => x.fields.noindex || (x.fields.canonical && x.fields.canonical.replace(SITE, "") !== x.path)).map((x) => x.path), ...r.filter((x) => x.enabled).map((x) => x.source)]);
    return all.filter((e) => !drop.has(e.url.replace(SITE, "") || "/"));
  } catch {
    return pages;
  }
}

/** The Blog's published articles, topics, and the author and tag pages that exist (C-141); nothing while it's off, not indexed or empty. */
async function blogEntries(core: Db): Promise<MetadataRoute.Sitemap> {
  const s = await blogSettings(core);
  if (!s.open || !s.indexing) return [];
  const b = await blogPaths(core);
  if (!b.articles.length) return [];
  return [
    { url: `${SITE}/blog`, changeFrequency: "daily", priority: 0.7 },
    ...b.categories.map((c) => ({ url: `${SITE}/blog/category/${c}`, changeFrequency: "weekly" as const, priority: 0.5 })),
    ...b.authors.map((a) => ({ url: `${SITE}/blog/author/${a}`, changeFrequency: "monthly" as const, priority: 0.3 })),
    ...b.tags.map((t) => ({ url: `${SITE}/blog/tag/${t}`, changeFrequency: "weekly" as const, priority: 0.3 })),
    ...b.articles.map((a) => ({ url: `${SITE}/blog/${a.slug}`, lastModified: a.updatedAt, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}

async function helpEntries(core: Db): Promise<MetadataRoute.Sitemap> {
  const s = await getSettings(core);
  if (!isOpen(s) || !s.indexing) return [];
  const help = await publicPaths(core);
  return [
    { url: `${SITE}/help`, changeFrequency: "weekly", priority: 0.7 },
    ...help.categories.map((c) => ({ url: `${SITE}/help/categories/${c}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...help.authors.map((a) => ({ url: `${SITE}/help/authors/${a}`, changeFrequency: "monthly" as const, priority: 0.4 })),
    ...help.articles.map((a) => ({ url: `${SITE}/help/articles/${a.slug}`, lastModified: a.updatedAt, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
