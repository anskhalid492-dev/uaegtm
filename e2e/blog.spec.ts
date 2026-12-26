import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminSignIn, WCAG } from "./helpers";

// Blog and its CMS (C-141): the empty Blog, the admin writing an article (autosave, image upload, preview,
// publish), the public pages it produces (home, topic, search, article with TOC, metadata and structured data),
// a renamed article redirecting, version conflicts refused, scheduling, unpublishing and deleting.
const axe = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const fits = async (page: Page) => {
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 900 });
};
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAKAAAABkCAIAAACO1KzYAAAAsklEQVR42u3RAQkAAAgEsQ9jCyPYv481RAaX4Jaa1uNiAWABFmABFmABFmDAAizAAizAAizAgAVYgAVYgAVYgAUYsAALsAALsAALMGABFmABFmABFmDAAizAAizAAizAAgxYgAVYgAVYgAUYsAALsAALsAALMGAXAAuwAAuwAAuwAAMWYAEWYAEWYAEGLMACLMACLMACLMCABViABViABViAAQuwAAuwAAuwAAMWYAHWvRaT7INoxfzpdQAAAABJRU5ErkJggg==", "base64");
const api = (page: Page, body: Record<string, unknown>) => page.request.post("/api/admin/blog", { data: body, headers: { origin: new URL(page.url()).origin } });

test("empty Blog says so honestly and stays out of search engines", async ({ page }) => {
  await page.goto("/blog");
  await expect(page.locator("h1")).toHaveText("Ideas for finding your next opportunity in the UAE");
  await expect(page.getByRole("heading", { name: "The first articles are on their way" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect(await (await page.request.get("/sitemap.xml")).text()).not.toContain("/blog");
  expect((await page.request.get("/blog/no-such-article")).status()).toBe(404);
  await axe(page);
  await fits(page);
});

test("admin writes, previews and publishes an article; readers get the full article page", async ({ page }) => {
  await adminSignIn(page);
  await page.goto("/admin/blog");
  await expect(page.getByRole("heading", { name: "Blog", level: 1 })).toBeVisible();
  await expect(page.getByText("Newsletter: not set up")).toBeVisible();
  await axe(page);

  // Upload a cover image (sniffed, size read from the file).
  await page.goto("/admin/blog/media");
  await page.locator('input[type="file"]').first().setInputFiles({ name: "Dubai skyline.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByText("Dubai-skyline.png")).toBeVisible();
  await page.getByRole("button", { name: /Dubai-skyline\.png/ }).click();
  await page.getByLabel("Alt text").fill("Olive Forest test image");
  await page.getByRole("button", { name: "Save details" }).click();
  await expect(page.getByText("Image details saved.")).toBeVisible();
  // SVG is refused.
  const svg = await page.request.post("/api/admin/blog/media", { multipart: { file: { name: "x.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>") } }, headers: { origin: new URL(page.url()).origin } });
  expect(svg.status()).toBe(415);

  await page.goto("/admin/blog/articles");
  await page.getByRole("button", { name: "New article" }).click();
  await expect(page).toHaveURL(/\/admin\/blog\/articles\/[^/]+$/);
  const id = page.url().split("/").pop()!;
  await page.getByLabel("Title", { exact: true }).fill("Zebra free zone prospecting notes");
  await page.getByLabel("Excerpt").fill("How free zone and mainland companies differ when you build a UAE target list, and what that means for your filters.");
  await page.getByLabel("Article text").fill("## Why the licence matters\n\nFree zones have their own authorities. See [pricing](/pricing).\n\n### A detail\n\n> Pick the market before the list.\n> — A sales lead\n\n## What to do next\n\n- Filter by emirate\n- Then by industry\n\n:::cta b2b");
  await page.getByLabel("Topic").selectOption({ label: "Sales & Prospecting" });
  await page.getByRole("button", { name: "Choose image" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /Dubai-skyline\.png/ }).click();
  // Autosave: no manual save needed.
  await expect(page.getByRole("status").filter({ hasText: /^Saved/ })).toBeVisible({ timeout: 15_000 });
  expect((await page.request.get("/blog/zebra-free-zone-prospecting-notes")).status()).toBe(404);

  // A stale editor can't overwrite newer work.
  const stale = await api(page, { op: "autosave", id, version: 1, content: { title: "Overwritten" } });
  expect(stale.status()).toBe(409);

  // The live preview uses the public renderer; the framed preview is allowed from the same origin only.
  await page.getByRole("button", { name: "split" }).click();
  await expect(page.getByRole("heading", { name: "Why the licence matters" }).first()).toBeVisible();
  const prev = await page.request.get(`/admin/blog-preview/${id}`);
  expect(prev.status()).toBe(200);
  expect(prev.headers()["x-frame-options"]).toBe("SAMEORIGIN");
  await axe(page);

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText("Published.").first()).toBeVisible();
  await page.waitForLoadState("networkidle");

  // The public article.
  await page.goto("/blog/zebra-free-zone-prospecting-notes");
  await expect(page.locator("h1")).toHaveText("Zebra free zone prospecting notes");
  await expect(page.getByRole("navigation", { name: "In this article" })).toContainText("Why the licence matters");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/blog\/zebra-free-zone-prospecting-notes$/);
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
  const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
  expect(ld).toContain('"BlogPosting"');
  expect(ld).toContain('"BreadcrumbList"');
  expect(ld).not.toMatch(/Review|AggregateRating/);
  const img = page.locator("article header img").first();
  await expect(img).toHaveAttribute("width", "160");
  await expect(img).toHaveAttribute("alt", "Olive Forest test image");
  expect((await page.request.get((await img.getAttribute("src"))!)).headers()["content-type"]).toBe("image/png");
  await expect(page.getByRole("complementary", { name: "From UAEGTM" }).first()).toContainText("Explore the B2B Database");
  await axe(page);
  await fits(page);
  if (process.env.E2E_SCREENSHOTS) {
    await page.screenshot({ path: "test-results/blog-article.png", fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: "test-results/blog-article-phone.png", fullPage: true });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(`/admin/blog/articles/${id}`);
    await page.screenshot({ path: "test-results/blog-editor.png", fullPage: true });
    await page.goto("/blog/zebra-free-zone-prospecting-notes");
  }

  // Home, topic, search and sitemap pick it up.
  await page.goto("/blog");
  await expect(page.getByRole("region", { name: "Featured article" })).toContainText("Zebra free zone prospecting notes");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await axe(page);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/blog-home.png", fullPage: true });
  await page.getByRole("navigation", { name: "Topics" }).getByRole("link", { name: "Sales & Prospecting" }).click();
  await expect(page).toHaveURL(/\/blog\/category\/sales-prospecting$/);
  await expect(page.locator("h1")).toHaveText("Sales & Prospecting");
  await axe(page);
  await page.goto("/blog/search?q=licence");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator("mark").first()).toBeVisible();
  await page.goto("/blog/search?q=zzqqxx");
  await expect(page.getByRole("heading", { name: "No articles match that search" })).toBeVisible();
  const xml = await (await page.request.get("/sitemap.xml")).text();
  expect(xml).toContain("/blog/zebra-free-zone-prospecting-notes");
  expect(xml).toContain("/blog/category/sales-prospecting");
  expect(await (await page.request.get("/blog/feed.xml")).text()).toContain("Zebra free zone prospecting notes");

  // Renaming a published article: edits stay private until published, then the old address redirects once.
  await page.goto(`/admin/blog/articles/${id}`);
  await page.locator("#b-slug").fill("zebra-prospecting-notes");
  await expect(page.getByText("will redirect to the new one")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: /^Saved/ })).toBeVisible({ timeout: 15_000 });
  expect((await page.request.get("/blog/zebra-free-zone-prospecting-notes")).status()).toBe(200);
  await page.getByRole("button", { name: "Publish changes" }).click();
  await expect(page.getByText("Changes published.").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  const moved = await page.request.get("/blog/zebra-free-zone-prospecting-notes", { maxRedirects: 0 });
  expect(moved.status()).toBe(308);
  expect(moved.headers().location).toMatch(/\/blog\/zebra-prospecting-notes$/);

  // Unpublish: gone from the site at once; then delete (typed slug).
  await page.getByRole("button", { name: "More article actions" }).click();
  await page.getByRole("menuitem", { name: "Unpublish" }).click();
  await expect(page.getByText("Unpublished: the page is no longer public.").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect((await page.request.get("/blog/zebra-prospecting-notes")).status()).toBe(404);
  expect((await page.request.get("/blog/zebra-free-zone-prospecting-notes", { maxRedirects: 0 })).status()).toBe(404);
  await page.getByRole("button", { name: "More article actions" }).click();
  await page.getByRole("menuitem", { name: "Delete…" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill("zebra-prospecting-notes");
  await dialog.getByRole("button", { name: "Delete article" }).click();
  await expect(page).toHaveURL(/\/admin\/blog\/articles$/);
});

test("scheduling is done by the server, and admin pages are protected", async ({ page }) => {
  // No admin session: the API refuses.
  await page.goto("/blog");
  expect((await api(page, { op: "create" })).status()).toBe(403);
  expect(await (await page.request.get("/admin/blog-preview/anything")).text()).not.toContain("Preview of the");

  await adminSignIn(page);
  await page.goto("/admin/blog/articles");
  const r = await api(page, { op: "create", content: { title: "Zebra scheduled note", excerpt: "A scheduled test article.", body: "## One\n\nText.\n\n## Two\n\nMore.", categoryId: "bcat-guides" } });
  const { id } = (await r.json()) as { id: string };
  expect(await (await api(page, { op: "schedule", id, version: 1, at: new Date(Date.now() - 60_000).toISOString() })).json()).toMatchObject({ error: /future|minute/ });
  const ok = await api(page, { op: "schedule", id, version: 1, at: new Date(Date.now() + 3 * 86_400_000).toISOString() });
  expect(ok.status()).toBe(200);
  expect((await page.request.get("/blog/zebra-scheduled-note")).status()).toBe(404);
  await page.goto("/admin/blog/articles?status=scheduled");
  await expect(page.getByRole("link", { name: "Zebra scheduled note" })).toBeVisible();
  await axe(page);
  // Clean up: back to draft, archive, delete.
  await api(page, { op: "move", id, version: 2, kind: "draft" });
  await api(page, { op: "delete", id, confirm: "zebra-scheduled-note" });

  for (const sub of ["categories", "tags", "authors", "media", "seo", "settings"]) {
    await page.goto(`/admin/blog/${sub}`);
    await expect(page.getByRole("navigation", { name: "Blog sections" })).toBeVisible();
    await axe(page);
  }
});
