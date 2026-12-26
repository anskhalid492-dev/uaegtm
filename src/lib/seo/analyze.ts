// Reads a rendered page (C-142): what's actually in the HTML search engines get. Pure and dependency-free so
// it runs in the Worker and in tests. Facts only; the checks that judge them are in checks.ts.
export type Link = { href: string; text: string };
export type JsonLd = { type: string; ok: boolean; missing: string[] };
export type Facts = {
  status: number; location: string | null; ms: number;
  lang: string | null; viewport: boolean;
  titles: string[]; description: string | null; robots: string; canonical: string[];
  og: { title: string | null; description: string | null; image: string | null };
  h1: string[]; headings: number[]; skipped: string[];
  imagesNoAlt: number; imagesNoSize: number; images: number;
  links: Link[]; external: number; words: number; jsonld: JsonLd[];
  extra?: boolean;
};

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, " ");
const strip = (s: string) => decode(s.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
const attrOf = (tag: string, name: string) => {
  const m = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return m ? decode(m[2] ?? m[3] ?? m[4] ?? "") : null;
};
const tags = (html: string, name: string) => html.match(new RegExp(`<${name}\\b[^>]*>`, "gi")) ?? [];
const meta = (html: string, key: "name" | "property", value: string) => {
  for (const t of tags(html, "meta")) if ((attrOf(t, key) ?? "").toLowerCase() === value) return attrOf(t, "content");
  return null;
};

/** Required properties per structured data type (what Google's documentation lists as required or key). */
export const REQUIRED: Record<string, string[]> = {
  Organization: ["name", "url"], WebSite: ["name", "url"], BreadcrumbList: ["itemListElement"], Article: ["headline", "datePublished", "author"],
  BlogPosting: ["headline", "datePublished", "author", "publisher"], Person: ["name"], FAQPage: ["mainEntity"], Product: ["name"], Blog: ["name", "url"],
  SoftwareApplication: ["name"], WebPage: ["name"], CollectionPage: ["name"], ItemList: ["itemListElement"],
};

function ldItems(json: string): JsonLd[] {
  let v: unknown;
  try {
    v = JSON.parse(json);
  } catch {
    return [{ type: "(invalid JSON)", ok: false, missing: [] }];
  }
  const list = (Array.isArray(v) ? v : (v as { "@graph"?: unknown[] })?.["@graph"] ?? [v]) as Record<string, unknown>[];
  return list.filter((x) => x && typeof x === "object").map((x) => {
    const type = Array.isArray(x["@type"]) ? String((x["@type"] as unknown[])[0]) : String(x["@type"] ?? "(no @type)");
    const missing = (REQUIRED[type] ?? []).filter((k) => x[k] === undefined || x[k] === null || x[k] === "" || (Array.isArray(x[k]) && !(x[k] as unknown[]).length));
    return { type, ok: missing.length === 0 && type !== "(no @type)", missing };
  });
}

export function analyze(page: { status: number; location: string | null; robotsHeader: string | null; html: string; ms: number }): Facts {
  const raw = page.html;
  const ld = [...raw.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].flatMap((m) => ldItems(m[1]));
  const html = raw.replace(/<script\b[\s\S]*?<\/script>/gi, "").replace(/<style\b[\s\S]*?<\/style>/gi, "").replace(/<template\b[\s\S]*?<\/template>/gi, "");
  const head = html.match(/<head\b[\s\S]*?<\/head>/i)?.[0] ?? html;
  const main = html.match(/<main\b[\s\S]*?<\/main>/i)?.[0] ?? html.match(/<body\b[\s\S]*<\/body>/i)?.[0] ?? html;
  const htmlTag = tags(raw, "html")[0] ?? "";
  // Next.js may stream some metadata into the body: read title/meta/link anywhere in the document.
  const titles = [...html.matchAll(/<title\b[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => strip(m[1])).filter((t, i, a) => a.indexOf(t) === i);
  const robots = [meta(html, "name", "robots"), page.robotsHeader].filter(Boolean).join(", ").toLowerCase();
  const canonical = tags(html, "link").filter((t) => (attrOf(t, "rel") ?? "").toLowerCase() === "canonical").map((t) => attrOf(t, "href") ?? "");
  const headingTags = [...html.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)];
  const headings = headingTags.map((m) => Number(m[1]));
  const skipped: string[] = [];
  for (let i = 1; i < headings.length; i++) if (headings[i] > headings[i - 1] + 1) skipped.push(`h${headings[i - 1]} → h${headings[i]}`);
  const imgs = tags(main, "img");
  const links: Link[] = [];
  let external = 0;
  for (const m of main.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = attrOf(`<a ${m[1]}>`, "href");
    if (!href || /^(#|mailto:|tel:|javascript:)/i.test(href)) continue;
    const own = href.match(/^https?:\/\/(?:www\.)?uaegtm\.com(\/[^#]*)?/i);
    if (href.startsWith("/") && !href.startsWith("//")) links.push({ href: href.split("#")[0], text: strip(m[2]).slice(0, 120) || (attrOf(`<a ${m[1]}>`, "aria-label") ?? "") });
    else if (own) links.push({ href: (own[1] ?? "/").split("#")[0], text: strip(m[2]).slice(0, 120) });
    else if (/^https?:/i.test(href)) external++;
  }
  return {
    status: page.status, location: page.location, ms: page.ms,
    lang: attrOf(htmlTag, "lang"), viewport: !!meta(head, "name", "viewport"),
    titles, description: meta(html, "name", "description"), robots, canonical,
    og: { title: meta(html, "property", "og:title"), description: meta(html, "property", "og:description"), image: meta(html, "property", "og:image") },
    h1: headingTags.filter((m) => m[1] === "1").map((m) => strip(m[2])), headings: headings.slice(0, 200), skipped: skipped.slice(0, 10),
    images: imgs.length, imagesNoAlt: imgs.filter((t) => attrOf(t, "alt") === null).length, imagesNoSize: imgs.filter((t) => !attrOf(t, "width") || !attrOf(t, "height")).length,
    links: links.slice(0, 400), external, words: (strip(main).match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? []).length, jsonld: ld,
  };
}

/** The <loc> addresses in a sitemap. */
export const sitemapLocs = (xml: string) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
