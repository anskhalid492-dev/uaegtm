// SEO audit checks (C-142): turns the facts read from every rendered page into findings. Each finding says what
// was seen, why it matters and what to change; severities follow how directly the problem can keep a page out of
// search results or confuse readers. No scores, and no claim that a finding costs rankings by itself.
import type { Facts } from "./analyze";

export type Severity = "critical" | "high" | "medium" | "low";
export type Finding = { path: string; code: string; severity: Severity; detail: string };
export const SEV_ORDER: Severity[] = ["critical", "high", "medium", "low"];

/** What each check means, for the issue list and reports. */
export const CHECKS: Record<string, { label: string; why: string; fix: string; severity: Severity }> = {
  http_error: { label: "Page doesn't load", why: "Search engines drop pages that answer with an error, and visitors hit a dead end.", fix: "Restore the page, or redirect its address to the page that replaced it.", severity: "critical" },
  redirects: { label: "Listed page redirects", why: "A page in the site's own list should answer directly; a redirect here usually means a link or sitemap entry is out of date.", fix: "Link to the final address, or remove the redirect.", severity: "high" },
  title_missing: { label: "Missing title", why: "The title is the headline search results show for the page.", fix: "Set an SEO title for the page.", severity: "high" },
  title_multiple: { label: "More than one title", why: "Search engines pick one, and may not pick yours.", fix: "Keep a single <title>.", severity: "medium" },
  title_duplicate: { label: "Duplicate title", why: "Pages with the same title are hard to tell apart in results.", fix: "Give each page a title that says what's different about it.", severity: "medium" },
  title_long: { label: "Long title", why: "Long titles are often cut short in results. This is a display guideline, not a ranking rule.", fix: "Put the important words first, or shorten it.", severity: "low" },
  desc_missing: { label: "Missing meta description", why: "Without one, search engines write their own snippet from the page.", fix: "Write a one- or two-sentence description of the page.", severity: "medium" },
  desc_duplicate: { label: "Duplicate meta description", why: "Identical snippets make different pages look the same in results.", fix: "Describe what this page offers that the others don't.", severity: "low" },
  h1_missing: { label: "Missing H1", why: "The main heading tells readers and search engines what the page is about.", fix: "Add one main heading.", severity: "high" },
  h1_multiple: { label: "More than one H1", why: "Several main headings blur what the page is about.", fix: "Keep one H1 and make the others H2.", severity: "medium" },
  headings_skip: { label: "Heading levels skipped", why: "Skipped levels make the outline harder to follow for screen readers and search engines.", fix: "Step down one level at a time (H2, then H3).", severity: "low" },
  canonical_missing: { label: "Missing canonical", why: "Without one, search engines guess which address is the main one.", fix: "Add a canonical link to the page's own address.", severity: "medium" },
  canonical_multiple: { label: "More than one canonical", why: "Conflicting canonicals are ignored.", fix: "Keep one canonical link.", severity: "high" },
  canonical_broken: { label: "Canonical points at a page that doesn't load", why: "A canonical to an error page asks search engines to index nothing.", fix: "Point the canonical at a working page, usually the page itself.", severity: "high" },
  canonical_other: { label: "Canonical points elsewhere", why: "Search engines are asked to index another address instead of this one.", fix: "Check that this is intended; otherwise point it at the page itself.", severity: "low" },
  og_missing: { label: "Missing social preview tags", why: "Shares on LinkedIn, WhatsApp and others show no proper title or image.", fix: "Set an Open Graph title and image.", severity: "low" },
  img_alt: { label: "Images without alt text", why: "People using screen readers miss the image, and search engines can't tell what it shows.", fix: "Describe each image, or mark decorative ones with empty alt text.", severity: "medium" },
  img_size: { label: "Images without width and height", why: "The page can jump while images load.", fix: "Give images their width and height.", severity: "low" },
  link_broken: { label: "Broken internal links", why: "Links to missing pages are dead ends for visitors and crawlers.", fix: "Fix or remove the link.", severity: "high" },
  link_redirect: { label: "Links that go through a redirect", why: "Each hop slows the visit and dilutes the link.", fix: "Link straight to the final address.", severity: "low" },
  empty: { label: "Almost no content", why: "A page with next to no text has little for anyone to find.", fix: "Add the content the page is meant to have, or remove it from the site.", severity: "high" },
  thin: { label: "Little text", why: "Short pages can be fine; this flags them for a look.", fix: "Check the page answers what its visitors came for.", severity: "low" },
  jsonld_invalid: { label: "Structured data can't be read", why: "Broken structured data is ignored.", fix: "Fix the JSON in the page's structured data.", severity: "high" },
  jsonld_missing_props: { label: "Structured data is missing required properties", why: "Search engines may not use it for rich results.", fix: "Add the listed properties.", severity: "medium" },
  jsonld_article: { label: "Article without article structured data", why: "Articles are easier for search engines to understand with BlogPosting data.", fix: "Check the article renders its structured data.", severity: "medium" },
  lang_missing: { label: "No page language", why: "Browsers, screen readers and search engines use it to read the page correctly.", fix: "Set lang on the <html> element.", severity: "medium" },
  viewport_missing: { label: "No mobile viewport", why: "Phones show the desktop layout zoomed out.", fix: "Add the viewport meta tag.", severity: "high" },
  slow: { label: "Slow to render", why: "Measured inside the Worker while auditing; slow pages are slower for visitors too.", fix: "Look at what the page loads on the server.", severity: "low" },
  sitemap_noindex: { label: "In the sitemap but set to noindex", why: "The sitemap asks for indexing while the page asks not to be indexed.", fix: "Remove it from the sitemap, or allow indexing.", severity: "high" },
  sitemap_blocked: { label: "In the sitemap but blocked by robots.txt", why: "Search engines are told to crawl and not to crawl the same page.", fix: "Remove the robots rule, or the sitemap entry.", severity: "high" },
  sitemap_broken: { label: "Sitemap lists an address that doesn't load directly", why: "Sitemap entries should be live, final addresses.", fix: "Fix the page, or remove or update the entry.", severity: "high" },
  not_in_sitemap: { label: "Indexable page missing from the sitemap", why: "Search engines find it more slowly.", fix: "Add the page to the sitemap.", severity: "medium" },
  orphan: { label: "No links from other pages' content", why: "Only menus point here, so the page gets little context from the rest of the site.", fix: "Link to it from related pages where it helps the reader.", severity: "low" },
};

const finding = (path: string, code: string, detail: string): Finding => ({ path, code, severity: CHECKS[code].severity, detail });
export const indexable = (f: Facts) => f.status === 200 && !/noindex/.test(f.robots);
const SITE = /^https?:\/\/(www\.)?uaegtm\.com/i;
export const toPath = (u: string) => (u.replace(SITE, "").split(/[?#]/)[0].replace(/\/+$/, "") || "/");

/** Checks one page on its own. `kind` lets article-only checks run on Blog articles. */
export function pageFindings(path: string, f: Facts, kind: string): Finding[] {
  const out: Finding[] = [];
  if (f.status >= 400) return [finding(path, "http_error", `Answered HTTP ${f.status}.`)];
  if (f.status >= 300) return [finding(path, "redirects", `Answers ${f.status} and sends visitors to ${f.location ?? "another address"}.`)];
  if (!f.titles.length || !f.titles[0]) out.push(finding(path, "title_missing", "No <title> on the page."));
  else {
    if (f.titles.length > 1) out.push(finding(path, "title_multiple", `${f.titles.length} different titles.`));
    if (f.titles[0].length > 65) out.push(finding(path, "title_long", `${f.titles[0].length} characters: "${f.titles[0].slice(0, 90)}".`));
  }
  if (!f.description) out.push(finding(path, "desc_missing", "No meta description."));
  if (!f.h1.length) out.push(finding(path, "h1_missing", "No H1 heading."));
  else if (f.h1.length > 1) out.push(finding(path, "h1_multiple", `${f.h1.length} H1 headings: ${f.h1.slice(0, 3).map((h) => `"${h.slice(0, 50)}"`).join(", ")}.`));
  if (f.skipped.length) out.push(finding(path, "headings_skip", `Skips: ${[...new Set(f.skipped)].slice(0, 4).join(", ")}.`));
  if (!f.canonical.length) out.push(finding(path, "canonical_missing", "No canonical link."));
  else if (new Set(f.canonical).size > 1) out.push(finding(path, "canonical_multiple", `${f.canonical.length} canonical links.`));
  else if (indexable(f) && toPath(f.canonical[0]) !== path) out.push(finding(path, "canonical_other", `Points to ${f.canonical[0]}.`));
  if (!f.og.title || !f.og.image) out.push(finding(path, "og_missing", `Missing ${[!f.og.title && "og:title", !f.og.image && "og:image"].filter(Boolean).join(" and ")}.`));
  if (f.imagesNoAlt) out.push(finding(path, "img_alt", `${f.imagesNoAlt} of ${f.images} images in the content have no alt attribute.`));
  if (f.imagesNoSize) out.push(finding(path, "img_size", `${f.imagesNoSize} of ${f.images} images have no width or height.`));
  if (f.words < 30) out.push(finding(path, "empty", `About ${f.words} words in the main content.`));
  else if (f.words < 150 && kind !== "legal") out.push(finding(path, "thin", `About ${f.words} words in the main content.`));
  for (const j of f.jsonld) {
    if (j.type === "(invalid JSON)") out.push(finding(path, "jsonld_invalid", "A structured data block isn't valid JSON."));
    else if (j.missing.length) out.push(finding(path, "jsonld_missing_props", `${j.type}: missing ${j.missing.join(", ")}.`));
  }
  if (kind === "blog-article" && !f.jsonld.some((j) => j.type === "BlogPosting" || j.type === "Article")) out.push(finding(path, "jsonld_article", "No BlogPosting or Article data found."));
  if (!f.lang) out.push(finding(path, "lang_missing", "No lang attribute on <html>."));
  if (!f.viewport) out.push(finding(path, "viewport_missing", "No viewport meta tag."));
  if (f.ms > 3000) out.push(finding(path, "slow", `${(f.ms / 1000).toFixed(1)} seconds to render.`));
  return dedupe(out);
}

/** Checks that need every page: duplicates, links, canonicals' targets, sitemap and orphans. */
export function siteFindings(pages: Map<string, Facts & { kind: string }>, extras: Map<string, Facts>, sitemap: string[] | null, blocked: (p: string) => string | null): Finding[] {
  const out: Finding[] = [];
  const status = (p: string) => pages.get(p)?.status ?? extras.get(p)?.status;
  const live = [...pages].filter(([, f]) => indexable(f));
  for (const [field, code] of [["title", "title_duplicate"], ["desc", "desc_duplicate"]] as const) {
    const by = new Map<string, string[]>();
    for (const [p, f] of live) {
      const v = (field === "title" ? f.titles[0] : f.description)?.trim().toLowerCase();
      if (v) by.set(v, [...(by.get(v) ?? []), p]);
    }
    for (const paths of by.values()) if (paths.length > 1) for (const p of paths) out.push(finding(p, code, `Same as ${paths.filter((x) => x !== p).slice(0, 4).join(", ")}${paths.length > 5 ? "…" : ""}.`));
  }
  const incoming = new Map<string, number>();
  for (const [p, f] of pages) {
    if (f.status !== 200) continue;
    const broken: string[] = [], redirected: string[] = [];
    for (const l of f.links) {
      const t = toPath(l.href);
      if (t !== p) incoming.set(t, (incoming.get(t) ?? 0) + 1);
      const s = status(t);
      if (s !== undefined && s >= 400) broken.push(t);
      else if (s !== undefined && s >= 300) redirected.push(t);
    }
    if (broken.length) out.push(finding(p, "link_broken", `Links to ${[...new Set(broken)].slice(0, 6).join(", ")}.`));
    if (redirected.length) out.push(finding(p, "link_redirect", `Links to ${[...new Set(redirected)].slice(0, 6).join(", ")}.`));
    if (f.canonical.length === 1) {
      const c = toPath(f.canonical[0]);
      const s = status(c);
      if (c !== p && s !== undefined && s !== 200) out.push(finding(p, "canonical_broken", `${f.canonical[0]} answers ${s}.`));
    }
  }
  if (sitemap) {
    const inMap = new Set(sitemap.map(toPath));
    for (const p of inMap) {
      const f = pages.get(p) ?? extras.get(p);
      if (!f) continue;
      if (f.status !== 200) out.push(finding(p, "sitemap_broken", `Answers ${f.status}.`));
      else if (/noindex/.test(f.robots)) out.push(finding(p, "sitemap_noindex", "The page carries noindex."));
      const rule = blocked(p);
      if (rule) out.push(finding(p, "sitemap_blocked", `robots.txt rule: Disallow: ${rule}`));
    }
    for (const [p, f] of live) if (!inMap.has(p) && (f.canonical.length === 0 || toPath(f.canonical[0]) === p)) out.push(finding(p, "not_in_sitemap", "Indexable, self-canonical and not listed."));
  }
  for (const [p] of live) if (p !== "/" && !incoming.get(p)) out.push(finding(p, "orphan", "No other page's main content links here."));
  return dedupe(out);
}

function dedupe(list: Finding[]) {
  const seen = new Set<string>();
  return list.filter((f) => (seen.has(`${f.path}|${f.code}`) ? false : (seen.add(`${f.path}|${f.code}`), true)));
}
