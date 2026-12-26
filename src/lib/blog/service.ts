// Blog (founder brief, 2026-12-25; C-141; core/0045). Public reads only ever see published articles (or
// scheduled ones whose time has come), and nothing while the Blog is switched off. Every admin change goes
// through here: validated, version-checked so a stale editor can't overwrite newer work, and audited in the
// same batch. Autosave never creates a revision; saving a version, publishing, scheduling and restoring do.
import { auditStatement, type AuditAction } from "@/lib/audit/log";
import { newId, nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { normalise, slugify } from "@/lib/help/markdown";
import { cleanContent, derive, emptyContent, publishProblems, readContent, RESERVED_SLUGS, type Content } from "./content";
import { cleanFilename, inspectImage, MAX_IMAGE_BYTES } from "./image";

export const STATUSES = ["draft", "review", "scheduled", "published", "unpublished", "archived"] as const;
export type Status = (typeof STATUSES)[number];
export const PAGE_SIZE = 12;
/** A tag gets a public page only when switched on in the admin and it has at least this many articles. */
export const TAG_PAGE_MIN = 3;

type Fail = { ok: false; status: number; error: string };
const fail = (status: number, error: string): Fail => ({ ok: false, status, error });
const clip = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const ID = /^[A-Za-z0-9-]{4,64}$/;

// ------------------------------------------------------------------ settings

export type BlogSettings = { open: boolean; indexing: boolean };
export const DEFAULT_SETTINGS: BlogSettings = { open: true, indexing: true };
const SETTINGS_KEY = "blog";
export async function getSettings(core: Db): Promise<BlogSettings> {
  const row = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(SETTINGS_KEY).first<{ value: string }>();
  if (!row) return DEFAULT_SETTINGS;
  try {
    const v = JSON.parse(row.value) as Partial<BlogSettings>;
    return { open: v.open !== false, indexing: v.indexing !== false };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
export async function saveSettings(core: Db, admin: string, s: BlogSettings) {
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by").bind(SETTINGS_KEY, JSON.stringify(s), at, admin),
    auditStatement(core, { actor: admin, action: "blog.settings_changed", targetType: "blog", detail: s }, at),
  ]);
}

// ------------------------------------------------------------------ reference rows

export type Category = { id: string; slug: string; title: string; description: string; position: number; visible: boolean; seoTitle: string | null; metaDescription: string | null; articles: number };
export type Tag = { id: string; slug: string; name: string; description: string; archive: boolean; articles: number };
export type Author = { id: string; slug: string; name: string; role: string; bio: string; photo: string | null; links: { label: string; url: string }[]; articles: number };
export type Media = { id: string; contentType: string; bytes: number; width: number; height: number; filename: string; alt: string; title: string; caption: string; version: number; createdAt: string; updatedAt: string };

type CatRow = { id: string; slug: string; title: string; description: string; position: number; visible: number; seo_title: string | null; meta_description: string | null; articles?: number };
const cat = (r: CatRow): Category => ({ id: r.id, slug: r.slug, title: r.title, description: r.description, position: r.position, visible: r.visible === 1, seoTitle: r.seo_title, metaDescription: r.meta_description, articles: r.articles ?? 0 });
type TagRow = { id: string; slug: string; name: string; description: string; archive: number; articles?: number };
const tag = (r: TagRow): Tag => ({ id: r.id, slug: r.slug, name: r.name, description: r.description, archive: r.archive === 1, articles: r.articles ?? 0 });
type AuthRow = { id: string; slug: string; name: string; role: string; bio: string; photo: string | null; links: string; articles?: number };
const author = (r: AuthRow): Author => ({ id: r.id, slug: r.slug, name: r.name, role: r.role, bio: r.bio, photo: r.photo, links: JSON.parse(r.links) as Author["links"], articles: r.articles ?? 0 });
type MediaRow = { id: string; content_type: string; bytes: number; width: number; height: number; filename: string; alt: string; title: string; caption: string; version: number; created_at: string; updated_at: string };
const media = (r: MediaRow): Media => ({ id: r.id, contentType: r.content_type, bytes: r.bytes, width: r.width, height: r.height, filename: r.filename, alt: r.alt, title: r.title, caption: r.caption, version: r.version, createdAt: r.created_at, updatedAt: r.updated_at });

/** SQL: an article (alias a) the public may see at ?1. */
const LIVE = "(a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_at <= ?1))";
const DATE = "COALESCE(a.published_at, a.scheduled_at)";
/** Published articles counted per category/tag/author (json_each over the id lists). */
const liveCount = (where: string) => `(SELECT COUNT(*) FROM blog_articles a WHERE ${LIVE} AND ${where})`;

export async function categories(core: Db, now = nowIso()): Promise<Category[]> {
  const { results } = await core.prepare(`SELECT c.*, ${liveCount("a.category_id = c.id")} AS articles FROM blog_categories c ORDER BY c.position, c.title`).bind(now).all<CatRow>();
  return results.map(cat);
}
export async function tags(core: Db, now = nowIso()): Promise<Tag[]> {
  const { results } = await core.prepare(`SELECT t.*, ${liveCount("EXISTS (SELECT 1 FROM json_each(a.tags) j WHERE j.value = t.id)")} AS articles FROM blog_tags t ORDER BY t.name`).bind(now).all<TagRow>();
  return results.map(tag);
}
export async function authors(core: Db, now = nowIso()): Promise<Author[]> {
  const { results } = await core.prepare(`SELECT u.*, ${liveCount("EXISTS (SELECT 1 FROM json_each(a.authors) j WHERE j.value = u.id)")} AS articles FROM blog_authors u ORDER BY u.name`).bind(now).all<AuthRow>();
  return results.map(author);
}
export async function mediaByIds(core: Db, ids: string[]): Promise<Map<string, Media>> {
  const clean = [...new Set(ids.filter((x) => ID.test(x)))].slice(0, 200);
  if (!clean.length) return new Map();
  const { results } = await core.prepare(`SELECT * FROM blog_media WHERE id IN (${clean.map(() => "?").join(",")})`).bind(...clean).all<MediaRow>();
  return new Map(results.map((r) => [r.id, media(r)]));
}

// ------------------------------------------------------------------ articles: rows

type ARow = {
  id: string; slug: string; status: Status; title: string; excerpt: string; category_id: string | null; authors: string; tags: string; cover: string | null; featured: number;
  content: string; draft: string | null; version: number; words: number; views: number; created_by: string; created_at: string; updated_by: string; updated_at: string;
  published_at: string | null; modified_at: string | null; scheduled_at: string | null;
};
export type Article = {
  id: string; slug: string; status: Status; title: string; excerpt: string; categoryId: string | null; authorIds: string[]; tagIds: string[]; cover: string | null; featured: boolean;
  /** What readers see (or will see once published). */
  content: Content;
  /** Unpublished changes to a published article, if any. */
  draft: Content | null;
  version: number; words: number; views: number; createdBy: string; createdAt: string; updatedBy: string; updatedAt: string;
  publishedAt: string | null; modifiedAt: string | null; scheduledAt: string | null;
};
const article = (r: ARow): Article => ({
  id: r.id, slug: r.slug, status: r.status, title: r.title, excerpt: r.excerpt, categoryId: r.category_id, authorIds: JSON.parse(r.authors) as string[], tagIds: JSON.parse(r.tags) as string[],
  cover: r.cover, featured: r.featured === 1, content: readContent(r.content), draft: r.draft ? readContent(r.draft) : null, version: r.version, words: r.words, views: r.views,
  createdBy: r.created_by, createdAt: r.created_at, updatedBy: r.updated_by, updatedAt: r.updated_at, publishedAt: r.published_at, modifiedAt: r.modified_at, scheduledAt: r.scheduled_at,
});
/** The content an editor works on: pending changes if there are any, otherwise the article itself. */
export const working = (a: Article) => a.draft ?? a.content;
const isLive = (a: Pick<Article, "status" | "scheduledAt">, now = nowIso()) => a.status === "published" || (a.status === "scheduled" && !!a.scheduledAt && a.scheduledAt <= now);

/** A card on the public pages. */
export type Card = { id: string; slug: string; title: string; excerpt: string; cover: string | null; date: string; words: number; featured: boolean; category: { slug: string; title: string } | null; authors: { slug: string; name: string }[] };
const CARD = `a.id, a.slug, a.title, a.excerpt, a.cover, a.words, a.featured, a.authors, ${DATE} AS date, c.slug AS cslug, c.title AS ctitle`;
type CardRow = { id: string; slug: string; title: string; excerpt: string; cover: string | null; words: number; featured: number; authors: string; date: string; cslug: string | null; ctitle: string | null };
async function cards(core: Db, rows: CardRow[]): Promise<Card[]> {
  const ids = [...new Set(rows.flatMap((r) => JSON.parse(r.authors) as string[]))];
  const names = ids.length ? (await core.prepare(`SELECT id, slug, name FROM blog_authors WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all<{ id: string; slug: string; name: string }>()).results : [];
  const by = new Map(names.map((n) => [n.id, { slug: n.slug, name: n.name }]));
  return rows.map((r) => ({
    id: r.id, slug: r.slug, title: r.title, excerpt: r.excerpt, cover: r.cover, date: r.date, words: r.words, featured: r.featured === 1,
    category: r.cslug && r.ctitle ? { slug: r.cslug, title: r.ctitle } : null,
    authors: (JSON.parse(r.authors) as string[]).map((x) => by.get(x)).filter((x): x is { slug: string; name: string } => !!x),
  }));
}
const FROM = "FROM blog_articles a LEFT JOIN blog_categories c ON c.id = a.category_id";

// ------------------------------------------------------------------ public reads

export type Listing = { cards: Card[]; total: number; page: number; pages: number };
/** Published articles, newest first, one page at a time (never the whole table). */
export async function listing(core: Db, f: { page?: number; categoryId?: string; tagId?: string; authorId?: string; exclude?: string[] } = {}, now = nowIso()): Promise<Listing> {
  const where = [LIVE];
  const binds: unknown[] = [now];
  if (f.categoryId) { where.push("a.category_id = ?"); binds.push(f.categoryId); }
  if (f.tagId) { where.push("EXISTS (SELECT 1 FROM json_each(a.tags) j WHERE j.value = ?)"); binds.push(f.tagId); }
  if (f.authorId) { where.push("EXISTS (SELECT 1 FROM json_each(a.authors) j WHERE j.value = ?)"); binds.push(f.authorId); }
  const ex = (f.exclude ?? []).filter((x) => ID.test(x));
  if (ex.length) { where.push(`a.id NOT IN (${ex.map(() => "?").join(",")})`); binds.push(...ex); }
  const w = where.join(" AND ");
  const total = (await core.prepare(`SELECT COUNT(*) AS n FROM blog_articles a WHERE ${w}`).bind(...binds).first<{ n: number }>())?.n ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, Math.floor(f.page ?? 1)), pages);
  const { results } = await core.prepare(`SELECT ${CARD} ${FROM} WHERE ${w} ORDER BY ${DATE} DESC, a.id DESC LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`).bind(...binds).all<CardRow>();
  return { cards: await cards(core, results), total, page, pages };
}

/** The Blog home's lead story, editor's picks and (only when readers have actually viewed articles) the most read. */
export async function homeSections(core: Db, now = nowIso()) {
  const q = (where: string, order: string, limit: number) => core.prepare(`SELECT ${CARD} ${FROM} WHERE ${LIVE} ${where} ORDER BY ${order} LIMIT ${limit}`).bind(now).all<CardRow>().then((r) => cards(core, r.results));
  const [featured, newest, popular] = await Promise.all([q("AND a.featured = 1", `${DATE} DESC`, 4), q("", `${DATE} DESC`, 1), q("AND a.views >= 10", "a.views DESC", 4)]);
  const lead = featured[0] ?? newest[0] ?? null;
  return { lead, picks: featured.filter((x) => x.id !== lead?.id).slice(0, 3), popular: popular.length >= 3 ? popular : [] };
}

export async function publicCategory(core: Db, slug: string) {
  const r = await core.prepare("SELECT * FROM blog_categories WHERE slug = ? AND visible = 1").bind(slug).first<CatRow>();
  return r ? cat(r) : null;
}
export async function publicAuthor(core: Db, slug: string) {
  const r = await core.prepare("SELECT * FROM blog_authors WHERE slug = ?").bind(slug).first<AuthRow>();
  return r ? author(r) : null;
}
/** A tag's page, only when it is switched on and has enough published articles to be worth a page. */
export async function publicTag(core: Db, slug: string, now = nowIso()) {
  const r = await core.prepare(`SELECT t.*, ${liveCount("EXISTS (SELECT 1 FROM json_each(a.tags) j WHERE j.value = t.id)")} AS articles FROM blog_tags t WHERE t.slug = ?2`).bind(now, slug).first<TagRow>();
  return r && r.archive === 1 && (r.articles ?? 0) >= TAG_PAGE_MIN ? tag(r) : null;
}
/** Categories for the topic navigation: visible ones with at least one published article. */
export async function navCategories(core: Db, now = nowIso()) {
  return (await categories(core, now)).filter((c) => c.visible && c.articles > 0);
}

export type ArticlePage = {
  article: Article; category: Category | null; authors: Author[]; tags: Tag[]; media: Map<string, Media>;
  previous: Card | null; next: Card | null; related: Card[];
};
/** A published article with everything its page shows. Drafts, unpublished and archived articles are null. */
export async function publicArticle(core: Db, slug: string, now = nowIso()): Promise<ArticlePage | null> {
  const r = await core.prepare(`SELECT a.* FROM blog_articles a WHERE a.slug = ?2 AND ${LIVE}`).bind(now, slug).first<ARow>();
  return r ? pageFor(core, article(r), now) : null;
}
/** Builds the page data for an article (also used by the admin preview, with the working content). */
export async function pageFor(core: Db, a: Article, now = nowIso()): Promise<ArticlePage> {
  const c = a.content;
  const [catRow, auths, tgs, prev, next, rel] = await Promise.all([
    c.categoryId ? core.prepare("SELECT * FROM blog_categories WHERE id = ?").bind(c.categoryId).first<CatRow>() : Promise.resolve(null),
    c.authorIds.length ? core.prepare(`SELECT * FROM blog_authors WHERE id IN (${c.authorIds.map(() => "?").join(",")})`).bind(...c.authorIds).all<AuthRow>() : Promise.resolve({ results: [] as AuthRow[] }),
    c.tagIds.length ? core.prepare(`SELECT * FROM blog_tags WHERE id IN (${c.tagIds.map(() => "?").join(",")})`).bind(...c.tagIds).all<TagRow>() : Promise.resolve({ results: [] as TagRow[] }),
    a.publishedAt || a.scheduledAt ? core.prepare(`SELECT ${CARD} ${FROM} WHERE ${LIVE} AND (${DATE} < ?3 OR (${DATE} = ?3 AND a.id < ?2)) ORDER BY ${DATE} DESC, a.id DESC LIMIT 1`).bind(now, a.id, a.publishedAt ?? a.scheduledAt).all<CardRow>() : Promise.resolve({ results: [] as CardRow[] }),
    a.publishedAt || a.scheduledAt ? core.prepare(`SELECT ${CARD} ${FROM} WHERE ${LIVE} AND (${DATE} > ?3 OR (${DATE} = ?3 AND a.id > ?2)) ORDER BY ${DATE} ASC, a.id ASC LIMIT 1`).bind(now, a.id, a.publishedAt ?? a.scheduledAt).all<CardRow>() : Promise.resolve({ results: [] as CardRow[] }),
    // Related: shared tags first, then the same category, newest first.
    core
      .prepare(
        `SELECT ${CARD}, (SELECT COUNT(*) FROM json_each(a.tags) j WHERE j.value IN (SELECT value FROM json_each(?3))) AS shared
           ${FROM} WHERE ${LIVE} AND a.id <> ?2 AND (shared > 0 OR a.category_id = ?4) ORDER BY shared DESC, (a.category_id = ?4) DESC, ${DATE} DESC LIMIT 3`,
      )
      .bind(now, a.id, JSON.stringify(c.tagIds), c.categoryId ?? "")
      .all<CardRow>(),
  ]);
  const ids = [c.cover, c.seo.ogImage, ...auths.results.map((x) => x.photo), ...[...c.body.matchAll(/\/blog\/media\/([A-Za-z0-9-]{8,64})/g)].map((m) => m[1])].filter((x): x is string => !!x);
  const [m, cardsPrev, cardsNext, cardsRel] = await Promise.all([mediaByIds(core, ids), cards(core, prev.results), cards(core, next.results), cards(core, rel.results)]);
  const order = (list: { id: string }[], want: string[]) => want.map((x) => list.find((y) => y.id === x)).filter((x): x is NonNullable<typeof x> => !!x);
  return {
    article: a, category: catRow ? cat(catRow) : null, authors: order(auths.results.map((x) => author(x)), c.authorIds) as Author[], tags: order(tgs.results.map((x) => tag(x)), c.tagIds) as Tag[],
    media: m, previous: cardsPrev[0] ?? null, next: cardsNext[0] ?? null, related: cardsRel,
  };
}
/** Where an old address of a published article now lives (one hop, never a chain). */
export async function redirectFor(core: Db, slug: string, now = nowIso()): Promise<string | null> {
  const r = await core.prepare(`SELECT a.slug FROM blog_redirects r JOIN blog_articles a ON a.id = r.article_id WHERE r.slug = ?2 AND ${LIVE}`).bind(now, slug).first<{ slug: string }>();
  return r && r.slug !== slug ? r.slug : null;
}
export async function countView(core: Db, slug: string, now = nowIso()) {
  await core.prepare(`UPDATE blog_articles SET views = views + 1 WHERE slug = ?2 AND id IN (SELECT a.id FROM blog_articles a WHERE a.slug = ?2 AND ${LIVE})`).bind(now, slug).run();
}

/** Every public Blog address, for the sitemap. Articles with their own canonical elsewhere, or set to noindex, are left out. */
export async function publicPaths(core: Db, now = nowIso()) {
  const [arts, cats, auths, tgs] = await Promise.all([
    core.prepare(`SELECT a.slug, a.content, COALESCE(a.modified_at, a.published_at, a.scheduled_at) AS at FROM blog_articles a WHERE ${LIVE}`).bind(now).all<{ slug: string; content: string; at: string }>(),
    navCategories(core, now),
    authors(core, now),
    tags(core, now),
  ]);
  return {
    articles: arts.results.filter((a) => { const c = readContent(a.content); return !c.seo.canonical && c.seo.index; }).map((a) => ({ slug: a.slug, updatedAt: a.at })),
    categories: cats.map((c) => c.slug),
    authors: auths.filter((x) => x.articles >= 3).map((x) => x.slug),
    tags: tgs.filter((x) => x.archive && x.articles >= TAG_PAGE_MIN).map((x) => x.slug),
  };
}

// ------------------------------------------------------------------ search

const STOP = new Set(["a", "an", "and", "the", "to", "of", "in", "on", "for", "is", "it", "how", "do", "i", "my", "what", "can", "with", "or", "are", "does", "uae"]);
export const terms = (q: string) => [...new Set(normalise(q).split(" ").filter((t) => t.length > 1 && !STOP.has(t)))].slice(0, 8);
export type Hit = Card & { snippet: string };
/**
 * Searches published articles' title, excerpt, body, category and tags (all held in search_text). Every term
 * must match; results rank title > tags/excerpt > body. "uae" alone is too common to narrow anything, so it's
 * ignored unless it's the only word.
 */
export async function search(core: Db, q: string, page = 1, now = nowIso()): Promise<{ terms: string[]; hits: Hit[]; total: number; page: number; pages: number }> {
  let ts = terms(q);
  if (!ts.length && normalise(q).includes("uae")) ts = ["uae"];
  if (!ts.length) return { terms: [], hits: [], total: 0, page: 1, pages: 1 };
  const like = ts.map((_, i) => `a.search_text LIKE ?${i + 2}`).join(" AND ");
  const { results } = await core.prepare(`SELECT ${CARD}, a.search_text ${FROM} WHERE ${LIVE} AND ${like} LIMIT 300`).bind(now, ...ts.map((t) => `%${t}%`)).all<CardRow & { search_text: string }>();
  const scored = results
    .map((r) => {
      const title = normalise(r.title), ex = normalise(r.excerpt);
      let score = 0;
      for (const t of ts) score += (title.includes(t) ? 10 : 0) + (ex.includes(t) ? 4 : 0) + Math.min(5, r.search_text.split(t).length - 1);
      const at = Math.min(...ts.map((t) => { const i = r.search_text.indexOf(t); return i < 0 ? Infinity : i; }));
      const start = Number.isFinite(at) ? Math.max(0, at - 70) : 0;
      return { r, score, snippet: (start > 0 ? "…" : "") + r.search_text.slice(start, start + 180).replace(/\s+\S*$/, "") + "…" };
    })
    .sort((a, b) => b.score - a.score || b.r.date.localeCompare(a.r.date));
  const total = scored.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const p = Math.min(Math.max(1, Math.floor(page)), pages);
  const slice = scored.slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE);
  const cs = await cards(core, slice.map((x) => x.r));
  return { terms: ts, hits: cs.map((c, i) => ({ ...c, snippet: slice[i].snippet })), total, page: p, pages };
}

// ------------------------------------------------------------------ admin reads

export async function adminStats(core: Db, now = nowIso()) {
  const r = await core
    .prepare(
      `SELECT COUNT(*) AS total, SUM(${LIVE.replace(/a\./g, "")}) AS published, SUM(status = 'draft') AS drafts, SUM(status = 'review') AS review,
              SUM(status = 'scheduled' AND scheduled_at > ?1) AS scheduled, SUM(status = 'unpublished') AS unpublished, SUM(status = 'archived') AS archived,
              SUM(draft IS NOT NULL) AS pending, COALESCE(SUM(views), 0) AS views
         FROM blog_articles`,
    )
    .bind(now)
    .first<Record<string, number | null>>();
  const n = (k: string) => Number(r?.[k] ?? 0);
  return { total: n("total"), published: n("published"), drafts: n("drafts"), review: n("review"), scheduled: n("scheduled"), unpublished: n("unpublished"), archived: n("archived"), pending: n("pending"), views: n("views") };
}

export type AdminFilter = { q?: string; status?: Status | "live"; category?: string; author?: string; from?: string; to?: string; page?: number; sort?: "updated" | "published" | "title" | "views" };
export async function adminArticles(core: Db, f: AdminFilter, now = nowIso()) {
  const where: string[] = [];
  const binds: unknown[] = [now];
  const p = () => `?${binds.length}`;
  if (f.q) { binds.push(`%${f.q.toLowerCase()}%`); where.push(`(lower(a.title) LIKE ${p()} OR a.slug LIKE ${p()})`); }
  if (f.status === "live") where.push(LIVE);
  else if (f.status) { binds.push(f.status); where.push(`a.status = ${p()}`); }
  if (f.category) { binds.push(f.category); where.push(`a.category_id = ${p()}`); }
  if (f.author) { binds.push(f.author); where.push(`EXISTS (SELECT 1 FROM json_each(a.authors) j WHERE j.value = ${p()})`); }
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) { binds.push(`${f.from}T00:00:00.000Z`); where.push(`${DATE} >= ${p()}`); }
  if (f.to && /^\d{4}-\d{2}-\d{2}$/.test(f.to)) { binds.push(`${f.to}T23:59:59.999Z`); where.push(`${DATE} <= ${p()}`); }
  const w = `WHERE ?1 = ?1${where.length ? ` AND ${where.join(" AND ")}` : ""}`;
  const order = { updated: "a.updated_at DESC", published: `${DATE} IS NULL, ${DATE} DESC`, title: "a.title", views: "a.views DESC" }[f.sort ?? "updated"];
  const page = Math.max(1, f.page ?? 1);
  const [rows, total] = await Promise.all([
    core.prepare(`SELECT a.*, c.title AS ctitle FROM blog_articles a LEFT JOIN blog_categories c ON c.id = a.category_id ${w} ORDER BY ${order} LIMIT 50 OFFSET ${(page - 1) * 50}`).bind(...binds).all<ARow & { ctitle: string | null }>(),
    core.prepare(`SELECT COUNT(*) AS n FROM blog_articles a ${w}`).bind(...binds).first<{ n: number }>(),
  ]);
  return { rows: rows.results.map((r) => ({ ...article(r), categoryTitle: r.ctitle })), total: total?.n ?? 0, page };
}
export async function adminArticle(core: Db, id: string): Promise<Article | null> {
  const r = await core.prepare("SELECT * FROM blog_articles WHERE id = ?").bind(id).first<ARow>();
  return r ? article(r) : null;
}
/** Slugs of every published article (internal link checks and the link picker). */
export async function liveArticles(core: Db, now = nowIso()) {
  const { results } = await core.prepare(`SELECT a.id, a.slug, a.title FROM blog_articles a WHERE ${LIVE} ORDER BY ${DATE} DESC LIMIT 1000`).bind(now).all<{ id: string; slug: string; title: string }>();
  return results;
}
export type Revision = { id: string; version: number; status: string; content: Content; changedBy: string; note: string | null; createdAt: string };
export async function revisions(core: Db, articleId: string): Promise<Revision[]> {
  const { results } = await core.prepare("SELECT * FROM blog_revisions WHERE article_id = ? ORDER BY created_at DESC, version DESC LIMIT 100").bind(articleId).all<{ id: string; version: number; status: string; content: string; changed_by: string; note: string | null; created_at: string }>();
  return results.map((r) => ({ id: r.id, version: r.version, status: r.status, content: readContent(r.content), changedBy: r.changed_by, note: r.note, createdAt: r.created_at }));
}
export async function redirects(core: Db) {
  const { results } = await core.prepare("SELECT r.slug, r.created_at, a.id, a.slug AS current, a.title FROM blog_redirects r JOIN blog_articles a ON a.id = r.article_id ORDER BY r.created_at DESC LIMIT 500").all<{ slug: string; created_at: string; id: string; current: string; title: string }>();
  return results;
}

// ------------------------------------------------------------------ admin writes: articles

const audit = (core: Db, admin: string, action: AuditAction, id: string, detail?: Record<string, unknown>, at?: string) => auditStatement(core, { actor: admin, action, targetType: "blog_article", targetId: id, detail }, at);
const revision = (core: Db, articleId: string, version: number, status: string, c: Content, admin: string, note: string | null, at: string): DbStatement =>
  core.prepare("INSERT INTO blog_revisions (id, article_id, version, status, content, changed_by, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(newId(), articleId, version, status, JSON.stringify(c), admin, note, at);

/** The columns an article's content fills (list views, search, related articles). */
async function columns(core: Db, c: Content) {
  const [catRow, tagRows] = await Promise.all([
    c.categoryId ? core.prepare("SELECT title FROM blog_categories WHERE id = ?").bind(c.categoryId).first<{ title: string }>() : Promise.resolve(null),
    c.tagIds.length ? core.prepare(`SELECT name FROM blog_tags WHERE id IN (${c.tagIds.map(() => "?").join(",")})`).bind(...c.tagIds).all<{ name: string }>() : Promise.resolve({ results: [] as { name: string }[] }),
  ]);
  const d = derive(c, { category: catRow?.title ?? "", tags: tagRows.results.map((t) => t.name) });
  return { ...d, categoryOk: !c.categoryId || !!catRow };
}
const SET_COLUMNS = "title = ?, excerpt = ?, category_id = ?, authors = ?, tags = ?, cover = ?, featured = ?, content = ?, search_text = ?, words = ?";
const columnBinds = (c: Content, d: { searchText: string; words: number }) => [c.title, c.excerpt, c.categoryId, JSON.stringify(c.authorIds), JSON.stringify(c.tagIds), c.cover, c.featured ? 1 : 0, JSON.stringify(c), d.searchText, d.words];

/** A slug nobody else has: the article's own, or the wanted one with -2, -3… */
async function freeSlug(core: Db, want: string, selfId: string): Promise<string> {
  const base = (RESERVED_SLUGS.has(want) ? `${want}-article` : want) || "untitled";
  let s = base;
  for (let n = 2; await core.prepare("SELECT 1 FROM blog_articles WHERE slug = ? AND id <> ?").bind(s, selfId).first(); n++) s = `${base}-${n}`.slice(0, 100);
  return s;
}

/**
 * When an article that has been public changes its address, the old one keeps working: a redirect row that
 * points at the article (resolved only while it's live). A redirect holding the new slug is dropped.
 */
function renamed(core: Db, cur: Article, slug: string, at: string): DbStatement[] {
  if (cur.slug === slug) return [];
  return [
    core.prepare("DELETE FROM blog_redirects WHERE slug = ? AND article_id = ?").bind(slug, cur.id),
    ...(cur.publishedAt ? [core.prepare("INSERT INTO blog_redirects (slug, article_id, created_at) VALUES (?, ?, ?) ON CONFLICT (slug) DO UPDATE SET article_id = excluded.article_id").bind(cur.slug, cur.id, at)] : []),
  ];
}

/** A new, empty draft by the given (or first) author. */
export async function createArticle(core: Db, admin: string, raw?: unknown): Promise<{ ok: true; id: string } | Fail> {
  const c = raw ? cleanContent(raw) : emptyContent();
  if (!c.authorIds.length) {
    const first = await core.prepare("SELECT id FROM blog_authors ORDER BY created_at LIMIT 1").first<{ id: string }>();
    if (first) c.authorIds = [first.id];
  }
  const id = newId();
  c.slug = await freeSlug(core, c.slug || `untitled-${id.slice(0, 6)}`, id);
  const d = await columns(core, c);
  const at = nowIso();
  await core.batch([
    core.prepare(`INSERT INTO blog_articles (id, slug, status, created_by, created_at, updated_by, updated_at, ${SET_COLUMNS.replace(/ = \?/g, "")}) VALUES (?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(id, c.slug, admin, at, admin, at, ...columnBinds(c, d)),
    revision(core, id, 1, "draft", c, admin, "Created", at),
    audit(core, admin, "blog.article_created", id, { slug: c.slug }, at),
  ]);
  return { ok: true, id };
}

export type SaveResult = { ok: true; version: number; slug: string; savedAt: string } | (Fail & { current?: { version: number; updatedBy: string; updatedAt: string } });
/**
 * Saves the editor's content, only if nobody saved since `baseVersion` (otherwise 409 with who did, so the
 * editor can warn instead of overwriting). A published article keeps showing readers its published content:
 * the save lands in `draft` until "Publish changes". `note` (a named save) also records a revision.
 */
export async function saveContent(core: Db, admin: string, id: string, baseVersion: number, raw: unknown, note?: string | null): Promise<SaveResult> {
  const cur = await adminArticle(core, id);
  if (!cur) return fail(404, "That article doesn't exist.");
  if (cur.version !== baseVersion) return { ...fail(409, `This article was changed by ${cur.updatedBy} at ${cur.updatedAt}. Reload to see their version before you save.`), current: { version: cur.version, updatedBy: cur.updatedBy, updatedAt: cur.updatedAt } };
  const c = cleanContent(raw);
  c.slug = await freeSlug(core, c.slug || cur.slug, id);
  const at = nowIso();
  const next = cur.version + 1;
  const guard = "WHERE id = ? AND version = ?";
  let write: DbStatement;
  if (cur.status === "published") {
    write = core.prepare(`UPDATE blog_articles SET draft = ?, version = ?, updated_by = ?, updated_at = ? ${guard}`).bind(JSON.stringify(c), next, admin, at, id, baseVersion);
  } else {
    const d = await columns(core, c);
    write = core.prepare(`UPDATE blog_articles SET slug = ?, ${SET_COLUMNS}, draft = NULL, version = ?, updated_by = ?, updated_at = ? ${guard}`).bind(c.slug, ...columnBinds(c, d), next, admin, at, id, baseVersion);
  }
  const stmts = [write, ...(cur.status === "published" ? [] : renamed(core, cur, c.slug, at)), ...(note !== undefined && note !== null ? [revision(core, id, next, cur.status, c, admin, note.slice(0, 200) || "Saved", at), audit(core, admin, "blog.article_saved", id, { version: next }, at)] : [])];
  let r;
  try {
    r = await core.batch(stmts);
  } catch (e) {
    if (String(e).includes("UNIQUE")) return fail(409, "Another article already uses that slug.");
    throw e;
  }
  if (!r[0].meta.changes) return fail(409, "Someone else saved this article a moment ago. Reload to see their version.");
  return { ok: true, version: next, slug: c.slug, savedAt: at };
}

async function checkReady(core: Db, c: Content, selfId: string): Promise<string | null> {
  const problems = publishProblems(c);
  if (problems.length) return problems.join(" ");
  if (await core.prepare("SELECT 1 FROM blog_articles WHERE slug = ? AND id <> ?").bind(c.slug, selfId).first()) return "Another article already uses that slug.";
  if (!(await core.prepare("SELECT 1 FROM blog_categories WHERE id = ?").bind(c.categoryId).first())) return "That category doesn't exist any more.";
  const found = (await core.prepare(`SELECT COUNT(*) AS n FROM blog_authors WHERE id IN (${c.authorIds.map(() => "?").join(",")})`).bind(...c.authorIds).first<{ n: number }>())?.n ?? 0;
  if (found !== c.authorIds.length) return "One of the authors doesn't exist any more.";
  return null;
}

/**
 * Publishes the working content now. A slug change on an article that has been public before leaves a
 * redirect from the old address to the article (and frees the new slug from any redirect that held it).
 */
export async function publish(core: Db, admin: string, id: string, baseVersion: number): Promise<{ ok: true; version: number } | Fail> {
  const cur = await adminArticle(core, id);
  if (!cur) return fail(404, "That article doesn't exist.");
  if (cur.version !== baseVersion) return fail(409, `This article was changed by ${cur.updatedBy} since you opened it. Reload before publishing.`);
  if (cur.status === "archived") return fail(409, "Restore the article from the archive first.");
  const c = working(cur);
  const problem = await checkReady(core, c, id);
  if (problem) return fail(400, problem);
  const d = await columns(core, c);
  const at = nowIso();
  const next = cur.version + 1;
  const wasPublic = !!cur.publishedAt;
  const changed = JSON.stringify(c) !== JSON.stringify(cur.content);
  const stmts: DbStatement[] = [
    core
      .prepare(`UPDATE blog_articles SET slug = ?, ${SET_COLUMNS}, draft = NULL, status = 'published', scheduled_at = NULL, published_at = COALESCE(published_at, ?), modified_at = CASE WHEN ? THEN ? ELSE modified_at END, version = ?, updated_by = ?, updated_at = ? WHERE id = ? AND version = ?`)
      .bind(c.slug, ...columnBinds(c, d), at, wasPublic && changed ? 1 : 0, at, next, admin, at, id, baseVersion),
    core.prepare("DELETE FROM blog_redirects WHERE slug = ?").bind(c.slug),
  ];
  stmts.push(...renamed(core, cur, c.slug, at));
  stmts.push(revision(core, id, next, "published", c, admin, cur.status === "published" ? "Published changes" : "Published", at), audit(core, admin, "blog.article_published", id, { slug: c.slug, from: cur.status, renamedFrom: cur.slug !== c.slug ? cur.slug : undefined }, at));
  const r = await core.batch(stmts);
  if (!r[0].meta.changes) return fail(409, "Someone else saved this article a moment ago. Reload before publishing.");
  return { ok: true, version: next };
}

/** Schedules a not-yet-public article. The 15-minute cron flips it to published; pages show it from the minute it's due. */
export async function schedule(core: Db, admin: string, id: string, baseVersion: number, when: string): Promise<{ ok: true; version: number } | Fail> {
  const cur = await adminArticle(core, id);
  if (!cur) return fail(404, "That article doesn't exist.");
  if (cur.version !== baseVersion) return fail(409, "This article changed since you opened it. Reload before scheduling.");
  if (cur.status === "published") return fail(409, "This article is already published. Publish your changes instead, or unpublish it first.");
  if (cur.status === "archived") return fail(409, "Restore the article from the archive first.");
  const t = Date.parse(when);
  if (!Number.isFinite(t) || t <= Date.now() + 60_000) return fail(400, "Choose a publication time at least a minute from now.");
  if (t > Date.now() + 366 * 86_400_000) return fail(400, "Choose a time within the next year.");
  const c = working(cur);
  const problem = await checkReady(core, c, id);
  if (problem) return fail(400, problem);
  const at = nowIso();
  const iso = new Date(t).toISOString();
  const next = cur.version + 1;
  const r = await core.batch([
    core.prepare("UPDATE blog_articles SET status = 'scheduled', scheduled_at = ?, version = ?, updated_by = ?, updated_at = ? WHERE id = ? AND version = ?").bind(iso, next, admin, at, id, baseVersion),
    revision(core, id, next, "scheduled", c, admin, `Scheduled for ${iso}`, at),
    audit(core, admin, "blog.article_scheduled", id, { slug: c.slug, scheduledAt: iso }, at),
  ]);
  if (!r[0].meta.changes) return fail(409, "Someone else saved this article a moment ago. Reload before scheduling.");
  return { ok: true, version: next };
}

const MOVES: Record<"review" | "draft" | "unpublished" | "archived" | "restore", { from: Status[]; to: Status; action: AuditAction }> = {
  review: { from: ["draft", "unpublished"], to: "review", action: "blog.article_review" },
  draft: { from: ["review", "scheduled", "unpublished"], to: "draft", action: "blog.article_saved" },
  unpublished: { from: ["published", "scheduled"], to: "unpublished", action: "blog.article_unpublished" },
  archived: { from: ["draft", "review", "scheduled", "published", "unpublished"], to: "archived", action: "blog.article_archived" },
  restore: { from: ["archived"], to: "draft", action: "blog.article_restored" },
};
/**
 * Review, back to draft, unpublish, archive and restore. Leaving "published" folds any pending changes into
 * the article (nothing is lost), and the page stops being public at once (404, out of the sitemap).
 */
export async function move(core: Db, admin: string, id: string, baseVersion: number, kind: keyof typeof MOVES): Promise<{ ok: true; version: number } | Fail> {
  const cur = await adminArticle(core, id);
  if (!cur) return fail(404, "That article doesn't exist.");
  if (cur.version !== baseVersion) return fail(409, "This article changed since you opened it. Reload first.");
  const m = MOVES[kind];
  if (!m.from.includes(cur.status)) return fail(409, `A ${cur.status} article can't be moved to ${m.to}.`);
  if (kind === "review") {
    const problems = publishProblems(working(cur));
    if (problems.length) return fail(400, problems.join(" "));
  }
  const c = working(cur);
  const d = await columns(core, c);
  const at = nowIso();
  const next = cur.version + 1;
  let r;
  try {
    r = await core.batch([
      core.prepare(`UPDATE blog_articles SET slug = ?, ${SET_COLUMNS}, draft = NULL, status = ?, scheduled_at = NULL, version = ?, updated_by = ?, updated_at = ? WHERE id = ? AND version = ?`).bind(c.slug, ...columnBinds(c, d), m.to, next, admin, at, id, baseVersion),
      ...renamed(core, cur, c.slug, at),
      audit(core, admin, m.action, id, { slug: c.slug, from: cur.status, to: m.to }, at),
    ]);
  } catch (e) {
    if (String(e).includes("UNIQUE")) return fail(409, "Another article now uses this article's new slug. Change the slug and try again.");
    throw e;
  }
  if (!r[0].meta.changes) return fail(409, "Someone else saved this article a moment ago. Reload first.");
  return { ok: true, version: next };
}

/**
 * SEO fields changed from Admin → Marketing → SEO (C-142): written to the article itself and to its pending
 * changes, so the Blog editor and the SEO dashboard always show the same values. The share image stays the
 * editor's (it is a media id). Version-checked like every other save; keeps a revision.
 */
export async function updateSeo(core: Db, admin: string, id: string, baseVersion: number, seo: Omit<Content["seo"], "ogImage">): Promise<{ ok: true; version: number } | Fail> {
  const cur = await adminArticle(core, id);
  if (!cur) return fail(404, "That article doesn't exist.");
  if (cur.version !== baseVersion) return fail(409, `This article was changed by ${cur.updatedBy} at ${cur.updatedAt}. Reload before saving.`);
  const apply = (c: Content): Content => cleanContent({ ...c, seo: { ...c.seo, ...seo } });
  const content = apply(cur.content);
  const draft = cur.draft ? apply(cur.draft) : null;
  const at = nowIso();
  const next = cur.version + 1;
  const r = await core.batch([
    core.prepare("UPDATE blog_articles SET content = ?, draft = ?, version = ?, updated_by = ?, updated_at = ? WHERE id = ? AND version = ?").bind(JSON.stringify(content), draft ? JSON.stringify(draft) : null, next, admin, at, id, baseVersion),
    revision(core, id, next, cur.status, draft ?? content, admin, "SEO settings changed in the SEO dashboard", at),
    audit(core, admin, "blog.article_saved", id, { seo: true, version: next }, at),
  ]);
  return r[0].meta.changes ? { ok: true, version: next } : fail(409, "Someone else saved this article a moment ago. Reload before saving.");
}

/** Throws away unpublished changes to a published article (the published version stays as it is). */
export async function discardDraft(core: Db, admin: string, id: string, baseVersion: number): Promise<{ ok: true; version: number } | Fail> {
  const cur = await adminArticle(core, id);
  if (!cur) return fail(404, "That article doesn't exist.");
  if (!cur.draft) return fail(409, "There are no unpublished changes.");
  const at = nowIso();
  const r = await core.batch([
    core.prepare("UPDATE blog_articles SET draft = NULL, version = version + 1, updated_by = ?, updated_at = ? WHERE id = ? AND version = ?").bind(admin, at, id, baseVersion),
    revision(core, id, cur.version + 1, cur.status, cur.content, admin, "Discarded unpublished changes", at),
  ]);
  return r[0].meta.changes ? { ok: true, version: cur.version + 1 } : fail(409, "This article changed since you opened it. Reload first.");
}

/** Every saved version stays; restoring copies one into the editor's content as a new version. */
export async function restoreRevision(core: Db, admin: string, id: string, baseVersion: number, revisionId: string) {
  const rev = await core.prepare("SELECT version, content, created_at FROM blog_revisions WHERE id = ? AND article_id = ?").bind(revisionId, id).first<{ version: number; content: string; created_at: string }>();
  if (!rev) return fail(404, "That version doesn't exist.");
  const r = await saveContent(core, admin, id, baseVersion, JSON.parse(rev.content), `Restored version ${rev.version} (${rev.created_at})`);
  if (r.ok) await audit(core, admin, "blog.revision_restored", id, { revision: revisionId }).run();
  return r;
}

export async function duplicate(core: Db, admin: string, id: string) {
  const cur = await adminArticle(core, id);
  if (!cur) return fail(404, "That article doesn't exist.");
  const c = working(cur);
  return createArticle(core, admin, { ...c, title: `${c.title} (copy)`.slice(0, 140), slug: `${c.slug}-copy`, featured: false });
}

/** Deletes an article for good. Published or scheduled articles must be unpublished or archived first. */
export async function deleteArticle(core: Db, admin: string, id: string, confirmSlug: string): Promise<{ ok: true } | Fail> {
  const cur = await adminArticle(core, id);
  if (!cur) return fail(404, "That article doesn't exist.");
  if (cur.status === "published" || cur.status === "scheduled") return fail(409, "Unpublish or archive the article before deleting it.");
  if (confirmSlug !== cur.slug) return fail(400, "Type the article's slug to confirm.");
  const at = nowIso();
  await core.batch([
    core.prepare("DELETE FROM blog_redirects WHERE article_id = ?").bind(id),
    core.prepare("DELETE FROM blog_revisions WHERE article_id = ?").bind(id),
    core.prepare("DELETE FROM blog_articles WHERE id = ?").bind(id),
    audit(core, admin, "blog.article_deleted", id, { slug: cur.slug, title: cur.title }, at),
  ]);
  return { ok: true };
}

/** Scheduled articles whose time has come become published (15-minute cron). Pages already show them. */
export async function publishDue(core: Db, now = nowIso()): Promise<number> {
  const { results } = await core.prepare("SELECT id, slug, version FROM blog_articles WHERE status = 'scheduled' AND scheduled_at <= ?").bind(now).all<{ id: string; slug: string; version: number }>();
  if (!results.length) return 0;
  await core.batch(results.flatMap((r) => [
    core.prepare("DELETE FROM blog_redirects WHERE slug = ?").bind(r.slug),
    core.prepare("UPDATE blog_articles SET status = 'published', published_at = COALESCE(published_at, scheduled_at), version = version + 1, updated_by = 'system', updated_at = ? WHERE id = ? AND status = 'scheduled'").bind(now, r.id),
    audit(core, "system", "blog.article_published", r.id, { slug: r.slug, scheduled: true }, now),
  ]));
  return results.length;
}

export async function removeRedirect(core: Db, admin: string, slug: string) {
  const at = nowIso();
  const r = await core.batch([core.prepare("DELETE FROM blog_redirects WHERE slug = ?").bind(slug), auditStatement(core, { actor: admin, action: "blog.redirect_removed", targetType: "blog_redirect", targetId: slug }, at)]);
  return r[0].meta.changes ? { ok: true as const } : fail(404, "That redirect doesn't exist.");
}

// ------------------------------------------------------------------ categories, tags, authors

const SLUG = (max: number) => new RegExp(`^[a-z0-9][a-z0-9-]{1,${max - 1}}$`);
const refAudit = (core: Db, admin: string, action: AuditAction, type: string, id: string, detail: Record<string, unknown>, at: string) => auditStatement(core, { actor: admin, action, targetType: type, targetId: id, detail }, at);

export async function saveCategory(core: Db, admin: string, id: string | null, b: Record<string, unknown>): Promise<{ ok: true; id: string } | Fail> {
  const title = clip(b.title, 80);
  const slug = clip(b.slug, 80) || slugify(title);
  if (!title) return fail(400, "Give the category a name.");
  if (!SLUG(80).test(slug)) return fail(400, "The slug may use lowercase letters, numbers and hyphens only.");
  if (await core.prepare("SELECT 1 FROM blog_categories WHERE slug = ? AND id <> ?").bind(slug, id ?? "").first()) return fail(409, "Another category already uses that slug.");
  const v = [slug, title, clip(b.description, 300), b.visible === false ? 0 : 1, clip(b.seoTitle, 70) || null, clip(b.metaDescription, 170) || null];
  const at = nowIso();
  const cid = id ?? newId();
  const stmt = id
    ? core.prepare("UPDATE blog_categories SET slug = ?, title = ?, description = ?, visible = ?, seo_title = ?, meta_description = ?, updated_at = ? WHERE id = ?").bind(...v, at, id)
    : core.prepare("INSERT INTO blog_categories (id, slug, title, description, visible, seo_title, meta_description, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM blog_categories), ?, ?)").bind(cid, ...v, at, at);
  const r = await core.batch([stmt, refAudit(core, admin, "blog.category_changed", "blog_category", cid, { slug, created: !id }, at)]);
  if (id && !r[0].meta.changes) return fail(404, "That category doesn't exist.");
  return { ok: true, id: cid };
}
export async function reorderCategories(core: Db, admin: string, ids: string[]): Promise<{ ok: true } | Fail> {
  const clean = ids.filter((x) => ID.test(x)).slice(0, 200);
  if (!clean.length) return fail(400, "Nothing to reorder.");
  const at = nowIso();
  await core.batch([...clean.map((x, i) => core.prepare("UPDATE blog_categories SET position = ?, updated_at = ? WHERE id = ?").bind(i + 1, at, x)), auditStatement(core, { actor: admin, action: "blog.category_changed", targetType: "blog", detail: { reordered: clean.length } }, at)]);
  return { ok: true };
}
/** Only a category no article uses can be deleted (move them, or hide the category instead). */
export async function deleteCategory(core: Db, admin: string, id: string): Promise<{ ok: true } | Fail> {
  const n = (await core.prepare("SELECT COUNT(*) AS n FROM blog_articles WHERE category_id = ? OR json_extract(draft, '$.categoryId') = ?").bind(id, id).first<{ n: number }>())?.n ?? 0;
  if (n) return fail(409, `${n} ${n === 1 ? "article uses" : "articles use"} this category. Move ${n === 1 ? "it" : "them"} to another category, or hide the category instead.`);
  const at = nowIso();
  const r = await core.batch([core.prepare("DELETE FROM blog_categories WHERE id = ?").bind(id), refAudit(core, admin, "blog.category_changed", "blog_category", id, { deleted: true }, at)]);
  return r[0].meta.changes ? { ok: true } : fail(404, "That category doesn't exist.");
}

export async function saveTag(core: Db, admin: string, id: string | null, b: Record<string, unknown>): Promise<{ ok: true; id: string } | Fail> {
  const name = clip(b.name, 40);
  const slug = clip(b.slug, 60) || slugify(name);
  if (!name) return fail(400, "Give the tag a name.");
  if (!SLUG(60).test(slug)) return fail(400, "The slug may use lowercase letters, numbers and hyphens only.");
  if (await core.prepare("SELECT 1 FROM blog_tags WHERE (slug = ? OR lower(name) = lower(?)) AND id <> ?").bind(slug, name, id ?? "").first()) return fail(409, "A tag with that name or slug already exists.");
  const at = nowIso();
  const tid = id ?? newId();
  const v = [slug, name, clip(b.description, 300), b.archive === true ? 1 : 0];
  const stmt = id
    ? core.prepare("UPDATE blog_tags SET slug = ?, name = ?, description = ?, archive = ?, updated_at = ? WHERE id = ?").bind(...v, at, id)
    : core.prepare("INSERT INTO blog_tags (id, slug, name, description, archive, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(tid, ...v, at, at);
  const r = await core.batch([stmt, refAudit(core, admin, "blog.tag_changed", "blog_tag", tid, { slug, created: !id }, at)]);
  if (id && !r[0].meta.changes) return fail(404, "That tag doesn't exist.");
  return { ok: true, id: tid };
}
/** Deleting a tag takes it off every article (search text is rebuilt on each article's next save). */
export async function deleteTag(core: Db, admin: string, id: string): Promise<{ ok: true } | Fail> {
  const at = nowIso();
  const r = await core.batch([
    core.prepare("DELETE FROM blog_tags WHERE id = ?").bind(id),
    core.prepare("UPDATE blog_articles SET tags = (SELECT json_group_array(value) FROM json_each(blog_articles.tags) WHERE value <> ?1) WHERE EXISTS (SELECT 1 FROM json_each(blog_articles.tags) WHERE value = ?1)").bind(id),
    refAudit(core, admin, "blog.tag_changed", "blog_tag", id, { deleted: true }, at),
  ]);
  return r[0].meta.changes ? { ok: true } : fail(404, "That tag doesn't exist.");
}

export async function saveAuthor(core: Db, admin: string, id: string | null, b: Record<string, unknown>): Promise<{ ok: true; id: string } | Fail> {
  const name = clip(b.name, 80);
  const slug = clip(b.slug, 80) || slugify(name);
  if (!name) return fail(400, "Give the author a name.");
  if (!SLUG(80).test(slug)) return fail(400, "The slug may use lowercase letters, numbers and hyphens only.");
  if (await core.prepare("SELECT 1 FROM blog_authors WHERE slug = ? AND id <> ?").bind(slug, id ?? "").first()) return fail(409, "Another author already uses that slug.");
  const photo = typeof b.photo === "string" && ID.test(b.photo) ? b.photo : null;
  if (photo && !(await core.prepare("SELECT 1 FROM blog_media WHERE id = ?").bind(photo).first())) return fail(400, "Choose the photo from Media.");
  const links = (Array.isArray(b.links) ? b.links : [])
    .map((l) => (l && typeof l === "object" ? { label: clip((l as { label?: unknown }).label, 40), url: clip((l as { url?: unknown }).url, 300) } : null))
    .filter((l): l is { label: string; url: string } => !!l && !!l.label && /^https:\/\/\S+$/.test(l.url))
    .slice(0, 5);
  const at = nowIso();
  const aid = id ?? newId();
  const v = [slug, name, clip(b.role, 80), clip(b.bio, 600), photo, JSON.stringify(links)];
  const stmt = id
    ? core.prepare("UPDATE blog_authors SET slug = ?, name = ?, role = ?, bio = ?, photo = ?, links = ?, updated_at = ? WHERE id = ?").bind(...v, at, id)
    : core.prepare("INSERT INTO blog_authors (id, slug, name, role, bio, photo, links, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(aid, ...v, at, at);
  const r = await core.batch([stmt, refAudit(core, admin, "blog.author_changed", "blog_author", aid, { slug, created: !id }, at)]);
  if (id && !r[0].meta.changes) return fail(404, "That author doesn't exist.");
  return { ok: true, id: aid };
}
export async function deleteAuthor(core: Db, admin: string, id: string): Promise<{ ok: true } | Fail> {
  const n = (await core.prepare("SELECT COUNT(*) AS n FROM blog_articles a WHERE EXISTS (SELECT 1 FROM json_each(a.authors) j WHERE j.value = ?1) OR (a.draft IS NOT NULL AND EXISTS (SELECT 1 FROM json_each(a.draft, '$.authorIds') j WHERE j.value = ?1))").bind(id).first<{ n: number }>())?.n ?? 0;
  if (n) return fail(409, `${n} ${n === 1 ? "article names" : "articles name"} this author. Change the byline first.`);
  const at = nowIso();
  const r = await core.batch([core.prepare("DELETE FROM blog_authors WHERE id = ?").bind(id), refAudit(core, admin, "blog.author_changed", "blog_author", id, { deleted: true }, at)]);
  return r[0].meta.changes ? { ok: true } : fail(404, "That author doesn't exist.");
}

// ------------------------------------------------------------------ media

export type Put = (key: string, bytes: Uint8Array, mime: string) => Promise<void>;
export type Remove = (key: string) => Promise<void>;
export { MAX_IMAGE_BYTES };

export async function addMedia(core: Db, put: Put, admin: string, bytes: Uint8Array, filename: string, alt = ""): Promise<{ ok: true; media: Media } | Fail> {
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) return fail(413, "Images can be up to 5 MB.");
  const img = inspectImage(bytes);
  if (!img) return fail(415, "Upload a PNG, JPEG, WebP or GIF image (up to 12,000 pixels a side).");
  const id = newId();
  const key = `blog/${id}/1`;
  await put(key, bytes, img.type);
  const at = nowIso();
  const name = cleanFilename(filename);
  await core.batch([
    core.prepare("INSERT INTO blog_media (id, r2_key, content_type, bytes, width, height, filename, alt, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, key, img.type, bytes.length, img.width, img.height, name, clip(alt, 200), admin, at, at),
    auditStatement(core, { actor: admin, action: "blog.media_uploaded", targetType: "blog_media", targetId: id, detail: { bytes: bytes.length, type: img.type } }, at),
  ]);
  return { ok: true, media: { id, contentType: img.type, bytes: bytes.length, width: img.width, height: img.height, filename: name, alt: clip(alt, 200), title: "", caption: "", version: 1, createdAt: at, updatedAt: at } };
}
/** New bytes for an image every article already uses. The address stays; the version (and cache key) changes. */
export async function replaceMedia(core: Db, put: Put, remove: Remove, admin: string, id: string, bytes: Uint8Array): Promise<{ ok: true } | Fail> {
  const cur = await core.prepare("SELECT r2_key, version FROM blog_media WHERE id = ?").bind(id).first<{ r2_key: string; version: number }>();
  if (!cur) return fail(404, "That image doesn't exist.");
  if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) return fail(413, "Images can be up to 5 MB.");
  const img = inspectImage(bytes);
  if (!img) return fail(415, "Upload a PNG, JPEG, WebP or GIF image (up to 12,000 pixels a side).");
  const version = cur.version + 1;
  const key = `blog/${id}/${version}`;
  await put(key, bytes, img.type);
  const at = nowIso();
  const r = await core.batch([
    core.prepare("UPDATE blog_media SET r2_key = ?, content_type = ?, bytes = ?, width = ?, height = ?, version = ?, updated_at = ? WHERE id = ? AND version = ?").bind(key, img.type, bytes.length, img.width, img.height, version, at, id, cur.version),
    auditStatement(core, { actor: admin, action: "blog.media_changed", targetType: "blog_media", targetId: id, detail: { replaced: true, bytes: bytes.length } }, at),
  ]);
  if (!r[0].meta.changes) { await remove(key); return fail(409, "The image changed while uploading. Try again."); }
  await remove(cur.r2_key);
  return { ok: true };
}
export async function updateMedia(core: Db, admin: string, id: string, b: Record<string, unknown>): Promise<{ ok: true } | Fail> {
  const at = nowIso();
  const r = await core.batch([
    core.prepare("UPDATE blog_media SET alt = ?, title = ?, caption = ?, updated_at = ? WHERE id = ?").bind(clip(b.alt, 200), clip(b.title, 120), clip(b.caption, 300), at, id),
    auditStatement(core, { actor: admin, action: "blog.media_changed", targetType: "blog_media", targetId: id, detail: { fields: ["alt", "title", "caption"] } }, at),
  ]);
  return r[0].meta.changes ? { ok: true } : fail(404, "That image doesn't exist.");
}
export async function listMedia(core: Db, f: { q?: string; type?: string; page?: number } = {}) {
  const where: string[] = [];
  const binds: unknown[] = [];
  if (f.q) { where.push("(lower(filename) LIKE ? OR lower(alt) LIKE ? OR lower(title) LIKE ?)"); const l = `%${f.q.toLowerCase()}%`; binds.push(l, l, l); }
  if (f.type && ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(f.type)) { where.push("content_type = ?"); binds.push(f.type); }
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const page = Math.max(1, f.page ?? 1);
  const [rows, total] = await Promise.all([
    core.prepare(`SELECT * FROM blog_media ${w} ORDER BY created_at DESC LIMIT 48 OFFSET ${(page - 1) * 48}`).bind(...binds).all<MediaRow>(),
    core.prepare(`SELECT COUNT(*) AS n FROM blog_media ${w}`).bind(...binds).first<{ n: number }>(),
  ]);
  return { items: rows.results.map(media), total: total?.n ?? 0, page };
}
export async function mediaKey(core: Db, id: string) {
  return core.prepare("SELECT r2_key, content_type, version FROM blog_media WHERE id = ?").bind(id).first<{ r2_key: string; content_type: string; version: number }>();
}
/** Where an image is used: articles (cover, social image or body, published or not, pending changes included) and author photos. */
export async function mediaUsage(core: Db, id: string) {
  const like = `%${id}%`;
  const [arts, auths] = await Promise.all([
    core.prepare("SELECT id, title, slug, status FROM blog_articles WHERE content LIKE ? OR draft LIKE ? ORDER BY updated_at DESC LIMIT 50").bind(like, like).all<{ id: string; title: string; slug: string; status: Status }>(),
    core.prepare("SELECT id, name FROM blog_authors WHERE photo = ?").bind(id).all<{ id: string; name: string }>(),
  ]);
  return { articles: arts.results, authors: auths.results };
}
/** Deletes an image only when nothing uses it. */
export async function deleteMedia(core: Db, remove: Remove, admin: string, id: string): Promise<{ ok: true } | Fail> {
  const m = await mediaKey(core, id);
  if (!m) return fail(404, "That image doesn't exist.");
  const u = await mediaUsage(core, id);
  if (u.articles.length || u.authors.length) return fail(409, `This image is used by ${[...u.articles.map((a) => `"${a.title || a.slug}"`), ...u.authors.map((a) => `${a.name}'s profile`)].slice(0, 5).join(", ")}. Remove it there first.`);
  const at = nowIso();
  await core.batch([core.prepare("DELETE FROM blog_media WHERE id = ?").bind(id), auditStatement(core, { actor: admin, action: "blog.media_deleted", targetType: "blog_media", targetId: id }, at)]);
  await remove(m.r2_key);
  return { ok: true };
}
export const isLiveArticle = isLive;
