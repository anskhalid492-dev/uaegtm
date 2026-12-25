import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { adminSignIn, WCAG } from "./helpers";

// Help Center (founder brief, 2026-12-25): public home, search, categories and articles from the seed content,
// the old FAQ addresses redirecting, votes counted once, and the admin CMS creating, publishing and removing an
// article. Every page is checked with axe and at phone width.
const axe = async (page: import("@playwright/test").Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const fits = async (page: import("@playwright/test").Page) => {
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.setViewportSize({ width: 1280, height: 900 });
};

test("public Help Center: home, search, category and article", async ({ page }) => {
  await page.goto("/help");
  await expect(page.locator("h1")).toHaveText("Help Center");
  await expect(page).toHaveTitle("UAEGTM Help Center: Guides and Answers | UAEGTM");
  await expect(page.getByRole("link", { name: /Getting Started/ }).first()).toBeVisible();
  await axe(page);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/help-home.png", fullPage: true });
  await fits(page);

  // Suggestions while typing, then the full results page (never indexed).
  const box = page.getByRole("combobox", { name: "Search the Help Center" });
  await box.fill("workspace");
  await expect(page.getByRole("listbox", { name: "Suggested articles" })).toBeVisible();
  await box.press("Enter");
  await expect(page).toHaveURL(/\/help\/search\?q=workspace/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator("mark").first()).toBeVisible();
  await axe(page);
  await page.goto("/help/search?q=zzqqxx");
  await expect(page.getByRole("heading", { name: "No articles match that search" })).toBeVisible();

  await page.goto("/help/categories/getting-started");
  await expect(page.locator("h1")).toHaveText("Getting Started");
  await page.getByRole("link", { name: /What Is UAEGTM\?/ }).first().click();
  await expect(page).toHaveURL(/\/help\/articles\/what-is-uaegtm$/);
  await expect(page.locator("h1")).toHaveText("What Is UAEGTM?");
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.some((x) => x.includes('"Article"'))).toBe(true);
  expect(ld.some((x) => x.includes('"BreadcrumbList"'))).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/help\/articles\/what-is-uaegtm$/);
  await axe(page);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/help-article.png", fullPage: true });
  await fits(page);

  // One vote per visitor per day: the second is accepted but not counted.
  await page.getByRole("button", { name: "Yes" }).click();
  await expect(page.getByText("Thanks for telling us.")).toBeVisible();
  const again = await page.request.post("/api/help", { data: { action: "vote", slug: "what-is-uaegtm", helpful: false }, headers: { origin: new URL(page.url()).origin } });
  expect(await again.json()).toEqual({ ok: true, counted: false });
  // Cross-site posts are refused.
  expect((await page.request.post("/api/help", { data: { action: "vote", slug: "what-is-uaegtm", helpful: true }, headers: { origin: "https://evil.example" } })).status()).toBe(403);

  // Drafts and unknown slugs are 404; the old FAQ addresses move to /help permanently.
  expect((await page.request.get("/help/articles/no-such-article")).status()).toBe(404);
  for (const old of ["/faq", "/faqs"]) {
    const r = await page.request.get(old, { maxRedirects: 0 });
    expect(r.status(), old).toBe(308);
    expect(r.headers().location).toMatch(/\/help$/);
  }
  // The sitemap lists published articles.
  expect(await (await page.request.get("/sitemap.xml")).text()).toContain("/help/articles/what-is-uaegtm");
});

test("admin Help Center: create, preview, publish, revise, unpublish and delete", async ({ page }) => {
  await adminSignIn(page);
  await page.goto("/admin/help");
  await expect(page.getByRole("heading", { name: "Help Center", level: 1 })).toBeVisible();
  await axe(page);

  await page.getByRole("link", { name: "New article" }).click();
  await page.getByRole("textbox", { name: "Title", exact: true }).fill("Zebra test article");
  await page.getByLabel("Category").selectOption({ label: "Getting Started" });
  await page.getByLabel(/Short description/).fill("A test article for the admin flow.");
  await page.getByLabel("Article content").fill("## First\n\nSome **bold** text.\n\n> [!TIP] A tip.\n\n## Second\n\n- one\n- two");
  await page.getByRole("tab", { name: "Preview" }).click();
  await expect(page.getByRole("heading", { name: "First" })).toBeVisible();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(page).toHaveURL(/\/admin\/help\/articles\/[^/]+$/);

  // Not public until published.
  expect((await page.request.get("/help/articles/zebra-test-article")).status()).toBe(404);
  await page.getByRole("button", { name: "Save and publish" }).click();
  await expect(page.getByText("Published.").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect((await page.request.get("/help/articles/zebra-test-article")).status()).toBe(200);

  // Revisions are kept and can be compared.
  await page.getByLabel("Article content").fill("## First\n\nChanged text.\n\n## Second\n\nMore.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Saved.").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  // Created, saved on publish, saved again: three revisions, two "previous" comparisons.
  await expect(page.getByRole("button", { name: "Compare with previous" })).toHaveCount(2);
  await page.getByRole("button", { name: "Compare with previous" }).first().click();
  await expect(page.getByLabel("Differences")).toContainText("Changed text.");

  await page.getByRole("button", { name: "Unpublish" }).click();
  await expect(page.getByText("Unpublished.").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect((await page.request.get("/help/articles/zebra-test-article")).status()).toBe(404);

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill("zebra-test-article");
  await dialog.getByRole("button", { name: "Delete for good" }).click();
  await expect(page).toHaveURL(/\/admin\/help$/);

  for (const sub of ["categories", "feedback", "settings"]) {
    await page.goto(`/admin/help/${sub}`);
    await expect(page.getByRole("heading", { name: "Help Center", level: 1 })).toBeVisible();
    await axe(page);
  }
});

test("every published category opens and a sample of articles resolve with their links", async ({ page }) => {
  // content.test.ts checks every article's links against the written articles; here the live pages.
  const xml = await (await page.request.get("/sitemap.xml")).text();
  const paths = [...xml.matchAll(/<loc>https:\/\/uaegtm\.com(\/help\/[^<]+)<\/loc>/g)].map((m) => m[1]);
  const articles = paths.filter((p) => p.startsWith("/help/articles/"));
  expect(articles.length).toBe(80);
  const sample = [...paths.filter((p) => p.startsWith("/help/categories/")), ...articles.filter((_, i) => i % 8 === 0)];
  const links = new Set<string>();
  for (const p of sample) {
    const r = await page.request.get(p);
    expect(r.status(), p).toBe(200);
    for (const m of (await r.text()).matchAll(/href="(\/help\/(?:articles|categories)\/[a-z0-9-]+)"/g)) links.add(m[1]);
  }
  for (const h of links) expect(paths, h).toContain(h);
});
