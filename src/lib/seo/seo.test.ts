import { describe, expect, it } from "vitest";
import * as blog from "@/lib/blog/service";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { analyze } from "./analyze";
import { pageFindings, siteFindings } from "./checks";
import { overrideTags, stricterRobots } from "./edge";
import { opportunities } from "./gsc";
import { listKeywords, overlaps, saveKeyword } from "./keywords";
import { cleanOverride, readFor, saveFor, type Override } from "./overrides";
import { isBlogArticlePath, isSitePath, staticPages } from "./pages";
import { follow, normalisePath, redirectProblems, saveRedirect, setRedirectEnabled } from "./redirects";
import { mergeIssues } from "./runner";
import { blockedBy, cleanRules, DEFAULT_SEO, robotsText, saveSeoSettings } from "./settings";

const A = "admin@example.com";
const page = (head: string, main: string, lang = ' lang="en"') => ({ status: 200, location: null, robotsHeader: null, ms: 40, html: `<!doctype html><html${lang}><head><meta name="viewport" content="width=device-width"/>${head}</head><body><nav><a href="/menu">Menu</a></nav><main>${main}</main></body></html>` });
const GOOD_HEAD = '<title>Find UAE companies by emirate | UAEGTM</title><meta name="description" content="Search UAE companies."/><link rel="canonical" href="https://uaegtm.com/x"/><meta property="og:title" content="t"/><meta property="og:image" content="/i.png"/>';
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");

describe("reading rendered pages", () => {
  it("takes facts from the HTML only, and only content links", () => {
    const f = analyze(page(GOOD_HEAD + '<script type="application/ld+json">{"@type":"BlogPosting","headline":"h"}</script>', `<h1>One</h1><h3>Skip</h3><img src="/a.png"><img src="/b.png" alt="" width="1" height="1"><a href="/pricing">Pricing</a><a href="https://uaegtm.com/blog/x#top">x</a><a href="https://example.com">out</a><a href="mailto:a@b.c">m</a><p>${words(10)}</p>`));
    expect(f).toMatchObject({ lang: "en", viewport: true, titles: ["Find UAE companies by emirate | UAEGTM"], description: "Search UAE companies.", canonical: ["https://uaegtm.com/x"], h1: ["One"], skipped: ["h1 → h3"], imagesNoAlt: 1, imagesNoSize: 1, external: 1 });
    expect(f.links.map((l) => l.href)).toEqual(["/pricing", "/blog/x"]);
    expect(f.jsonld[0]).toMatchObject({ type: "BlogPosting", ok: false, missing: ["datePublished", "author", "publisher"] });
  });

  it("reports what a page lacks, with a severity, and never a score", () => {
    const bad = analyze(page("", "<h1>a</h1><h1>b</h1>", ""));
    const codes = pageFindings("/x", bad, "core").map((f) => `${f.code}:${f.severity}`);
    expect(codes).toEqual(expect.arrayContaining(["title_missing:high", "desc_missing:medium", "h1_multiple:medium", "canonical_missing:medium", "lang_missing:medium", "empty:high"]));
    expect(pageFindings("/x", analyze({ ...page("", ""), status: 404 }), "core")).toEqual([expect.objectContaining({ code: "http_error", severity: "critical" })]);
    const ok = analyze(page(GOOD_HEAD, `<h1>Hi</h1><p>${words(200)}</p>`));
    expect(pageFindings("/x", ok, "core")).toEqual([]);
  });

  it("finds duplicates, broken links, orphans and sitemap problems across pages", () => {
    const a = { ...analyze(page(GOOD_HEAD, `<h1>A</h1><a href="/b">b</a><a href="/gone">g</a><p>${words(200)}</p>`)), kind: "core" };
    const b = { ...analyze(page(GOOD_HEAD.replace("https://uaegtm.com/x", "https://uaegtm.com/b"), `<h1>B</h1><p>${words(200)}</p>`)), kind: "core" };
    const hidden = { ...analyze(page(GOOD_HEAD + '<meta name="robots" content="noindex"/>', "<h1>C</h1>")), kind: "legal" };
    const pages = new Map([["/x", a], ["/b", b], ["/c", hidden]]);
    const extras = new Map([["/gone", analyze({ ...page("", ""), status: 404 })]]);
    const f = siteFindings(pages, extras, ["https://uaegtm.com/x", "https://uaegtm.com/c"], (p) => (p === "/x" ? "/x" : null)).map((x) => `${x.path} ${x.code}`);
    expect(f).toEqual(expect.arrayContaining(["/x title_duplicate", "/b title_duplicate", "/x link_broken", "/c sitemap_noindex", "/x sitemap_blocked", "/b not_in_sitemap", "/x orphan"]));
    expect(f).not.toContain("/b orphan");
  });
});

describe("page metadata", () => {
  it("only ever makes robots stricter, and keeps page values for empty fields", () => {
    expect(stricterRobots("index, follow", ["noindex"])).toBe("follow, noindex");
    expect(stricterRobots("noindex", [])).toBe("noindex");
    const t = overrideTags(cleanOverride({ title: "New", ogImage: "/brand/og-image.png", noindex: true }) as Override, "https://uaegtm.com");
    expect(t.robots).toEqual(["noindex"]);
    expect(t.metas.find((m) => m.name === "og:image")?.value).toBe("https://uaegtm.com/brand/og-image.png");
    expect(t.metas.find((m) => m.name === "description")).toBeUndefined();
    expect(cleanOverride({ ogImage: "https://evil.example/x.png" })).toMatch(/image/);
    expect(cleanOverride({ canonical: "javascript:alert(1)" })).toMatch(/canonical/);
  });

  it("covers only public website paths", () => {
    expect(isSitePath("/uae-b2b-database")).toBe(true);
    for (const p of ["/admin", "/api/x", "/app/search", "/sign-in", "/robots.txt", "/_next/x"]) expect(isSitePath(p), p).toBe(false);
    expect(isBlogArticlePath("/blog/my-post")).toBe(true);
    expect(isBlogArticlePath("/blog/category/x")).toBe(false);
    expect(staticPages().some((p) => p.path === "/" && p.kind === "home")).toBe(true);
    expect(staticPages().some((p) => p.path.startsWith("/sign"))).toBe(false);
  });

  it("stores overrides for pages, and edits Blog articles' own fields so the editor shows the same values", async () => {
    const db = createTestDb("core");
    expect((await saveFor(db, A, "/pricing", { title: "Pricing for UAE data | UAEGTM" }, "test")).ok).toBe(true);
    expect((await readFor(db, "/pricing"))?.fields.title).toBe("Pricing for UAE data | UAEGTM");
    expect(await saveFor(db, A, "/admin", {}, "")).toMatchObject({ ok: false });
    const { id } = (await blog.createArticle(db, A, { title: "Zone notes", slug: "zone-notes", excerpt: "e", body: "## a\n\nb", categoryId: "bcat-intel" })) as { id: string };
    await blog.publish(db, A, id, (await blog.adminArticle(db, id))!.version);
    await blog.saveContent(db, A, id, (await blog.adminArticle(db, id))!.version, { ...(await blog.adminArticle(db, id))!.content, title: "Zone notes (draft)" });
    const r = await readFor(db, "/blog/zone-notes");
    expect(r?.source).toBe("article");
    const stale = await saveFor(db, A, "/blog/zone-notes", { description: "x" }, "", 1);
    expect(stale).toMatchObject({ ok: false, status: 409 });
    expect((await saveFor(db, A, "/blog/zone-notes", { description: "A clear description of the article.", noindex: true }, "", r?.source === "article" ? r.version : 0)).ok).toBe(true);
    const a = (await blog.adminArticle(db, id))!;
    expect(a.content.seo).toMatchObject({ description: "A clear description of the article.", index: false });
    expect(a.draft?.seo.description).toBe("A clear description of the article.");
    expect(a.draft?.title).toBe("Zone notes (draft)");
  });
});

describe("redirects", () => {
  it("accepts only paths on this site and refuses loops", async () => {
    expect(normalisePath("https://uaegtm.com/old/")).toBe("/old");
    expect(normalisePath("https://evil.example/x")).toBeNull();
    expect(normalisePath("//evil.example")).toBeNull();
    const db = createTestDb("core");
    expect(await saveRedirect(db, A, null, { source: "/a", destination: "https://evil.example", code: 301 })).toMatchObject({ ok: false });
    expect((await saveRedirect(db, A, null, { source: "/a", destination: "/b", code: 301 })).ok).toBe(true);
    const chain = await saveRedirect(db, A, null, { source: "/b", destination: "/c", code: 301 });
    expect(chain).toMatchObject({ ok: true, warning: expect.stringMatching(/two hops/) });
    expect(await saveRedirect(db, A, null, { source: "/c", destination: "/a", code: 301 })).toMatchObject({ ok: false, error: expect.stringMatching(/loop/) });
    const off = (await saveRedirect(db, A, null, { source: "/c", destination: "/a", code: 301, enabled: false })) as { ok: true; id: string };
    expect(await setRedirectEnabled(db, A, off.id, true)).toMatchObject({ ok: false, error: expect.stringMatching(/loop/) });
    expect(follow(new Map([["/a", "/b"], ["/b", "/c"]]), "/a").hops).toEqual(["/a", "/b", "/c"]);
    expect(redirectProblems([{ source: "/a", destination: "/b", enabled: true }, { source: "/b", destination: "/c", enabled: true }]).map((p) => p.kind)).toEqual(["chain"]);
  });
});

describe("robots and issues", () => {
  it("keeps the fixed rules and needs a confirmation to block the site", async () => {
    expect(cleanRules("/campaign\nDisallow: /tmp*\n/app")).toEqual({ rules: ["/campaign", "/tmp*"] });
    expect(cleanRules("/")).toMatchObject({ error: expect.any(String) });
    expect(robotsText({ ...DEFAULT_SEO, disallow: ["/campaign"] }, "https://uaegtm.com/sitemap.xml")).toContain("Disallow: /admin\n");
    expect(blockedBy({ ...DEFAULT_SEO, disallow: ["/tmp*"] }, "/tmp/x")).toBe("/tmp*");
    expect(blockedBy(DEFAULT_SEO, "/pricing")).toBeNull();
    const db = createTestDb("core");
    expect(await saveSeoSettings(db, A, { ...DEFAULT_SEO, blockAll: true }, false)).toMatchObject({ ok: false });
  });

  it("keeps issue status across audits: fixed when gone, reopened when back, ignored stays ignored", async () => {
    const db = createTestDb("core");
    const f = (code: string, path = "/x") => ({ path, code, severity: "high" as const, detail: "d" });
    let s = await mergeIssues(db, "r1", [f("title_missing"), f("h1_missing")]);
    expect(s).toMatchObject({ fresh: 2, freshSerious: 2 });
    await db.prepare("UPDATE seo_issues SET status = 'ignored' WHERE code = 'h1_missing'").run();
    s = await mergeIssues(db, "r2", [f("h1_missing")]);
    const rows = (await db.prepare("SELECT code, status FROM seo_issues ORDER BY code").all<{ code: string; status: string }>()).results;
    expect(rows).toEqual([{ code: "h1_missing", status: "ignored" }, { code: "title_missing", status: "fixed" }]);
    s = await mergeIssues(db, "r3", [f("title_missing")]);
    expect(s.fresh).toBe(1);
    expect((await db.prepare("SELECT status FROM seo_issues WHERE code = 'title_missing'").first<{ status: string }>())?.status).toBe("open");
  });
});

describe("keywords and Search Console", () => {
  it("flags plan keywords aimed at more than one page, without volumes", async () => {
    const db = createTestDb("core");
    await saveKeyword(db, A, null, { keyword: "uae company database", intent: "commercial", targetPath: "/uae-company-database", related: "/uae-b2b-database" });
    const pages = staticPages();
    const o = await overlaps(db, pages, await listKeywords(db));
    expect(o.some((x) => x.key === "/uae-b2b-database|/uae-company-database" && x.source === "plan")).toBe(true);
    expect(JSON.stringify(o)).not.toMatch(/volume|difficulty|cpc/i);
  });

  it("only suggests from Google's own figures", () => {
    const row = (k: string, clicks: number, impressions: number, position = 5) => ({ keys: [k], clicks, impressions, ctr: impressions ? clicks / impressions : 0, position });
    const o = opportunities([row("/a", 1, 500), row("/b", 10, 100)], [row("uae leads", 2, 80, 12)], [row("/b", 40, 100)]);
    expect(o.lowCtr.map((r) => r.keys[0])).toEqual(["/a"]);
    expect(o.near.map((r) => r.keys[0])).toEqual(["uae leads"]);
    expect(o.dropped).toEqual([{ page: "/b", clicks: 10, before: 40 }]);
  });
});
