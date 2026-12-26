import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { parse } from "@/lib/help/markdown";
import { cleanContent, emptyContent, publishProblems, type Content } from "./content";
import { CTAS } from "./ctas";
import { inspectImage } from "./image";
import { brokenLinks, seoChecks, seoIssues } from "./seo";
import * as blog from "./service";

const A = "admin@example.com";
const later = (ms: number) => new Date(Date.now() + ms).toISOString();
const ready = (over: Partial<Content> = {}): Content => ({
  ...emptyContent(),
  title: "How free zones change your target list",
  slug: "free-zones-target-list",
  excerpt: "Mainland and free zone companies are licensed differently, so they show up differently in your searches.",
  body: "## Why it matters\n\nFree zones have their own authorities.\n\n## What to do\n\nFilter by jurisdiction.",
  categoryId: "bcat-intel",
  authorIds: ["bauth-team"],
  ...over,
});
const png = (w: number, h: number) => {
  const b = new Uint8Array(33);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(b.buffer).setUint32(16, w);
  new DataView(b.buffer).setUint32(20, h);
  return b;
};

describe("blog article format", () => {
  it("parses blog blocks only when asked, and drops unsafe ones", () => {
    const md = "#### Small\n\n> Data beats guesses.\n> — A sales lead\n\n---\n\n!video(https://www.youtube.com/watch?v=dQw4w9WgXcQ \"Demo\")\n\n!video(https://evil.example/v.mp4)\n\n:::cta b2b\n\n:::gallery\n![one](/blog/media/abcdefgh-1234)\n![bad](https://evil.example/x.png)\n:::\n\n![x](/blog/media/abcdefgh-5678 \"Cap\")";
    const b = parse(md, { blog: true });
    expect(b.map((x) => x.t)).toEqual(["h4", "quote", "hr", "video", "cta", "gallery", "img"]);
    expect(b[1]).toMatchObject({ cite: "A sales lead" });
    expect(b[3]).toMatchObject({ provider: "youtube", id: "dQw4w9WgXcQ", caption: "Demo" });
    expect((b[5] as { images: unknown[] }).images).toHaveLength(1);
    // Help articles keep their own rules: no blog blocks, no blog images.
    expect(parse(md).some((x) => ["h4", "quote", "hr", "video", "cta", "gallery"].includes(x.t))).toBe(false);
    expect(parse("![x](/blog/media/abcdefgh-5678)").length).toBe(0);
  });

  it("cleans content without refusing a half-written draft", () => {
    const c = cleanContent({ title: "  Hello   World ", tagIds: ["t-1111", "t-1111", "<x>"], seo: { canonical: "http://x", index: false }, geo: { sources: [{ title: "Gov", url: "https://u.ae" }, { title: "bad", url: "javascript:alert(1)" }], verifiedAt: "2026-02-30x" } });
    expect(c).toMatchObject({ title: "Hello World", slug: "hello-world", tagIds: ["t-1111"], seo: { index: false }, geo: { sources: [{ title: "Gov", url: "https://u.ae" }], verifiedAt: null } });
    expect(publishProblems(c).join(" ")).toMatch(/excerpt.*content.*category.*author.*canonical/);
    expect(publishProblems(ready({ slug: "search" })).join(" ")).toMatch(/Blog's own pages/);
    expect(publishProblems(ready())).toEqual([]);
  });

  it("only offers product boxes that link to live pages", () => {
    for (const c of CTAS) expect(c.href).toMatch(/^\/[a-z0-9-]+$/);
  });

  it("reads image sizes from the file, never the name", () => {
    expect(inspectImage(png(1600, 900))).toEqual({ type: "image/png", width: 1600, height: 900 });
    expect(inspectImage(new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(inspectImage(png(0, 10))).toBeNull();
    const gif = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x20, 0x00, 0x10, 0x00, 0, 0]);
    expect(inspectImage(gif)).toEqual({ type: "image/gif", width: 32, height: 16 });
  });

  it("checks SEO from the article's own data", () => {
    const ctx = { liveSlugs: new Set(["other-article"]), sitePaths: new Set(["/pricing"]), media: new Map(), dated: false };
    const c = ready({ body: "## A\n\nSee [pricing](/pricing), [this](/blog/other-article), [old](/blog/gone) and [x](/nope).\n\n## B\n\n![](/blog/media/abcdefgh-1234)" });
    expect(brokenLinks(c, ctx)).toEqual(["/blog/gone", "/nope"]);
    const checks = seoChecks(c, ctx);
    expect(checks.find((x) => x.key === "alt")?.ok).toBe(false);
    expect(checks.find((x) => x.key === "cover")?.ok).toBe(false);
    expect(seoIssues(checks)).toBeGreaterThan(0);
    expect(JSON.stringify(checks)).not.toMatch(/score|rank/i);
  });
});

describe("blog service", () => {
  it("starts with the brief's categories and the team author, and no articles", async () => {
    const db = createTestDb("core");
    expect((await blog.categories(db)).map((c) => c.slug)).toContain("uae-business-intelligence");
    expect((await blog.categories(db))).toHaveLength(10);
    expect((await blog.authors(db)).map((x) => x.name)).toEqual(["UAEGTM team"]);
    expect((await blog.listing(db)).total).toBe(0);
  });

  it("autosaves with version checks, publishes, keeps edits off the live page, and redirects a renamed article", async () => {
    const db = createTestDb("core");
    const { id } = (await blog.createArticle(db, A)) as { id: string };
    let a = (await blog.adminArticle(db, id))!;
    expect(a.status).toBe("draft");
    expect(await blog.publicArticle(db, a.slug)).toBeNull();

    const s1 = await blog.saveContent(db, A, id, a.version, ready());
    expect(s1.ok).toBe(true);
    // A second editor still on the old version is refused, not silently overwriting.
    const stale = await blog.saveContent(db, "other@example.com", id, a.version, ready({ title: "Overwrite" }));
    expect(stale).toMatchObject({ ok: false, status: 409 });
    a = (await blog.adminArticle(db, id))!;
    expect(a.title).toBe("How free zones change your target list");
    expect(await blog.publicArticle(db, "free-zones-target-list")).toBeNull();

    expect((await blog.publish(db, A, id, a.version)).ok).toBe(true);
    const page = await blog.publicArticle(db, "free-zones-target-list");
    expect(page?.category?.slug).toBe("uae-business-intelligence");
    expect(page?.authors.map((x) => x.name)).toEqual(["UAEGTM team"]);
    expect((await blog.listing(db)).total).toBe(1);

    // Editing a published article: readers keep the published text until "Publish changes".
    a = (await blog.adminArticle(db, id))!;
    await blog.saveContent(db, A, id, a.version, ready({ title: "Free zones and your list", slug: "free-zones-and-your-list" }));
    a = (await blog.adminArticle(db, id))!;
    expect(a.draft?.title).toBe("Free zones and your list");
    expect((await blog.publicArticle(db, "free-zones-target-list"))?.article.title).toBe("How free zones change your target list");
    expect((await blog.publish(db, A, id, a.version)).ok).toBe(true);
    expect(await blog.publicArticle(db, "free-zones-and-your-list")).not.toBeNull();
    expect(await blog.redirectFor(db, "free-zones-target-list")).toBe("free-zones-and-your-list");
    a = (await blog.adminArticle(db, id))!;
    expect(a.modifiedAt).not.toBeNull();

    // Unpublishing takes it off the site, its old address too; it can't be deleted while live.
    expect(await blog.deleteArticle(db, A, id, a.slug)).toMatchObject({ status: 409 });
    expect((await blog.move(db, A, id, a.version, "unpublished")).ok).toBe(true);
    expect(await blog.publicArticle(db, "free-zones-and-your-list")).toBeNull();
    expect(await blog.redirectFor(db, "free-zones-target-list")).toBeNull();
    a = (await blog.adminArticle(db, id))!;
    expect(await blog.deleteArticle(db, A, id, "wrong")).toMatchObject({ status: 400 });
    expect((await blog.deleteArticle(db, A, id, a.slug)).ok).toBe(true);
    expect((await blog.revisions(db, id)).length).toBe(0);
  });

  it("schedules on the server and the cron publishes when due", async () => {
    const db = createTestDb("core");
    const { id } = (await blog.createArticle(db, A, ready())) as { id: string };
    const a = (await blog.adminArticle(db, id))!;
    expect(await blog.schedule(db, A, id, a.version, later(-1000))).toMatchObject({ status: 400 });
    expect((await blog.schedule(db, A, id, a.version, later(3_600_000))).ok).toBe(true);
    expect(await blog.publicArticle(db, a.slug)).toBeNull();
    expect(await blog.publishDue(db)).toBe(0);
    const due = later(7_200_000);
    expect(await blog.publicArticle(db, a.slug, due)).not.toBeNull();
    expect(await blog.publishDue(db, due)).toBe(1);
    expect((await blog.adminArticle(db, id))!.status).toBe("published");
  });

  it("keeps every version and restores one as a new version", async () => {
    const db = createTestDb("core");
    const { id } = (await blog.createArticle(db, A, ready())) as { id: string };
    let a = (await blog.adminArticle(db, id))!;
    await blog.saveContent(db, A, id, a.version, ready({ title: "Second title" }), "Second");
    a = (await blog.adminArticle(db, id))!;
    const revs = await blog.revisions(db, id);
    expect(revs.map((r) => r.note)).toEqual(["Second", "Created"]);
    const r = await blog.restoreRevision(db, A, id, a.version, revs[1].id);
    expect(r.ok).toBe(true);
    expect((await blog.adminArticle(db, id))!.title).toBe("How free zones change your target list");
    expect((await blog.revisions(db, id)).length).toBe(3);
    expect(() => db.raw.prepare("UPDATE blog_revisions SET note = 'x'").run()).toThrow(/append_only/);
  });

  it("protects categories, authors and images that articles use", async () => {
    const db = createTestDb("core");
    const store = new Map<string, Uint8Array>();
    const put = async (k: string, b: Uint8Array) => void store.set(k, b);
    const remove = async (k: string) => void store.delete(k);
    const up = await blog.addMedia(db, put, A, png(1200, 630), "Cover Image (final).png", "A map of the emirates");
    expect(up.ok && up.media).toMatchObject({ width: 1200, height: 630, filename: "Cover-Image-final.png" });
    const mid = up.ok ? up.media.id : "";
    const { id } = (await blog.createArticle(db, A, ready({ cover: mid }))) as { id: string };
    expect(await blog.deleteMedia(db, remove, A, mid)).toMatchObject({ status: 409 });
    expect(await blog.deleteCategory(db, A, "bcat-intel")).toMatchObject({ status: 409 });
    expect(await blog.deleteAuthor(db, A, "bauth-team")).toMatchObject({ status: 409 });
    expect((await blog.mediaUsage(db, mid)).articles.map((x) => x.id)).toEqual([id]);
    expect((await blog.replaceMedia(db, put, remove, A, mid, png(800, 400))).ok).toBe(true);
    expect((await blog.mediaKey(db, mid))?.version).toBe(2);
    expect(store.size).toBe(1);
    expect(await blog.addMedia(db, put, A, new TextEncoder().encode("<svg/>"), "x.svg")).toMatchObject({ status: 415 });
  });

  it("searches published articles and hides tag pages until they are worth having", async () => {
    const db = createTestDb("core");
    const t = (await blog.saveTag(db, A, null, { name: "Free zones", archive: true })) as { id: string };
    for (const n of [1, 2, 3]) {
      const { id } = (await blog.createArticle(db, A, ready({ slug: `zone-${n}`, title: `Zone note ${n}`, tagIds: [t.id] }))) as { id: string };
      if (n < 3) await blog.publish(db, A, id, (await blog.adminArticle(db, id))!.version);
      await new Promise((r) => setTimeout(r, 5)); // distinct publication times, so previous/next are fixed
    }
    expect(await blog.publicTag(db, "free-zones")).toBeNull();
    const third = (await blog.adminArticles(db, { q: "zone-3" })).rows[0];
    await blog.publish(db, A, third.id, third.version);
    expect((await blog.publicTag(db, "free-zones"))?.articles).toBe(3);
    const s = await blog.search(db, "free zones jurisdiction");
    expect(s.total).toBe(3);
    expect((await blog.search(db, "zzqqxx")).total).toBe(0);
    const page = await blog.publicArticle(db, "zone-2");
    expect(page?.previous?.slug).toBe("zone-1");
    expect(page?.next?.slug).toBe("zone-3");
    expect(page?.related.length).toBe(2);
  });
});
