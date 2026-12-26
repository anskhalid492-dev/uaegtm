// Every public page of the website (C-142): the marketing pages from the copy inventory, the legal pages,
// and the Help Center and Blog pages that are live in the database right now. The SEO dashboard, the audit
// and the overlap checks all start from this one list, so a page can't be audited but missing from the table.
import * as blog from "@/lib/blog/service";
import type { Db } from "@/lib/db/types";
import * as help from "@/lib/help/service";
import { INVENTORY } from "@/lib/marketing/inventory";

export const KINDS = ["home", "core", "product", "industry", "professional", "location", "use-case", "comparison", "legal", "help", "blog-index", "blog-topic", "blog-article", "blog-other"] as const;
export type Kind = (typeof KINDS)[number];
export const KIND_LABEL: Record<Kind, string> = {
  home: "Homepage", core: "Core page", product: "Product", industry: "Industry", professional: "Professional", location: "Location", "use-case": "Use case",
  comparison: "Comparison", legal: "Legal", help: "Help Center", "blog-index": "Blog home", "blog-topic": "Blog topic", "blog-article": "Blog article", "blog-other": "Blog page",
};

export type SitePageRef = { path: string; label: string; kind: Kind; keyword: string | null; /** For Blog articles: the article id (its SEO fields live on the article). */ articleId?: string };

const GROUP: Record<string, Kind> = { Core: "core", Product: "product", Industry: "industry", "Decision-maker": "professional", Location: "location", "Use case": "use-case", Comparison: "comparison", Legal: "legal" };

/** The pages written in code (everything except the Help Center's and the Blog's database pages). */
export function staticPages(): SitePageRef[] {
  return INVENTORY.filter((p) => p.status === "live" && p.group !== "Account" && p.key !== "help" && p.key !== "blog").map((p) => ({
    path: p.path, label: p.h1, kind: p.path === "/" ? "home" : (GROUP[p.group] ?? "core"), keyword: p.keyword,
  }));
}

/** Every public page that exists now, in a stable order. */
export async function allPages(core: Db): Promise<SitePageRef[]> {
  const out = staticPages();
  const hs = await help.getSettings(core);
  if (help.isOpen(hs)) {
    out.push({ path: "/help", label: "Help Center", kind: "help", keyword: "UAEGTM help center" });
    const hp = await help.publicPaths(core);
    for (const c of hp.categories) out.push({ path: `/help/categories/${c}`, label: `Help: ${c.replace(/-/g, " ")}`, kind: "help", keyword: null });
    for (const a of hp.articles) out.push({ path: `/help/articles/${a.slug}`, label: `Help: ${a.slug.replace(/-/g, " ")}`, kind: "help", keyword: null });
  }
  const bs = await blog.getSettings(core);
  if (bs.open) {
    out.push({ path: "/blog", label: "Blog", kind: "blog-index", keyword: "UAE B2B sales blog" });
    const bp = await blog.publicPaths(core);
    for (const c of bp.categories) out.push({ path: `/blog/category/${c}`, label: `Blog topic: ${c.replace(/-/g, " ")}`, kind: "blog-topic", keyword: null });
    for (const a of bp.authors) out.push({ path: `/blog/author/${a}`, label: `Blog author: ${a}`, kind: "blog-other", keyword: null });
    for (const t of bp.tags) out.push({ path: `/blog/tag/${t}`, label: `Blog tag: ${t}`, kind: "blog-other", keyword: null });
    // Every live article, noindex ones included (the table shows their robots state).
    for (const a of await blog.liveArticles(core)) {
      const art = await blog.adminArticle(core, a.id);
      out.push({ path: `/blog/${a.slug}`, label: a.title, kind: "blog-article", keyword: art?.content.seo.focus || null, articleId: a.id });
    }
  }
  const seen = new Set<string>();
  return out.filter((p) => (seen.has(p.path) ? false : (seen.add(p.path), true)));
}

/** Paths the edge layer may change: public website pages only, never the app, admin, API or files. */
export const isSitePath = (p: string) => /^\/(?!admin(\/|$)|api(\/|$)|app(\/|$)|_next\/|sign-in|sign-up|onboarding|invite|oauth|mcp(\/|$)|\.well-known)[^?#\s]*$/.test(p) && !/\.[a-z0-9]{2,5}$/i.test(p);
export const isBlogArticlePath = (p: string) => /^\/blog\/(?!category\/|author\/|tag\/|search$|media\/|feed\.xml$)[a-z0-9-]+$/.test(p);
