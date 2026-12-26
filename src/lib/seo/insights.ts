// Read-side views of the latest finished audit (C-142): page facts, internal links, structured data, Blog
// content checks, the overview counts and the admin notification. Everything comes from what the audit saw;
// before the first audit these return nothing rather than guesses.
import * as blog from "@/lib/blog/service";
import { blocksOf } from "@/lib/blog/content";
import { SITE_PATHS } from "@/lib/blog/public";
import { seoChecks } from "@/lib/blog/seo";
import type { Db } from "@/lib/db/types";
import type { AdminNotification, NotificationSource } from "@/lib/admin/notifications";
import type { Facts } from "./analyze";
import { CHECKS, SEV_ORDER, toPath, type Severity } from "./checks";
import { allPages, type SitePageRef } from "./pages";

export type Run = { id: string; status: string; trigger: string; startedBy: string; pagesTotal: number; pagesDone: number; createdAt: string; finishedAt: string | null; summary: Record<string, number | null> | null; error: string | null };
type RunRow = { id: string; status: string; trigger: string; started_by: string; pages_total: number; pages_done: number; created_at: string; finished_at: string | null; summary: string | null; error: string | null };
const run = (r: RunRow): Run => ({ id: r.id, status: r.status, trigger: r.trigger, startedBy: r.started_by, pagesTotal: r.pages_total, pagesDone: r.pages_done, createdAt: r.created_at, finishedAt: r.finished_at, summary: r.summary ? JSON.parse(r.summary) : null, error: r.error });

export async function runs(core: Db, limit = 10): Promise<Run[]> {
  const { results } = await core.prepare("SELECT id, status, trigger, started_by, pages_total, pages_done, created_at, finished_at, summary, error FROM seo_audit_runs ORDER BY created_at DESC LIMIT ?").bind(limit).all<RunRow>();
  return results.map(run);
}
export async function lastDone(core: Db): Promise<Run | null> {
  const r = await core.prepare("SELECT id, status, trigger, started_by, pages_total, pages_done, created_at, finished_at, summary, error FROM seo_audit_runs WHERE status = 'done' ORDER BY finished_at DESC LIMIT 1").first<RunRow>();
  return r ? run(r) : null;
}

export type PageFacts = Facts & { kind: string };
/** What the latest finished audit saw on each page, plus its sitemap. */
export async function latestFacts(core: Db) {
  const last = await lastDone(core);
  if (!last) return null;
  const { results } = await core.prepare("SELECT path, facts FROM seo_page_facts WHERE run_id = ?").bind(last.id).all<{ path: string; facts: string }>();
  const pages = new Map<string, PageFacts>();
  const extras = new Map<string, PageFacts>();
  let sitemap: string[] | null = null;
  for (const r of results) {
    const f = JSON.parse(r.facts) as PageFacts & { sitemap?: string[] | null };
    if (f.sitemap !== undefined) sitemap = f.sitemap;
    else (f.extra ? extras : pages).set(r.path, f);
  }
  return { run: last, pages, extras, sitemap };
}

export type Issue = { id: string; path: string; code: string; severity: Severity; detail: string; status: string; firstSeen: string; lastSeen: string; resolvedBy: string | null; resolvedAt: string | null };
export async function issues(core: Db, f: { status?: string; severity?: string; code?: string; path?: string } = {}): Promise<Issue[]> {
  const where: string[] = [], binds: unknown[] = [];
  if (f.status === "active") where.push("status IN ('open', 'resolved')");
  else if (f.status) { where.push("status = ?"); binds.push(f.status); }
  if (f.severity) { where.push("severity = ?"); binds.push(f.severity); }
  if (f.code) { where.push("code = ?"); binds.push(f.code); }
  if (f.path) { where.push("path = ?"); binds.push(f.path); }
  const { results } = await core.prepare(`SELECT * FROM seo_issues ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY CASE severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END, path LIMIT 2000`).bind(...binds).all<{ id: string; path: string; code: string; severity: Severity; detail: string; status: string; first_seen: string; last_seen: string; resolved_by: string | null; resolved_at: string | null }>();
  return results.map((r) => ({ id: r.id, path: r.path, code: r.code, severity: r.severity, detail: r.detail, status: r.status, firstSeen: r.first_seen, lastSeen: r.last_seen, resolvedBy: r.resolved_by, resolvedAt: r.resolved_at }));
}
/** Admin marks an issue resolved (the next audit verifies it) or ignored (kept out of the open list), or reopens it. */
export async function setIssueStatus(core: Db, admin: string, id: string, status: "resolved" | "ignored" | "open") {
  const { auditStatement } = await import("@/lib/audit/log");
  const at = new Date().toISOString();
  const r = await core.batch([
    core.prepare("UPDATE seo_issues SET status = ?, resolved_by = ?, resolved_at = ? WHERE id = ? AND status <> 'fixed'").bind(status, status === "open" ? null : admin, status === "open" ? null : at, id),
    auditStatement(core, { actor: admin, action: "seo.issue_changed", targetType: "seo_issue", targetId: id, detail: { status } }, at),
  ]);
  return r[0].meta.changes ? { ok: true as const } : { ok: false as const, status: 409, error: "That issue is already fixed (the last audit no longer found it)." };
}

/** Overview counts: each one from the latest audit's own findings and facts. */
export async function overview(core: Db) {
  const facts = await latestFacts(core);
  const open = await issues(core, { status: "active" });
  const count = (code: string) => new Set(open.filter((i) => i.code === code).map((i) => i.path)).size;
  const bySeverity = Object.fromEntries(SEV_ORDER.map((s) => [s, open.filter((i) => i.severity === s).length])) as Record<Severity, number>;
  const pages = facts ? [...facts.pages.values()] : [];
  return {
    facts,
    indexable: pages.filter((f) => f.status === 200 && !/noindex/.test(f.robots)).length,
    noindex: pages.filter((f) => f.status === 200 && /noindex/.test(f.robots)).length,
    audited: pages.length,
    bySeverity,
    counts: {
      title_missing: count("title_missing"), desc_missing: count("desc_missing"), title_duplicate: count("title_duplicate"), desc_duplicate: count("desc_duplicate"),
      h1_missing: count("h1_missing"), h1_multiple: count("h1_multiple"), link_broken: count("link_broken"), canonical_missing: count("canonical_missing"), img_alt: count("img_alt"),
      redirects: count("redirects") + count("link_redirect") + count("sitemap_broken"),
      technical: new Set(open.filter((i) => ["http_error", "viewport_missing", "lang_missing", "jsonld_invalid", "canonical_multiple", "canonical_broken", "sitemap_noindex", "sitemap_blocked", "slow"].includes(i.code)).map((i) => i.path)).size,
    },
    open,
  };
}

// ------------------------------------------------------------------ internal links

export type LinkRow = { path: string; label: string; kind: string; outgoing: number; incoming: number; from: string[]; anchors: string[]; broken: string[] };
export async function linkReport(core: Db, pages: SitePageRef[]) {
  const facts = await latestFacts(core);
  if (!facts) return null;
  const rows = new Map<string, LinkRow>(pages.map((p) => [p.path, { path: p.path, label: p.label, kind: p.kind, outgoing: 0, incoming: 0, from: [], anchors: [], broken: [] }]));
  const statusOf = (p: string) => facts.pages.get(p)?.status ?? facts.extras.get(p)?.status;
  for (const [p, f] of facts.pages) {
    const me = rows.get(p);
    for (const l of f.links) {
      const t = toPath(l.href);
      if (t === p) continue;
      if (me) me.outgoing++;
      const s = statusOf(t);
      if (me && s !== undefined && s >= 400 && !me.broken.includes(t)) me.broken.push(t);
      const target = rows.get(t);
      if (target) { target.incoming++; if (!target.from.includes(p)) target.from.push(p); if (l.text && !target.anchors.includes(l.text) && target.anchors.length < 12) target.anchors.push(l.text); }
    }
  }
  return { run: facts.run, rows: [...rows.values()] };
}

/** Linking ideas for Blog articles: product pages whose own keyword shows up in the article but isn't linked. */
export async function linkIdeas(core: Db, pages: SitePageRef[]) {
  const products = pages.filter((p) => ["product", "core", "industry", "location", "use-case"].includes(p.kind) && p.keyword && p.path !== "/");
  const out: { article: string; title: string; target: string; label: string; phrase: string }[] = [];
  for (const a of await blog.liveArticles(core)) {
    const art = await blog.adminArticle(core, a.id);
    if (!art) continue;
    const text = `${art.content.title} ${art.content.body}`.toLowerCase();
    for (const p of products) {
      const words = p.keyword!.toLowerCase().replace(/\buae\b/g, "").replace(/\s+/g, " ").trim();
      if (words.length < 6 || !text.includes(words) || art.content.body.includes(`](${p.path})`)) continue;
      out.push({ article: `/blog/${a.slug}`, title: a.title, target: p.path, label: p.label, phrase: words });
    }
  }
  return out.slice(0, 100);
}

// ------------------------------------------------------------------ structured data

export async function schemaReport(core: Db) {
  const facts = await latestFacts(core);
  if (!facts) return null;
  const rows = [...facts.pages].flatMap(([path, f]) => f.jsonld.map((j) => ({ path, kind: f.kind, type: j.type, ok: j.ok, missing: j.missing })));
  const missingArticle = [...facts.pages].filter(([, f]) => f.kind === "blog-article" && !f.jsonld.some((j) => j.type === "BlogPosting")).map(([p]) => p);
  return { run: facts.run, rows, missingArticle };
}

// ------------------------------------------------------------------ Blog content workspace

export async function contentReport(core: Db) {
  const facts = await latestFacts(core);
  const live = await blog.liveArticles(core);
  const media = await blog.mediaByIds(core, []);
  const out = [];
  for (const a of live) {
    const art = await blog.adminArticle(core, a.id);
    if (!art) continue;
    const c = blog.working(art);
    const blocks = blocksOf(c);
    const headings = blocks.flatMap((b) => (b.t === "h2" || b.t === "h3" || b.t === "h4" ? [{ level: Number(b.t[1]), text: b.text }] : []));
    const internal = (c.body.match(/\]\((\/[^)\s]*)\)/g) ?? []).length;
    const images = blocks.flatMap((b) => (b.t === "img" ? [b] : b.t === "gallery" ? b.images : []));
    const checks = seoChecks(c, { liveSlugs: new Set(live.filter((x) => x.id !== a.id).map((x) => x.slug)), sitePaths: SITE_PATHS, media, dated: !!art.publishedAt });
    const f = facts?.pages.get(`/blog/${a.slug}`);
    const ideas: string[] = [];
    if (!c.seo.focus) ideas.push("Set a focus keyword so this article's target is recorded.");
    if (headings.filter((h) => h.level === 2).length < 2) ideas.push("Break the article into sections with descriptive H2 headings.");
    if (internal < 2) ideas.push("Link to the UAEGTM pages a reader would want next.");
    if (!c.geo.sources.length) ideas.push("Add sources for facts that come from outside UAEGTM.");
    if (images.some((i) => !i.alt.trim())) ideas.push("Describe the images that have no alt text.");
    if (!c.geo.summary) ideas.push("Open with a short, direct answer to the article's main question (Summary field).");
    const age = Date.now() - Date.parse(art.modifiedAt ?? art.publishedAt ?? art.updatedAt);
    if (age > 180 * 86_400_000) ideas.push("Over six months since the last update: check the facts are still current.");
    out.push({
      id: a.id, path: `/blog/${a.slug}`, title: c.title, focus: c.seo.focus, seoTitle: c.seo.title || `${c.title} | UAEGTM Blog`, meta: c.seo.description || c.excerpt,
      headings, internal, external: c.geo.sources.length, images: images.length, imagesNoAlt: images.filter((i) => !i.alt.trim()).length,
      updated: art.modifiedAt ?? art.publishedAt, words: art.words, schema: f ? (f.jsonld.some((j) => j.type === "BlogPosting" && j.ok) ? "ok" : "problem") : "not audited",
      fails: checks.filter((x) => x.level === "fix" && !x.ok).map((x) => x.label), ideas,
    });
  }
  return out;
}

// ------------------------------------------------------------------ notification

/** Admin notification: only when the latest audit found new critical or high issues. */
export function seoNotificationSource(core: Db): NotificationSource {
  return {
    id: "seo",
    async list(): Promise<AdminNotification[]> {
      const last = await lastDone(core).catch(() => null);
      const n = Number(last?.summary?.freshSerious ?? 0);
      if (!last || !n) return [];
      return [{ id: `seo-${last.id}`, level: "warning", title: `SEO audit: ${n} new critical or high ${n === 1 ? "issue" : "issues"}`, body: "Open the SEO issues list to see the pages and fixes.", createdAt: last.finishedAt ?? last.createdAt, href: "/admin/seo/issues?status=active", read: false }];
    },
  };
}

export const checkInfo = (code: string) => CHECKS[code] ?? { label: code, why: "", fix: "", severity: "low" as Severity };
export { allPages };
