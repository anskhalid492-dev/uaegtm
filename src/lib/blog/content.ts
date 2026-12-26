// Blog article content (C-141): every field an editor can change, as one JSON value. Autosave accepts work in
// progress (cleanContent never refuses a half-written draft); publishing needs the fields in publishProblems.
import { normalise, parse, slugify, textOf, wordCount, type Block } from "@/lib/help/markdown";

export type Source = { title: string; url: string };
export type Content = {
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  categoryId: string | null;
  authorIds: string[];
  tagIds: string[];
  cover: string | null;
  featured: boolean;
  seo: {
    title: string; description: string; canonical: string; focus: string; secondary: string[];
    ogTitle: string; ogDescription: string; ogImage: string | null; index: boolean;
  };
  geo: { summary: string; takeaways: string[]; questions: string[]; entities: string[]; sources: Source[]; verifiedAt: string | null };
};

export const LIMITS = { title: 140, slug: 100, excerpt: 320, body: 120_000, seoTitle: 70, seoDescription: 170, summary: 600, item: 200, items: 12 } as const;
/** Addresses under /blog that belong to the publication's own pages, so no article may use them. */
export const RESERVED_SLUGS = new Set(["category", "categories", "search", "author", "authors", "tag", "tags", "media", "page", "feed", "rss", "preview"]);

export const emptyContent = (): Content => ({
  title: "", slug: "", excerpt: "", body: "", categoryId: null, authorIds: [], tagIds: [], cover: null, featured: false,
  seo: { title: "", description: "", canonical: "", focus: "", secondary: [], ogTitle: "", ogDescription: "", ogImage: null, index: true },
  geo: { summary: "", takeaways: [], questions: [], entities: [], sources: [], verifiedAt: null },
});

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const id = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9-]{4,64}$/.test(v) ? v : null);
const ids = (v: unknown, max: number) => (Array.isArray(v) ? [...new Set(v.map(id).filter((x): x is string => !!x))].slice(0, max) : []);
const list = (v: unknown, max: number = LIMITS.items, len: number = LIMITS.item) => (Array.isArray(v) ? v.map((x) => str(x, len)).filter(Boolean).slice(0, max) : typeof v === "string" ? v.split("\n").map((x) => str(x, len)).filter(Boolean).slice(0, max) : []);
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) ? v : null);
export const httpsUrl = (v: string) => /^https:\/\/[\w.-]+\.[a-z]{2,}(?::\d+)?(\/\S*)?$/i.test(v);

/** Normalises anything from the browser into a Content value. Never fails: drafts may be incomplete. */
export function cleanContent(raw: unknown): Content {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const seo = (b.seo && typeof b.seo === "object" ? b.seo : {}) as Record<string, unknown>;
  const geo = (b.geo && typeof b.geo === "object" ? b.geo : {}) as Record<string, unknown>;
  const title = str(b.title, LIMITS.title);
  return {
    title,
    slug: slugify(str(b.slug, LIMITS.slug) || title).slice(0, LIMITS.slug).replace(/-+$/, ""),
    excerpt: str(b.excerpt, LIMITS.excerpt),
    body: typeof b.body === "string" ? b.body.replace(/\r\n?/g, "\n").slice(0, LIMITS.body) : "",
    categoryId: id(b.categoryId),
    authorIds: ids(b.authorIds, 4),
    tagIds: ids(b.tagIds, 12),
    cover: id(b.cover),
    featured: b.featured === true,
    seo: {
      title: str(seo.title, LIMITS.seoTitle), description: str(seo.description, LIMITS.seoDescription), canonical: str(seo.canonical, 300),
      focus: str(seo.focus, 80), secondary: list(seo.secondary, 10, 80), ogTitle: str(seo.ogTitle, 100), ogDescription: str(seo.ogDescription, 200),
      ogImage: id(seo.ogImage), index: seo.index !== false,
    },
    geo: {
      summary: str(geo.summary, LIMITS.summary), takeaways: list(geo.takeaways), questions: list(geo.questions), entities: list(geo.entities, 20, 80),
      sources: (Array.isArray(geo.sources) ? geo.sources : [])
        .map((x) => (x && typeof x === "object" ? { title: str((x as Source).title, 200), url: str((x as Source).url, 400) } : null))
        .filter((x): x is Source => !!x && !!x.title && httpsUrl(x.url))
        .slice(0, 30),
      verifiedAt: day(geo.verifiedAt),
    },
  };
}

/** Reads a stored content value (tolerates fields added later). */
export const readContent = (json: string | null): Content => {
  if (!json) return emptyContent();
  try {
    return cleanContent(JSON.parse(json));
  } catch {
    return emptyContent();
  }
};

/** What must be in place before an article can go live (publish, schedule or send for review). */
export function publishProblems(c: Content): string[] {
  const out: string[] = [];
  if (!c.title) out.push("Give the article a title.");
  if (!/^[a-z0-9][a-z0-9-]{1,99}$/.test(c.slug)) out.push("The slug may use lowercase letters, numbers and hyphens only.");
  else if (RESERVED_SLUGS.has(c.slug)) out.push(`"${c.slug}" is used by the Blog's own pages. Choose another slug.`);
  if (!c.excerpt) out.push("Write a short excerpt.");
  if (!c.body.trim()) out.push("The article has no content.");
  if (!c.categoryId) out.push("Choose a category.");
  if (!c.authorIds.length) out.push("Choose at least one author.");
  if (c.seo.canonical && !httpsUrl(c.seo.canonical)) out.push("A canonical URL must start with https://.");
  return out;
}

export const blocksOf = (c: Pick<Content, "body">): Block[] => parse(c.body, { blog: true });

/** Search text and word count, from the article as readers see it. */
export function derive(c: Content, extra: { category: string; tags: string[] }) {
  const text = textOf(blocksOf(c));
  return { searchText: normalise([c.title, c.excerpt, extra.tags.join(" "), extra.category, c.geo.summary, text].join(" ")), words: wordCount(text) };
}
export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 220));
