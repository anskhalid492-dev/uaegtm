// The Worker's SEO layer (C-142): site-wide redirects before the app, and metadata overrides on the HTML the
// app renders, for public website pages only. Rules are read from D1 and kept in memory for 15 seconds per
// Worker instance, so a change shows within seconds and pages don't pay a database read each time.
// Overrides only replace or add tags; robots can only become stricter (noindex/nofollow added, never removed).
import type { Db } from "@/lib/db/types";
import { EMPTY, type Override } from "./overrides";
import { isBlogArticlePath, isSitePath } from "./pages";

type Rules = { at: number; redirects: Map<string, { to: string; code: number; id: string }>; overrides: Map<string, Override> };
let cache: Rules | null = null;
let loading: Promise<Rules> | null = null;
const TTL = 15_000;

async function load(db: Db): Promise<Rules> {
  const [r, o] = await Promise.all([
    db.prepare("SELECT id, source, destination, code FROM seo_redirects WHERE enabled = 1").all<{ id: string; source: string; destination: string; code: number }>(),
    db.prepare("SELECT path, fields FROM seo_overrides").all<{ path: string; fields: string }>(),
  ]);
  return {
    at: Date.now(),
    redirects: new Map(r.results.map((x) => [x.source, { to: x.destination, code: x.code, id: x.id }])),
    overrides: new Map(o.results.map((x) => [x.path, { ...EMPTY, ...(JSON.parse(x.fields) as Partial<Override>) }])),
  };
}
export async function rules(db: Db): Promise<Rules> {
  if (cache && Date.now() - cache.at < TTL) return cache;
  loading ??= load(db).then((r) => (cache = r)).catch((e) => { console.error("seo rules load failed", { error: String(e) }); return cache ?? { at: Date.now(), redirects: new Map(), overrides: new Map() }; }).finally(() => (loading = null));
  return loading;
}
/** For tests and right after an admin change in this instance. */
export const forgetRules = () => void (cache = null);

const pathOf = (url: URL) => url.pathname.replace(/\/+$/, "") || "/";

/** A redirect response for this request, or null. Never for the app, admin, API or files. */
export async function edgeRedirect(db: Db | undefined, request: Request, url: URL, ctx?: { waitUntil(p: Promise<unknown>): void }): Promise<Response | null> {
  if (!db || (request.method !== "GET" && request.method !== "HEAD")) return null;
  const p = pathOf(url);
  if (!isSitePath(p)) return null;
  let r: Rules;
  try {
    r = await rules(db);
  } catch {
    return null;
  }
  const hit = r.redirects.get(p);
  if (!hit) return null;
  ctx?.waitUntil(db.prepare("UPDATE seo_redirects SET hits = hits + 1 WHERE id = ?").bind(hit.id).run().catch(() => undefined));
  const to = new URL(hit.to, url.origin);
  if (!to.search && url.search) to.search = url.search;
  return new Response(null, { status: hit.code, headers: { Location: to.pathname + to.search, "Cache-Control": "public, max-age=300" } });
}

const attr = (v: string) => v.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const text = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** The tags an override sets: [selector attribute, name, value]. Pure, so it's tested without the Worker. */
export function overrideTags(o: Override, site: string) {
  const abs = (v: string) => (v.startsWith("/") ? `${site}${v}` : v);
  const metas: { key: "name" | "property"; name: string; value: string }[] = [];
  if (o.description) metas.push({ key: "name", name: "description", value: o.description });
  if (o.ogTitle || o.title) metas.push({ key: "property", name: "og:title", value: o.ogTitle || o.title });
  if (o.ogDescription || o.description) metas.push({ key: "property", name: "og:description", value: o.ogDescription || o.description });
  if (o.ogImage) metas.push({ key: "property", name: "og:image", value: abs(o.ogImage) });
  if (o.twitterTitle || o.ogTitle || o.title) metas.push({ key: "name", name: "twitter:title", value: o.twitterTitle || o.ogTitle || o.title });
  if (o.twitterDescription || o.ogDescription || o.description) metas.push({ key: "name", name: "twitter:description", value: o.twitterDescription || o.ogDescription || o.description });
  if (o.twitterImage || o.ogImage) metas.push({ key: "name", name: "twitter:image", value: abs(o.twitterImage || o.ogImage) });
  return { title: o.title, canonical: o.canonical ? abs(o.canonical) : "", robots: [...(o.noindex ? ["noindex"] : []), ...(o.nofollow ? ["nofollow"] : [])], metas };
}
/** Robots content after adding the override's restrictions (existing ones are kept). */
export function stricterRobots(existing: string | null, add: string[]) {
  const tokens = new Set((existing ?? "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean));
  for (const a of add) {
    tokens.add(a);
    tokens.delete(a.replace(/^no/, ""));
  }
  return [...tokens].join(", ");
}

/** Applies the page's override to an HTML response (200, text/html, public site path, not a Blog article). */
export async function applyOverrides(db: Db | undefined, url: URL, res: Response, site: string): Promise<Response> {
  if (!db || res.status !== 200 || !(res.headers.get("content-type") ?? "").includes("text/html")) return res;
  const p = pathOf(url);
  if (!isSitePath(p) || isBlogArticlePath(p)) return res;
  let o: Override | undefined;
  try {
    o = (await rules(db)).overrides.get(p);
  } catch {
    return res;
  }
  if (!o) return res;
  const t = overrideTags(o, site);
  const seen = new Set<string>();
  let rw = new HTMLRewriter();
  if (t.title) rw = rw.on("title", { element(el) { el.setInnerContent(text(t.title)); } });
  if (t.canonical) rw = rw.on('link[rel="canonical"]', { element(el) { seen.add("canonical"); el.setAttribute("href", t.canonical); } });
  if (t.robots.length) rw = rw.on('meta[name="robots"]', { element(el) { seen.add("robots"); el.setAttribute("content", stricterRobots(el.getAttribute("content"), t.robots)); } });
  for (const m of t.metas) rw = rw.on(`meta[${m.key}="${m.name}"]`, { element(el) { seen.add(m.name); el.setAttribute("content", m.value); } });
  rw = rw.on("head", {
    element(el) {
      el.onEndTag((end) => {
        const add: string[] = [];
        if (t.canonical && !seen.has("canonical")) add.push(`<link rel="canonical" href="${attr(t.canonical)}"/>`);
        if (t.robots.length && !seen.has("robots")) add.push(`<meta name="robots" content="${attr(t.robots.join(", "))}"/>`);
        for (const m of t.metas) if (!seen.has(m.name)) add.push(`<meta ${m.key}="${m.name}" content="${attr(m.value)}"/>`);
        if (add.length) end.before(add.join(""), { html: true });
      });
    },
  });
  const out = rw.transform(res);
  if (t.robots.length) {
    const h = new Response(out.body, out);
    h.headers.set("X-Robots-Tag", stricterRobots(res.headers.get("X-Robots-Tag"), t.robots));
    return h;
  }
  return out;
}
