// SEO checks for a blog article (C-141), worked out from the article's own data. They say what is missing or
// out of range; they are not a score and make no promise about rankings.
import type { Block, Inline } from "@/lib/help/markdown";
import { blocksOf, type Content } from "./content";

export type Check = { key: string; label: string; ok: boolean; level: "fix" | "advice"; detail: string };
export type SeoContext = {
  /** Slugs of other published articles (internal /blog links must point at one of these). */
  liveSlugs: Set<string>;
  /** Live website paths (site map, Help, legal pages). */
  sitePaths: Set<string>;
  media: Map<string, { alt: string }>;
  dated: boolean;
};

export const seoTitleOf = (c: Content) => c.seo.title || `${c.title} | UAEGTM Blog`;
export const metaOf = (c: Content) => c.seo.description || c.excerpt;

function links(blocks: Block[]): string[] {
  const out: string[] = [];
  const walk = (c: Inline[]) => c.forEach((x) => (x.t === "a" ? (out.push(x.href), walk(x.c)) : x.t === "b" || x.t === "i" ? walk(x.c) : undefined));
  for (const b of blocks) {
    if (b.t === "p" || b.t === "h2" || b.t === "h3" || b.t === "h4") walk(b.c);
    else if (b.t === "ul" || b.t === "ol") b.items.forEach(walk);
    else if (b.t === "callout" || b.t === "quote") b.c.forEach(walk);
    else if (b.t === "table") [...b.head, ...b.rows.flat()].forEach(walk);
    else if (b.t === "steps") b.items.forEach((s) => (walk(s.title), walk(s.detail)));
  }
  return out;
}
const images = (blocks: Block[]) => blocks.flatMap((b) => (b.t === "img" ? [b] : b.t === "gallery" ? b.images : []));

/** Internal links (to UAEGTM pages) that don't point at a live page or a published article. */
export function brokenLinks(c: Content, ctx: SeoContext): string[] {
  return [...new Set(links(blocksOf(c)))].filter((href) => {
    const path = href.match(/^https:\/\/(?:www\.)?uaegtm\.com(\/[^?#]*)?/)?.[1] ?? (href.startsWith("/") ? href.split(/[?#]/)[0] : null);
    if (path === null) return false;
    const p = path.replace(/\/+$/, "") || "/";
    const blog = p.match(/^\/blog\/([a-z0-9-]+)$/);
    if (blog && !["category", "search", "author", "tag"].includes(blog[1])) return !ctx.liveSlugs.has(blog[1]);
    if (/^\/(blog(\/(category|author|tag)\/[a-z0-9-]+|\/search)?|help(\/.*)?)$/.test(p)) return false;
    return !ctx.sitePaths.has(p);
  });
}

export function seoChecks(c: Content, ctx: SeoContext): Check[] {
  const title = seoTitleOf(c);
  const meta = metaOf(c);
  const blocks = blocksOf(c);
  const noAlt = images(blocks).filter((i) => !i.alt.trim()).length;
  const coverAlt = c.cover ? (ctx.media.get(c.cover)?.alt ?? "").trim() : "";
  const broken = brokenLinks(c, ctx);
  const h2 = blocks.filter((b) => b.t === "h2").length;
  return [
    { key: "h1", label: "Headline (H1)", ok: !!c.title, level: "fix", detail: c.title ? "The title is the page's only H1." : "Add a title: it becomes the page's H1." },
    { key: "title", label: "SEO title length", ok: title.length >= 30 && title.length <= 60, level: "fix", detail: `${title.length} characters${c.seo.title ? "" : " (from the title)"}. Aim for 30 to 60.` },
    { key: "meta", label: "Meta description length", ok: meta.length >= 110 && meta.length <= 160, level: "fix", detail: meta ? `${meta.length} characters${c.seo.description ? "" : " (from the excerpt)"}. Aim for 110 to 160.` : "Write an excerpt or a meta description." },
    { key: "excerpt", label: "Excerpt", ok: !!c.excerpt, level: "fix", detail: c.excerpt ? "Shown on cards and under the headline." : "Write a short excerpt for cards and search results." },
    { key: "cover", label: "Featured image", ok: !!c.cover, level: "fix", detail: c.cover ? "Used on cards, the article header and social shares." : "Choose a featured image." },
    { key: "alt", label: "Image alt text", ok: noAlt === 0 && (!c.cover || !!coverAlt), level: "fix", detail: noAlt || (c.cover && !coverAlt) ? `${noAlt + (c.cover && !coverAlt ? 1 : 0)} image${noAlt + (c.cover && !coverAlt ? 1 : 0) === 1 ? " has" : "s have"} no alt text. Describe each image in Media or in the image line.` : "Every image has alt text." },
    { key: "links", label: "Internal links", ok: broken.length === 0, level: "fix", detail: broken.length ? `Not a live page or published article: ${broken.join(", ")}` : "Every link to a UAEGTM page works." },
    { key: "canonical", label: "Canonical URL", ok: true, level: "advice", detail: c.seo.canonical ? `Points to ${c.seo.canonical}. Search engines are asked to index that address instead.` : `Set automatically to /blog/${c.slug || "…"}.` },
    { key: "author", label: "Author", ok: c.authorIds.length > 0, level: "fix", detail: c.authorIds.length ? "Shown in the byline and structured data." : "Choose an author." },
    { key: "date", label: "Publication date", ok: ctx.dated, level: "advice", detail: ctx.dated ? "Set." : "Set when you publish or schedule the article." },
    { key: "headings", label: "Section headings", ok: h2 >= 2, level: "advice", detail: h2 >= 2 ? `${h2} sections, listed in the table of contents.` : "Split long articles into sections with ## headings." },
    { key: "focus", label: "Focus keyword in the title", ok: !c.seo.focus || title.toLowerCase().includes(c.seo.focus.toLowerCase()), level: "advice", detail: !c.seo.focus ? "No focus keyword set." : title.toLowerCase().includes(c.seo.focus.toLowerCase()) ? "The SEO title includes it." : `The SEO title doesn't include "${c.seo.focus}".` },
  ];
}
/** The number of "fix" checks that fail: the SEO status column in the article list. */
export const seoIssues = (checks: Check[]) => checks.filter((x) => x.level === "fix" && !x.ok).length;
