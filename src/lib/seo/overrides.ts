// Page metadata overrides (C-142). One authoritative value per field:
//   - Blog articles: the article's own SEO fields (blog_articles.content.seo), edited here or in the Blog editor;
//   - every other public page: a row in seo_overrides, applied over the page's own metadata by the Worker.
// A field left empty keeps the page's own value. Robots can only be made stricter (noindex/nofollow): an
// override never makes a page indexable that the page itself keeps out of search engines.
import { auditStatement } from "@/lib/audit/log";
import * as blog from "@/lib/blog/service";
import { httpsUrl } from "@/lib/blog/content";
import { nowIso, type Db } from "@/lib/db/types";
import { isBlogArticlePath, isSitePath } from "./pages";

export type Override = {
  title: string; description: string; canonical: string; noindex: boolean; nofollow: boolean;
  ogTitle: string; ogDescription: string; ogImage: string; twitterTitle: string; twitterDescription: string; twitterImage: string;
  focus: string; secondary: string[];
};
export const EMPTY: Override = { title: "", description: "", canonical: "", noindex: false, nofollow: false, ogTitle: "", ogDescription: "", ogImage: "", twitterTitle: "", twitterDescription: "", twitterImage: "", focus: "", secondary: [] };

const s = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
/** Images an override may point at: our own Blog media or public brand files, or https on uaegtm.com. */
const imageOk = (v: string) => !v || /^\/(blog\/media\/[A-Za-z0-9-]{8,64}(\?v=\d+)?|brand\/[\w.-]+\.(png|jpe?g|webp))$/.test(v) || /^https:\/\/(www\.)?uaegtm\.com\/\S+$/.test(v);

export function cleanOverride(raw: unknown): Override | string {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const o: Override = {
    title: s(b.title, 70), description: s(b.description, 200), canonical: s(b.canonical, 300), noindex: b.noindex === true, nofollow: b.nofollow === true,
    ogTitle: s(b.ogTitle, 100), ogDescription: s(b.ogDescription, 200), ogImage: s(b.ogImage, 300), twitterTitle: s(b.twitterTitle, 100), twitterDescription: s(b.twitterDescription, 200), twitterImage: s(b.twitterImage, 300),
    focus: s(b.focus, 80), secondary: (Array.isArray(b.secondary) ? b.secondary : typeof b.secondary === "string" ? b.secondary.split("\n") : []).map((x) => s(x, 80)).filter(Boolean).slice(0, 10),
  };
  if (o.canonical && !(/^\/[^\s]*$/.test(o.canonical) || httpsUrl(o.canonical))) return "A canonical URL is a path on this site (/…) or a full https:// address.";
  for (const [k, v] of [["Open Graph image", o.ogImage], ["X image", o.twitterImage]] as const) if (!imageOk(v)) return `The ${k} must be a Blog media image, a /brand/ file or an https://uaegtm.com address.`;
  return o;
}
export const isEmpty = (o: Override) => JSON.stringify({ ...o, secondary: o.secondary.join() }) === JSON.stringify({ ...EMPTY, secondary: "" });

export type Stored = { path: string; fields: Override; notes: string; updatedBy: string; updatedAt: string };
export async function listOverrides(core: Db): Promise<Stored[]> {
  const { results } = await core.prepare("SELECT * FROM seo_overrides ORDER BY path").all<{ path: string; fields: string; notes: string; updated_by: string; updated_at: string }>();
  return results.map((r) => ({ path: r.path, fields: { ...EMPTY, ...(JSON.parse(r.fields) as Partial<Override>) }, notes: r.notes, updatedBy: r.updated_by, updatedAt: r.updated_at }));
}

/** The editable SEO values of a page, from its one authoritative source. */
export async function readFor(core: Db, path: string): Promise<{ source: "article"; articleId: string; version: number; fields: Override; notes: string } | { source: "override"; fields: Override; notes: string; updatedAt: string | null } | null> {
  if (!isSitePath(path)) return null;
  if (isBlogArticlePath(path)) {
    const a = (await blog.adminArticles(core, { q: path.slice(6) })).rows.find((r) => r.slug === path.slice(6));
    if (!a) return null;
    const c = blog.working(a).seo;
    return { source: "article", articleId: a.id, version: a.version, notes: "", fields: { ...EMPTY, title: c.title, description: c.description, canonical: c.canonical, noindex: !c.index, ogTitle: c.ogTitle, ogDescription: c.ogDescription, focus: c.focus, secondary: c.secondary } };
  }
  const r = await core.prepare("SELECT fields, notes, updated_at FROM seo_overrides WHERE path = ?").bind(path).first<{ fields: string; notes: string; updated_at: string }>();
  return { source: "override", fields: r ? { ...EMPTY, ...(JSON.parse(r.fields) as Partial<Override>) } : EMPTY, notes: r?.notes ?? "", updatedAt: r?.updated_at ?? null };
}

type Fail = { ok: false; status: number; error: string };
/** Saves a page's SEO values (an explicit save; nothing changes before it). Empty overrides are removed. */
export async function saveFor(core: Db, admin: string, path: string, raw: unknown, notes: string, version?: number): Promise<{ ok: true } | Fail> {
  if (!isSitePath(path)) return { ok: false, status: 400, error: "Only public website pages have SEO settings." };
  const o = cleanOverride(raw);
  if (typeof o === "string") return { ok: false, status: 400, error: o };
  if (isBlogArticlePath(path)) {
    const r = await readFor(core, path);
    if (!r || r.source !== "article") return { ok: false, status: 404, error: "That article isn't published." };
    return blog.updateSeo(core, admin, r.articleId, version ?? -1, { title: o.title, description: o.description, canonical: o.canonical, index: !o.noindex, ogTitle: o.ogTitle, ogDescription: o.ogDescription, focus: o.focus, secondary: o.secondary });
  }
  const at = nowIso();
  const keep = !isEmpty(o) || notes.trim();
  await core.batch([
    keep
      ? core.prepare("INSERT INTO seo_overrides (path, fields, notes, updated_by, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (path) DO UPDATE SET fields = excluded.fields, notes = excluded.notes, updated_by = excluded.updated_by, updated_at = excluded.updated_at").bind(path, JSON.stringify(o), notes.slice(0, 2000), admin, at)
      : core.prepare("DELETE FROM seo_overrides WHERE path = ?").bind(path),
    auditStatement(core, { actor: admin, action: "seo.metadata_changed", targetType: "seo_page", targetId: path, detail: { fields: Object.entries(o).filter(([k, v]) => (Array.isArray(v) ? v.length : v) && k).map(([k]) => k) } }, at),
  ]);
  return { ok: true };
}
