// Help Center (founder brief, 2026-12-25; core/0039). Public reads only ever see published articles (or
// scheduled ones whose time has come) in visible, unarchived categories, and nothing at all when the Help
// Center is switched off or private. Every admin change goes through here: validated, saved with a revision
// where the content changed, and audited in the same batch.
import { auditStatement, type AuditAction } from "@/lib/audit/log";
import { aed, perThousandText } from "@/lib/billing/quote";
import type { PricingData } from "@/lib/billing/public-pricing";
import { expiryWords } from "@/lib/credits/settings";
import { newId, nowIso, type Db, type DbStatement } from "@/lib/db/types";
import { authorSlug } from "./authors";
import { fill, normalise, parse, slugify, textOf, wordCount, type Values } from "./markdown";
export { normalise };

export const STATUSES = ["draft", "published", "scheduled", "unpublished", "archived"] as const;
export type Status = (typeof STATUSES)[number];
export const ICONS = ["rocket", "database", "search", "sparkles", "coins", "users", "plug", "list", "shield", "life-buoy", "book", "settings"] as const;
export type Icon = (typeof ICONS)[number];

export type Category = { id: string; slug: string; title: string; description: string; icon: Icon; position: number; visible: boolean; archivedAt: string | null; articles: number };
export type ArticleRow = {
  id: string; slug: string; categoryId: string; title: string; description: string; body: string; featuredImage: string | null; author: string;
  status: Status; featured: boolean; gettingStarted: boolean; position: number; tags: string[]; related: string[]; seoTitle: string | null; metaDescription: string | null; canonical: string | null;
  words: number; views: number; helpful: number; unhelpful: number; createdAt: string; updatedAt: string; publishedAt: string | null; scheduledAt: string | null;
};
export type Summary = Pick<ArticleRow, "id" | "slug" | "title" | "description" | "updatedAt" | "words" | "author"> & { category: { slug: string; title: string; icon: Icon } };

export type HelpSettings = {
  enabled: boolean;
  /** false = private: the public Help Center answers 404 (admins can still preview). */
  public: boolean;
  title: string;
  description: string;
  searchPlaceholder: string;
  featured: string[];
  categoryOrder: "position" | "title";
  supportHref: string;
  indexing: boolean;
  seoTitle: string;
  seoDescription: string;
};
export const DEFAULT_SETTINGS: HelpSettings = {
  enabled: true, public: true,
  title: "Help Center",
  description: "Find answers, learn how UAEGTM works and get more from your business intelligence workspace.",
  searchPlaceholder: "Search the Help Center, e.g. credits, exports, Opportunity Finder",
  featured: [], categoryOrder: "position", supportHref: "/app/support", indexing: true,
  seoTitle: "UAEGTM Help Center: Guides and Answers | UAEGTM",
  seoDescription: "Help articles for UAEGTM's searches, databases, credits, exports, workspaces and integrations, written from how the product works today.",
};
const SETTINGS_KEY = "help_center";

const clip = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
export async function getSettings(core: Db): Promise<HelpSettings> {
  const row = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(SETTINGS_KEY).first<{ value: string }>();
  if (!row) return DEFAULT_SETTINGS;
  try {
    const v = JSON.parse(row.value) as Partial<HelpSettings>;
    return { ...DEFAULT_SETTINGS, ...v, featured: Array.isArray(v.featured) ? v.featured.filter((x): x is string => typeof x === "string").slice(0, 12) : DEFAULT_SETTINGS.featured };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
export function cleanSettings(b: Record<string, unknown>): HelpSettings | string {
  const s: HelpSettings = {
    enabled: b.enabled === true, public: b.public === true,
    title: clip(b.title, 80), description: clip(b.description, 240), searchPlaceholder: clip(b.searchPlaceholder, 100),
    featured: (Array.isArray(b.featured) ? b.featured : typeof b.featured === "string" ? b.featured.split(/[\s,]+/) : []).map((x) => clip(x, 120)).filter((x) => /^[a-z0-9-]{2,120}$/.test(x)).slice(0, 12),
    categoryOrder: b.categoryOrder === "title" ? "title" : "position",
    supportHref: clip(b.supportHref, 300), indexing: b.indexing === true, seoTitle: clip(b.seoTitle, 70), seoDescription: clip(b.seoDescription, 170),
  };
  if (!s.title || !s.description || !s.searchPlaceholder) return "Title, description and search placeholder are required.";
  if (!/^(\/(?!\/)\S*|https:\/\/\S+|mailto:\S+)$/.test(s.supportHref)) return "The support link must start with /, https:// or mailto:.";
  if (!s.seoTitle || !s.seoDescription) return "Default SEO title and description are required.";
  return s;
}
export async function saveSettings(core: Db, admin: string, s: HelpSettings) {
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by").bind(SETTINGS_KEY, JSON.stringify(s), at, admin),
    auditStatement(core, { actor: admin, action: "help.settings_changed", targetType: "help", detail: { enabled: s.enabled, public: s.public, indexing: s.indexing } }, at),
  ]);
}
/** Whether the public Help Center is open (switched on and public). */
export const isOpen = (s: HelpSettings) => s.enabled && s.public;

/** The live values articles may insert (markdown.ts {{…}}), from the same loader as /pricing. */
export function valuesFrom(p: PricingData, contactEmail: string): Values {
  const v: Values = { contact: contactEmail, ...(p.trial.enabled ? { "trial:credits": String(p.trial.credits), "trial:days": String(p.trial.days) } : {}), validity: p.expiry.mode === "never" ? "never expire" : `expire ${expiryWords(p.expiry)}` };
  if (p.email !== null) v["reveal:email"] = `${p.email} ${p.email === 1 ? "credit" : "credits"}`;
  if (p.phone !== null) v["reveal:phone"] = `${p.phone} ${p.phone === 1 ? "credit" : "credits"}`;
  for (const k of p.packs) {
    const id = k.id.toLowerCase();
    v[`price:${id}`] = aed(k.amountMinor);
    v[`credits:${id}`] = k.credits.toLocaleString("en-US");
    v[`per1000:${id}`] = perThousandText(k.amountMinor, k.credits);
    v[`name:${id}`] = k.name;
  }
  if (p.packs.length) v.packs = ["| Package | Credits | Price | Per 1,000 credits |", "|---|---|---|---|", ...p.packs.map((k) => `| ${k.name} | ${k.credits.toLocaleString("en-US")} | ${aed(k.amountMinor)} | ${perThousandText(k.amountMinor, k.credits)} |`)].join("\n");
  return v;
}

// ------------------------------------------------------------------ rows

type ARow = { id: string; slug: string; category_id: string; title: string; description: string; body: string; featured_image: string | null; author: string; status: Status; featured: number; getting_started: number; position: number; tags: string; related: string; seo_title: string | null; meta_description: string | null; canonical: string | null; words: number; views: number; helpful: number; unhelpful: number; created_at: string; updated_at: string; published_at: string | null; scheduled_at: string | null };
const article = (r: ARow): ArticleRow => ({
  id: r.id, slug: r.slug, categoryId: r.category_id, title: r.title, description: r.description, body: r.body, featuredImage: r.featured_image, author: r.author, status: r.status,
  featured: r.featured === 1, gettingStarted: r.getting_started === 1, position: r.position, tags: JSON.parse(r.tags) as string[], related: JSON.parse(r.related) as string[],
  seoTitle: r.seo_title, metaDescription: r.meta_description, canonical: r.canonical, words: r.words, views: r.views, helpful: r.helpful, unhelpful: r.unhelpful,
  createdAt: r.created_at, updatedAt: r.updated_at, publishedAt: r.published_at, scheduledAt: r.scheduled_at,
});
type CRow = { id: string; slug: string; title: string; description: string; icon: Icon; position: number; visible: number; archived_at: string | null; articles: number };
const category = (r: CRow): Category => ({ id: r.id, slug: r.slug, title: r.title, description: r.description, icon: r.icon, position: r.position, visible: r.visible === 1, archivedAt: r.archived_at, articles: r.articles });

/** SQL: an article (alias a) in a category (alias c) that the public may see at ?now. */
const LIVE = "(a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_at <= ?)) AND c.visible = 1 AND c.archived_at IS NULL";
const SUMMARY = "a.id, a.slug, a.title, a.description, a.updated_at, a.words, a.author, c.slug AS cslug, c.title AS ctitle, c.icon AS cicon";
type SRow = { id: string; slug: string; title: string; description: string; updated_at: string; words: number; author: string; cslug: string; ctitle: string; cicon: Icon };
const summary = (r: SRow): Summary => ({ id: r.id, slug: r.slug, title: r.title, description: r.description, updatedAt: r.updated_at, words: r.words, author: r.author, category: { slug: r.cslug, title: r.ctitle, icon: r.cicon } });

// ------------------------------------------------------------------ public reads

export async function publicCategories(core: Db, s: HelpSettings, now = nowIso()): Promise<Category[]> {
  const { results } = await core
    .prepare(`SELECT c.*, (SELECT COUNT(*) FROM help_articles a WHERE a.category_id = c.id AND ${LIVE.replace(" AND c.visible = 1 AND c.archived_at IS NULL", "")}) AS articles FROM help_categories c WHERE c.visible = 1 AND c.archived_at IS NULL ORDER BY ${s.categoryOrder === "title" ? "c.title" : "c.position, c.title"}`)
    .bind(now)
    .all<CRow>();
  return results.map(category).filter((c) => c.articles > 0);
}

export async function publicLists(core: Db, s: HelpSettings, now = nowIso()) {
  const q = (where: string, order: string, limit: number, binds: unknown[] = []) =>
    core.prepare(`SELECT ${SUMMARY} FROM help_articles a JOIN help_categories c ON c.id = a.category_id WHERE ${LIVE} ${where} ORDER BY ${order} LIMIT ${limit}`).bind(now, ...binds).all<SRow>().then((r) => r.results.map(summary));
  const featuredSlugs = s.featured;
  const [flagged, popular, recent, starting, chosen] = await Promise.all([
    q("AND a.featured = 1", "a.position, a.title", 6),
    q("AND a.views > 0", "a.views DESC, a.title", 6),
    q("", "a.updated_at DESC", 6),
    q("AND a.getting_started = 1", "a.position, a.title", 6),
    featuredSlugs.length ? q(`AND a.slug IN (${featuredSlugs.map(() => "?").join(",")})`, "a.title", 12, featuredSlugs) : Promise.resolve([] as Summary[]),
  ]);
  const featured = featuredSlugs.length ? featuredSlugs.map((sl) => chosen.find((x) => x.slug === sl)).filter((x): x is Summary => !!x) : flagged;
  return { featured, popular, recent, starting };
}

export const PAGE_SIZE = 20;
export async function publicCategory(core: Db, slug: string, page: number, now = nowIso()) {
  const c = await core.prepare("SELECT c.*, 0 AS articles FROM help_categories c WHERE c.slug = ? AND c.visible = 1 AND c.archived_at IS NULL").bind(slug).first<CRow>();
  if (!c) return null;
  const off = (Math.max(1, page) - 1) * PAGE_SIZE;
  const [rows, total] = await Promise.all([
    core.prepare(`SELECT ${SUMMARY} FROM help_articles a JOIN help_categories c ON c.id = a.category_id WHERE ${LIVE} AND c.id = ? ORDER BY a.position, a.title LIMIT ${PAGE_SIZE} OFFSET ?`).bind(now, c.id, off).all<SRow>(),
    core.prepare(`SELECT COUNT(*) AS n FROM help_articles a JOIN help_categories c ON c.id = a.category_id WHERE ${LIVE} AND c.id = ?`).bind(now, c.id).first<{ n: number }>(),
  ]);
  return { category: category({ ...c, articles: total?.n ?? 0 }), articles: rows.results.map(summary), total: total?.n ?? 0 };
}

export async function publicArticle(core: Db, slug: string, now = nowIso()) {
  const r = await core.prepare(`SELECT a.*, c.slug AS cslug, c.title AS ctitle, c.icon AS cicon FROM help_articles a JOIN help_categories c ON c.id = a.category_id WHERE a.slug = ? AND ${LIVE}`).bind(slug, now).first<ARow & { cslug: string; ctitle: string; cicon: Icon }>();
  if (!r) return null;
  const a = article(r);
  const rel = a.related.length
    ? (await core.prepare(`SELECT ${SUMMARY} FROM help_articles a JOIN help_categories c ON c.id = a.category_id WHERE ${LIVE} AND a.slug IN (${a.related.map(() => "?").join(",")})`).bind(now, ...a.related).all<SRow>()).results.map(summary)
    : [];
  const more = rel.length < 3 ? (await core.prepare(`SELECT ${SUMMARY} FROM help_articles a JOIN help_categories c ON c.id = a.category_id WHERE ${LIVE} AND a.category_id = ? AND a.id <> ? ORDER BY a.position LIMIT 4`).bind(now, a.categoryId, a.id).all<SRow>()).results.map(summary) : [];
  const related = [...a.related.map((s) => rel.find((x) => x.slug === s)).filter((x): x is Summary => !!x), ...more.filter((m) => !rel.some((x) => x.id === m.id))].slice(0, 4);
  return { article: a, category: { slug: r.cslug, title: r.ctitle, icon: r.cicon }, related };
}

/** Live articles by one author (the slug from authors.ts), newest first, with the author's display name. */
export async function publicByAuthor(core: Db, slug: string, now = nowIso()) {
  const { results } = await core.prepare(`SELECT ${SUMMARY} FROM help_articles a JOIN help_categories c ON c.id = a.category_id WHERE ${LIVE} ORDER BY c.position, a.position LIMIT 1000`).bind(now).all<SRow>();
  const mine = results.filter((r) => authorSlug(r.author) === slug).map(summary);
  return mine.length ? { name: mine[0].author, articles: mine } : null;
}

/** Every public URL, for the sitemap. */
export async function publicPaths(core: Db, now = nowIso()) {
  const [cats, arts] = await Promise.all([
    core.prepare(`SELECT c.slug FROM help_categories c WHERE c.visible = 1 AND c.archived_at IS NULL AND EXISTS (SELECT 1 FROM help_articles a WHERE a.category_id = c.id AND ${LIVE})`).bind(now).all<{ slug: string }>(),
    core.prepare(`SELECT a.slug, a.updated_at, a.canonical FROM help_articles a JOIN help_categories c ON c.id = a.category_id WHERE ${LIVE}`).bind(now).all<{ slug: string; updated_at: string; canonical: string | null }>(),
  ]);
  const authors = await core.prepare(`SELECT DISTINCT a.author FROM help_articles a JOIN help_categories c ON c.id = a.category_id WHERE ${LIVE}`).bind(now).all<{ author: string }>();
  return { categories: cats.results.map((c) => c.slug), articles: arts.results.filter((a) => !a.canonical).map((a) => ({ slug: a.slug, updatedAt: a.updated_at })), authors: [...new Set(authors.results.map((a) => authorSlug(a.author)))] };
}

// ------------------------------------------------------------------ search

const STOP = new Set(["a", "an", "and", "the", "to", "of", "in", "on", "for", "is", "it", "how", "do", "i", "my", "what", "can", "with", "or", "are", "does"]);
export const terms = (q: string) => [...new Set(normalise(q).split(" ").filter((t) => t.length > 1 && !STOP.has(t)))].slice(0, 8);

export type Hit = Summary & { score: number; snippet: string };
/**
 * Server-side search over published articles: every term must appear somewhere (title, description, tags,
 * category or body); results rank title > tags > description > category > body. The snippet is cut from
 * the body around the first match; the page highlights terms itself.
 */
export async function search(core: Db, q: string, now = nowIso(), limit = 30): Promise<{ terms: string[]; hits: Hit[] }> {
  const ts = terms(q);
  if (!ts.length) return { terms: [], hits: [] };
  const like = ts.map(() => "a.search_text LIKE ?").join(" AND ");
  const { results } = await core
    .prepare(`SELECT ${SUMMARY}, a.tags, a.search_text FROM help_articles a JOIN help_categories c ON c.id = a.category_id WHERE ${LIVE} AND ${like} LIMIT 200`)
    .bind(now, ...ts.map((t) => `%${t}%`))
    .all<SRow & { tags: string; search_text: string }>();
  const hits = results.map((r) => {
    const title = normalise(r.title), desc = normalise(r.description), tags = normalise((JSON.parse(r.tags) as string[]).join(" ")), cat = normalise(r.ctitle);
    let score = 0;
    for (const t of ts) {
      if (title.includes(t)) score += title.split(" ").includes(t) ? 12 : 8;
      if (tags.includes(t)) score += 6;
      if (desc.includes(t)) score += 4;
      if (cat.includes(t)) score += 3;
      score += Math.min(5, r.search_text.split(t).length - 1);
    }
    if (title.includes(ts.join(" "))) score += 10;
    const body = r.search_text;
    const at = Math.max(0, Math.min(...ts.map((t) => { const i = body.indexOf(t); return i < 0 ? Infinity : i; })));
    const start = Number.isFinite(at) ? Math.max(0, at - 70) : 0;
    const snippet = (start > 0 ? "…" : "") + body.slice(start, start + 190).replace(/\s+\S*$/, "") + "…";
    return { ...summary(r), score, snippet };
  });
  return { terms: ts, hits: hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit) };
}

/** Title suggestions while typing (published only). */
export async function suggest(core: Db, q: string, now = nowIso()) {
  const ts = terms(q);
  if (!ts.length) return [];
  const { hits } = await search(core, q, now, 6);
  return hits.map((h) => ({ slug: h.slug, title: h.title, category: h.category.title }));
}

// ------------------------------------------------------------------ feedback and views

export const uaeDay = (d = new Date()) => new Date(d.getTime() + 4 * 3600_000).toISOString().slice(0, 10);
export async function voterHash(parts: string[]): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`uaegtm-help-vote|${parts.join("|")}`)));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 40);
}
/** One vote per visitor per article per UAE day; a repeat that day is ignored (not an error). */
export async function vote(core: Db, slug: string, helpful: boolean, voter: string, now = new Date()) {
  const a = await core.prepare(`SELECT a.id FROM help_articles a JOIN help_categories c ON c.id = a.category_id WHERE a.slug = ? AND ${LIVE}`).bind(slug, now.toISOString()).first<{ id: string }>();
  if (!a) return { ok: false as const, status: 404 };
  const day = uaeDay(now);
  const r = await core.prepare("INSERT OR IGNORE INTO help_feedback (id, article_id, helpful, voter, day, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(newId(), a.id, helpful ? 1 : 0, voter, day, now.toISOString()).run();
  if (r.meta.changes ?? 0) await core.prepare(`UPDATE help_articles SET ${helpful ? "helpful = helpful + 1" : "unhelpful = unhelpful + 1"} WHERE id = ?`).bind(a.id).run();
  return { ok: true as const, counted: (r.meta.changes ?? 0) > 0 };
}
export async function countView(core: Db, slug: string, now = nowIso()) {
  await core.prepare(`UPDATE help_articles SET views = views + 1 WHERE slug = ? AND id IN (SELECT a.id FROM help_articles a JOIN help_categories c ON c.id = a.category_id WHERE a.slug = ? AND ${LIVE})`).bind(slug, slug, now).run();
}

// ------------------------------------------------------------------ admin reads

export async function adminCategories(core: Db): Promise<Category[]> {
  const { results } = await core.prepare("SELECT c.*, (SELECT COUNT(*) FROM help_articles a WHERE a.category_id = c.id) AS articles FROM help_categories c ORDER BY c.archived_at IS NOT NULL, c.position, c.title").all<CRow>();
  return results.map(category);
}
export type AdminFilter = { q?: string; status?: Status | "live"; category?: string; page?: number; sort?: "position" | "updated" | "views" | "title" };
export async function adminArticles(core: Db, f: AdminFilter, now = nowIso()) {
  const where: string[] = [];
  const binds: unknown[] = [];
  if (f.q) { where.push("(a.title LIKE ? OR a.slug LIKE ? OR a.search_text LIKE ?)"); const like = `%${f.q.toLowerCase()}%`; binds.push(`%${f.q}%`, like, like); }
  if (f.status === "live") { where.push("(a.status = 'published' OR (a.status = 'scheduled' AND a.scheduled_at <= ?))"); binds.push(now); }
  else if (f.status) { where.push("a.status = ?"); binds.push(f.status); }
  if (f.category) { where.push("a.category_id = ?"); binds.push(f.category); }
  const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const order = { position: "c.position, a.position, a.title", updated: "a.updated_at DESC", views: "a.views DESC", title: "a.title" }[f.sort ?? "position"];
  const page = Math.max(1, f.page ?? 1);
  const [rows, total] = await Promise.all([
    core.prepare(`SELECT a.*, c.title AS ctitle FROM help_articles a JOIN help_categories c ON c.id = a.category_id ${w} ORDER BY ${order} LIMIT 50 OFFSET ?`).bind(...binds, (page - 1) * 50).all<ARow & { ctitle: string }>(),
    core.prepare(`SELECT COUNT(*) AS n FROM help_articles a ${w}`).bind(...binds).first<{ n: number }>(),
  ]);
  return { rows: rows.results.map((r) => ({ ...article(r), categoryTitle: r.ctitle })), total: total?.n ?? 0, page };
}
export async function adminArticle(core: Db, id: string) {
  const r = await core.prepare("SELECT * FROM help_articles WHERE id = ?").bind(id).first<ARow>();
  return r ? article(r) : null;
}
export async function adminStats(core: Db, now = nowIso()) {
  const r = await core
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(status = 'published' OR (status = 'scheduled' AND scheduled_at <= ?1)) AS published,
              SUM(status = 'draft') AS drafts, SUM(status = 'scheduled' AND scheduled_at > ?1) AS scheduled,
              SUM(status = 'unpublished') AS unpublished, SUM(status = 'archived') AS archived,
              COALESCE(SUM(views), 0) AS views, COALESCE(SUM(helpful), 0) AS helpful, COALESCE(SUM(unhelpful), 0) AS unhelpful,
              (SELECT COUNT(*) FROM help_categories) AS categories
         FROM help_articles`,
    )
    .bind(now)
    .first<Record<string, number | null>>();
  const n = (k: string) => Number(r?.[k] ?? 0);
  return { total: n("total"), published: n("published"), drafts: n("drafts"), scheduled: n("scheduled"), unpublished: n("unpublished"), archived: n("archived"), categories: n("categories"), views: n("views"), helpful: n("helpful"), unhelpful: n("unhelpful") };
}
/** Votes per UAE day for the last 30 days, and per article. */
export async function feedbackReport(core: Db) {
  const [days, articles] = await Promise.all([
    core.prepare("SELECT day, SUM(helpful) AS yes, SUM(1 - helpful) AS no FROM help_feedback WHERE day >= ? GROUP BY day ORDER BY day").bind(uaeDay(new Date(Date.now() - 29 * 86_400_000))).all<{ day: string; yes: number; no: number }>(),
    core.prepare("SELECT id, slug, title, helpful, unhelpful, views FROM help_articles WHERE helpful + unhelpful > 0 ORDER BY (helpful + unhelpful) DESC, title LIMIT 100").all<{ id: string; slug: string; title: string; helpful: number; unhelpful: number; views: number }>(),
  ]);
  return { days: days.results, articles: articles.results };
}
export type Revision = { id: string; title: string; description: string; body: string; meta: Record<string, unknown>; changedBy: string; note: string | null; createdAt: string };
export async function revisions(core: Db, articleId: string): Promise<Revision[]> {
  const { results } = await core.prepare("SELECT * FROM help_revisions WHERE article_id = ? ORDER BY created_at DESC, id DESC LIMIT 100").bind(articleId).all<{ id: string; title: string; description: string; body: string; meta: string; changed_by: string; note: string | null; created_at: string }>();
  return results.map((r) => ({ id: r.id, title: r.title, description: r.description, body: r.body, meta: JSON.parse(r.meta) as Record<string, unknown>, changedBy: r.changed_by, note: r.note, createdAt: r.created_at }));
}

// ------------------------------------------------------------------ admin writes

type Fail = { ok: false; status: number; error: string };
const fail = (status: number, error: string): Fail => ({ ok: false, status, error });
const audit = (core: Db, admin: string, action: AuditAction, id: string, detail?: Record<string, unknown>, at?: string) => auditStatement(core, { actor: admin, action, targetType: "help_article", targetId: id, detail }, at);

export type ArticleInput = {
  title: string; slug: string; categoryId: string; description: string; body: string; author: string; featuredImage: string | null;
  featured: boolean; gettingStarted: boolean; tags: string[]; related: string[]; seoTitle: string | null; metaDescription: string | null; canonical: string | null;
};
export function cleanArticle(b: Record<string, unknown>): ArticleInput | string {
  const list = (v: unknown, max: number, re: RegExp) => (Array.isArray(v) ? v : typeof v === "string" ? v.split(",") : []).map((x) => clip(x, 60).toLowerCase()).filter((x) => re.test(x)).slice(0, max);
  const opt = (v: unknown, max: number) => clip(v, max) || null;
  const title = clip(b.title, 140);
  const input: ArticleInput = {
    title, slug: clip(b.slug, 120) || slugify(title), categoryId: clip(b.categoryId, 64), description: clip(b.description, 400),
    body: typeof b.body === "string" ? b.body.replace(/\r\n?/g, "\n").slice(0, 60000) : "", author: clip(b.author, 80) || "UAEGTM team",
    featuredImage: opt(b.featuredImage, 64), featured: b.featured === true, gettingStarted: b.gettingStarted === true,
    tags: [...new Set(list(b.tags, 12, /^[\p{L}\p{N}][\p{L}\p{N} &'-]{0,39}$/u))], related: [...new Set(list(b.related, 8, /^[a-z0-9-]{2,120}$/))],
    seoTitle: opt(b.seoTitle, 70), metaDescription: opt(b.metaDescription, 170), canonical: opt(b.canonical, 300),
  };
  if (!input.title) return "Give the article a title.";
  if (!/^[a-z0-9][a-z0-9-]{1,119}$/.test(input.slug)) return "The slug may use lowercase letters, numbers and hyphens only.";
  if (!input.categoryId) return "Choose a category.";
  if (!input.description) return "Write a short description.";
  if (!input.body.trim()) return "The article has no content.";
  if (input.canonical && !/^https:\/\/\S+$/.test(input.canonical)) return "A canonical URL must start with https://.";
  if (input.featuredImage && !/^[A-Za-z0-9-]{8,64}$/.test(input.featuredImage)) return "Choose the featured image from the uploaded images.";
  return input;
}

/** Search text and word count, from the body as readers see it (values filled in). */
export function derive(input: Pick<ArticleInput, "title" | "description" | "body" | "tags">, categoryTitle: string, values: Values) {
  const text = textOf(parse(fill(input.body, values)));
  return { searchText: normalise([input.title, input.description, input.tags.join(" "), categoryTitle, text].join(" ")), words: wordCount(text) };
}

const revision = (core: Db, articleId: string, a: ArticleInput, admin: string, note: string | null, at: string): DbStatement =>
  core
    .prepare("INSERT INTO help_revisions (id, article_id, title, description, body, meta, changed_by, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(newId(), articleId, a.title, a.description, a.body, JSON.stringify({ slug: a.slug, categoryId: a.categoryId, tags: a.tags, related: a.related, seoTitle: a.seoTitle, metaDescription: a.metaDescription, canonical: a.canonical, featured: a.featured, gettingStarted: a.gettingStarted, featuredImage: a.featuredImage, author: a.author }), admin, note, at);

/** Create (no id) or update an article's content. Status changes are separate (setStatus). */
export async function saveArticle(core: Db, admin: string, id: string | null, raw: Record<string, unknown>, values: Values, note: string | null = null): Promise<{ ok: true; id: string } | Fail> {
  const a = cleanArticle(raw);
  if (typeof a === "string") return fail(400, a);
  const cat = await core.prepare("SELECT title FROM help_categories WHERE id = ?").bind(a.categoryId).first<{ title: string }>();
  if (!cat) return fail(400, "That category doesn't exist.");
  const clash = await core.prepare("SELECT id FROM help_articles WHERE slug = ? AND id <> ?").bind(a.slug, id ?? "").first<{ id: string }>();
  if (clash) return fail(409, "Another article already uses that slug.");
  if (a.featuredImage && !(await core.prepare("SELECT 1 FROM help_media WHERE id = ?").bind(a.featuredImage).first())) return fail(400, "That featured image doesn't exist.");
  const d = derive(a, cat.title, values);
  const at = nowIso();
  if (!id) {
    const nid = newId();
    const pos = await core.prepare("SELECT COALESCE(MAX(position), 0) + 1 AS p FROM help_articles WHERE category_id = ?").bind(a.categoryId).first<{ p: number }>();
    await core.batch([
      core
        .prepare("INSERT INTO help_articles (id, slug, category_id, title, description, body, featured_image, author, status, featured, getting_started, position, tags, related, seo_title, meta_description, canonical, search_text, words, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .bind(nid, a.slug, a.categoryId, a.title, a.description, a.body, a.featuredImage, a.author, a.featured ? 1 : 0, a.gettingStarted ? 1 : 0, pos?.p ?? 1, JSON.stringify(a.tags), JSON.stringify(a.related), a.seoTitle, a.metaDescription, a.canonical, d.searchText, d.words, at, at),
      revision(core, nid, a, admin, note ?? "Created", at),
      audit(core, admin, "help.article_created", nid, { slug: a.slug }, at),
    ]);
    return { ok: true, id: nid };
  }
  const cur = await adminArticle(core, id);
  if (!cur) return fail(404, "That article doesn't exist.");
  await core.batch([
    core
      .prepare("UPDATE help_articles SET slug = ?, category_id = ?, title = ?, description = ?, body = ?, featured_image = ?, author = ?, featured = ?, getting_started = ?, tags = ?, related = ?, seo_title = ?, meta_description = ?, canonical = ?, search_text = ?, words = ?, updated_at = ? WHERE id = ?")
      .bind(a.slug, a.categoryId, a.title, a.description, a.body, a.featuredImage, a.author, a.featured ? 1 : 0, a.gettingStarted ? 1 : 0, JSON.stringify(a.tags), JSON.stringify(a.related), a.seoTitle, a.metaDescription, a.canonical, d.searchText, d.words, at, id),
    revision(core, id, a, admin, note, at),
    audit(core, admin, "help.article_updated", id, { slug: a.slug }, at),
  ]);
  return { ok: true, id };
}

export async function setStatus(core: Db, admin: string, id: string, status: Status, scheduledAt?: string | null): Promise<{ ok: true } | Fail> {
  const cur = await adminArticle(core, id);
  if (!cur) return fail(404, "That article doesn't exist.");
  const at = nowIso();
  let when: string | null = null;
  if (status === "scheduled") {
    const t = scheduledAt ? Date.parse(scheduledAt) : NaN;
    if (!Number.isFinite(t) || t <= Date.now()) return fail(400, "Choose a publication time in the future.");
    when = new Date(t).toISOString();
  }
  const action: AuditAction = status === "published" ? "help.article_published" : status === "scheduled" ? "help.article_scheduled" : status === "archived" ? "help.article_archived" : "help.article_unpublished";
  await core.batch([
    core.prepare("UPDATE help_articles SET status = ?, scheduled_at = ?, published_at = CASE WHEN ? = 'published' THEN COALESCE(published_at, ?) ELSE published_at END, updated_at = ? WHERE id = ?").bind(status, when, status, at, at, id),
    audit(core, admin, action, id, { slug: cur.slug, from: cur.status, to: status, scheduledAt: when }, at),
  ]);
  return { ok: true };
}

/** Scheduled articles whose time has come become published (15-minute cron). Read paths already show them. */
export async function publishDue(core: Db, now = nowIso()): Promise<number> {
  const { results } = await core.prepare("SELECT id, slug FROM help_articles WHERE status = 'scheduled' AND scheduled_at <= ?").bind(now).all<{ id: string; slug: string }>();
  if (!results.length) return 0;
  await core.batch(results.flatMap((r) => [
    core.prepare("UPDATE help_articles SET status = 'published', published_at = COALESCE(published_at, scheduled_at), updated_at = ? WHERE id = ? AND status = 'scheduled'").bind(now, r.id),
    audit(core, "system", "help.article_published", r.id, { slug: r.slug, scheduled: true }, now),
  ]));
  return results.length;
}

export async function deleteArticle(core: Db, admin: string, id: string, confirmSlug: string): Promise<{ ok: true } | Fail> {
  const cur = await adminArticle(core, id);
  if (!cur) return fail(404, "That article doesn't exist.");
  if (confirmSlug !== cur.slug) return fail(400, "Type the article's slug to confirm.");
  const at = nowIso();
  await core.batch([
    core.prepare("DELETE FROM help_feedback WHERE article_id = ?").bind(id),
    core.prepare("DELETE FROM help_revisions WHERE article_id = ?").bind(id),
    core.prepare("DELETE FROM help_articles WHERE id = ?").bind(id),
    audit(core, admin, "help.article_deleted", id, { slug: cur.slug, title: cur.title }, at),
  ]);
  return { ok: true };
}

export async function duplicateArticle(core: Db, admin: string, id: string, values: Values): Promise<{ ok: true; id: string } | Fail> {
  const cur = await adminArticle(core, id);
  if (!cur) return fail(404, "That article doesn't exist.");
  let slug = `${cur.slug}-copy`.slice(0, 120);
  for (let n = 2; await core.prepare("SELECT 1 FROM help_articles WHERE slug = ?").bind(slug).first(); n++) slug = `${cur.slug}-copy-${n}`.slice(0, 120);
  return saveArticle(core, admin, null, { ...cur, slug, title: `${cur.title} (copy)`.slice(0, 140), featured: false }, values, `Duplicated from ${cur.slug}`);
}

export async function restoreRevision(core: Db, admin: string, id: string, revisionId: string, values: Values) {
  const rev = await core.prepare("SELECT * FROM help_revisions WHERE id = ? AND article_id = ?").bind(revisionId, id).first<{ title: string; description: string; body: string; meta: string; created_at: string }>();
  if (!rev) return fail(404, "That revision doesn't exist.");
  const meta = JSON.parse(rev.meta) as Record<string, unknown>;
  const r = await saveArticle(core, admin, id, { ...meta, title: rev.title, description: rev.description, body: rev.body }, values, `Restored the version from ${rev.created_at}`);
  if (r.ok) await audit(core, admin, "help.revision_restored", id, { revision: revisionId }).run();
  return r;
}

/** New order for articles inside a category, or for categories. Ids not given keep their place. */
export async function reorder(core: Db, admin: string, kind: "articles" | "categories", ids: string[]): Promise<{ ok: true } | Fail> {
  const clean = ids.filter((x) => /^[A-Za-z0-9-]{1,64}$/.test(x)).slice(0, 500);
  if (!clean.length) return fail(400, "Nothing to reorder.");
  const table = kind === "articles" ? "help_articles" : "help_categories";
  const at = nowIso();
  await core.batch([
    ...clean.map((x, i) => core.prepare(`UPDATE ${table} SET position = ?, updated_at = ? WHERE id = ?`).bind(i + 1, at, x)),
    auditStatement(core, { actor: admin, action: kind === "articles" ? "help.articles_reordered" : "help.category_changed", targetType: "help", detail: { count: clean.length } }, at),
  ]);
  return { ok: true };
}

export async function setFeatured(core: Db, admin: string, id: string, featured: boolean): Promise<{ ok: true } | Fail> {
  const at = nowIso();
  const r = await core.batch([
    core.prepare("UPDATE help_articles SET featured = ? WHERE id = ?").bind(featured ? 1 : 0, id),
    audit(core, admin, "help.article_updated", id, { featured }, at),
  ]);
  return r[0].meta.changes ? { ok: true } : fail(404, "That article doesn't exist.");
}

/** Rebuilds every article's search text and word count (after prices or a category title change). */
export async function reindex(core: Db, values: Values): Promise<number> {
  const { results } = await core.prepare("SELECT a.id, a.title, a.description, a.body, a.tags, c.title AS ctitle FROM help_articles a JOIN help_categories c ON c.id = a.category_id").all<{ id: string; title: string; description: string; body: string; tags: string; ctitle: string }>();
  const stmts = results.map((r) => {
    const d = derive({ title: r.title, description: r.description, body: r.body, tags: JSON.parse(r.tags) as string[] }, r.ctitle, values);
    return core.prepare("UPDATE help_articles SET search_text = ?, words = ? WHERE id = ?").bind(d.searchText, d.words, r.id);
  });
  for (let i = 0; i < stmts.length; i += 50) await core.batch(stmts.slice(i, i + 50));
  return stmts.length;
}

// ------------------------------------------------------------------ categories

export function cleanCategory(b: Record<string, unknown>) {
  const title = clip(b.title, 80);
  const c = { title, slug: clip(b.slug, 80) || slugify(title), description: clip(b.description, 300), icon: (ICONS as readonly string[]).includes(String(b.icon)) ? (b.icon as Icon) : "book", visible: b.visible !== false };
  if (!c.title) return "Give the category a title.";
  if (!/^[a-z0-9][a-z0-9-]{1,79}$/.test(c.slug)) return "The slug may use lowercase letters, numbers and hyphens only.";
  return c;
}
export async function saveCategory(core: Db, admin: string, id: string | null, raw: Record<string, unknown>): Promise<{ ok: true; id: string } | Fail> {
  const c = cleanCategory(raw);
  if (typeof c === "string") return fail(400, c);
  const clash = await core.prepare("SELECT id FROM help_categories WHERE slug = ? AND id <> ?").bind(c.slug, id ?? "").first();
  if (clash) return fail(409, "Another category already uses that slug.");
  const at = nowIso();
  const cid = id ?? newId();
  const stmt = id
    ? core.prepare("UPDATE help_categories SET slug = ?, title = ?, description = ?, icon = ?, visible = ?, updated_at = ? WHERE id = ?").bind(c.slug, c.title, c.description, c.icon, c.visible ? 1 : 0, at, id)
    : core.prepare("INSERT INTO help_categories (id, slug, title, description, icon, position, visible, created_at, updated_at) VALUES (?, ?, ?, ?, ?, (SELECT COALESCE(MAX(position), 0) + 1 FROM help_categories), ?, ?, ?)").bind(cid, c.slug, c.title, c.description, c.icon, c.visible ? 1 : 0, at, at);
  const r = await core.batch([stmt, auditStatement(core, { actor: admin, action: "help.category_changed", targetType: "help_category", targetId: cid, detail: { slug: c.slug, created: !id } }, at)]);
  if (id && !r[0].meta.changes) return fail(404, "That category doesn't exist.");
  return { ok: true, id: cid };
}
/** Archive hides a category and its articles from the public; restore brings them back. */
export async function archiveCategory(core: Db, admin: string, id: string, archived: boolean): Promise<{ ok: true } | Fail> {
  const at = nowIso();
  const r = await core.batch([
    core.prepare("UPDATE help_categories SET archived_at = ?, updated_at = ? WHERE id = ?").bind(archived ? at : null, at, id),
    auditStatement(core, { actor: admin, action: "help.category_changed", targetType: "help_category", targetId: id, detail: { archived } }, at),
  ]);
  return r[0].meta.changes ? { ok: true } : fail(404, "That category doesn't exist.");
}
/** Only an empty category can be deleted: move or delete its articles first, or archive it instead. */
export async function deleteCategory(core: Db, admin: string, id: string): Promise<{ ok: true } | Fail> {
  const n = await core.prepare("SELECT COUNT(*) AS n FROM help_articles WHERE category_id = ?").bind(id).first<{ n: number }>();
  if ((n?.n ?? 0) > 0) return fail(409, `This category still has ${n!.n} ${n!.n === 1 ? "article" : "articles"}. Move them to another category, or archive the category instead.`);
  const at = nowIso();
  const r = await core.batch([core.prepare("DELETE FROM help_categories WHERE id = ?").bind(id), auditStatement(core, { actor: admin, action: "help.category_changed", targetType: "help_category", targetId: id, detail: { deleted: true } }, at)]);
  return r[0].meta.changes ? { ok: true } : fail(404, "That category doesn't exist.");
}
/** Moves every article of one category to another (the reassignment step before deleting). */
export async function moveArticles(core: Db, admin: string, from: string, to: string): Promise<{ ok: true; moved: number } | Fail> {
  if (from === to) return fail(400, "Choose a different category.");
  const dest = await core.prepare("SELECT 1 FROM help_categories WHERE id = ?").bind(to).first();
  if (!dest) return fail(404, "That category doesn't exist.");
  const at = nowIso();
  const r = await core.batch([
    core.prepare("UPDATE help_articles SET category_id = ?, updated_at = ? WHERE category_id = ?").bind(to, at, from),
    auditStatement(core, { actor: admin, action: "help.category_changed", targetType: "help_category", targetId: from, detail: { movedTo: to } }, at),
  ]);
  return { ok: true, moved: r[0].meta.changes ?? 0 };
}

// ------------------------------------------------------------------ media

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
export async function addMedia(core: Db, put: (key: string, bytes: Uint8Array, mime: string) => Promise<void>, admin: string, bytes: Uint8Array, alt: string): Promise<{ ok: true; id: string } | Fail> {
  if (!bytes.length || bytes.length > MAX_MEDIA_BYTES) return fail(413, "Images can be up to 5 MB.");
  const mime = sniffHelpImage(bytes);
  if (!mime) return fail(415, "Upload a PNG, JPEG, WebP or GIF image.");
  const id = newId();
  const key = `help/${id}`;
  await put(key, bytes, mime);
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO help_media (id, r2_key, content_type, bytes, alt, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, key, mime, bytes.length, clip(alt, 200), admin, at),
    auditStatement(core, { actor: admin, action: "help.media_uploaded", targetType: "help_media", targetId: id, detail: { bytes: bytes.length, mime } }, at),
  ]);
  return { ok: true, id };
}
/** PNG, JPEG, WebP or GIF by magic bytes. SVG is refused (it can carry script). */
export function sniffHelpImage(b: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | "image/gif" | null {
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.length >= 12 && String.fromCharCode(b[0], b[1], b[2], b[3]) === "RIFF" && String.fromCharCode(b[8], b[9], b[10], b[11]) === "WEBP") return "image/webp";
  if (b.length >= 6 && String.fromCharCode(...b.slice(0, 6)) === "GIF89a") return "image/gif";
  return null;
}
export async function listMedia(core: Db) {
  const { results } = await core.prepare("SELECT id, content_type, bytes, alt, created_at FROM help_media ORDER BY created_at DESC LIMIT 200").all<{ id: string; content_type: string; bytes: number; alt: string; created_at: string }>();
  return results;
}
export async function mediaKey(core: Db, id: string) {
  return core.prepare("SELECT r2_key, content_type FROM help_media WHERE id = ?").bind(id).first<{ r2_key: string; content_type: string }>();
}
