import { copyFor } from "../src/lib/marketing/inventory";
import { WALKTHROUGH } from "../src/lib/marketing/home";
import { LEGAL_PAGES } from "../src/lib/legal/pages";
import { LIVE_PATHS as SITEMAP_PATHS } from "../src/lib/marketing/site-map";

// Pages a link may point to: everything in the sitemap, plus the legal pages (kept out of it until legal review, C-138).
const LIVE_PATHS = [...SITEMAP_PATHS, ...LEGAL_PAGES.map((p) => p.path)];
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { WCAG } from "./helpers";

// Public homepage (C-97): accessible, one H1, honest sample labels, and every link goes somewhere real.

test("homepage: one H1, metadata, accessible, and links only to real places", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(copyFor("home").seoTitle);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", copyFor("home").meta);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toContainText("The UAE is your market.");
  expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe("https://uaegtm.com");
  expect(await page.locator('meta[property="og:title"]').getAttribute("content")).toContain("UAEGTM");

  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

  // Product previews are labelled as samples; no live counts.
  expect(await page.getByText(/^(Sample data|Demonstration data)$/).count()).toBeGreaterThanOrEqual(5);
  // Pay as you go, never "ready-made" (founder, 2026-12-22).
  expect(await page.locator("body").innerText()).not.toMatch(/ready[- ]made/i);
  // Habibi is a preview: every action opens sign-in.
  for (const h of await page.getByRole("complementary", { name: "Habibi" }).locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")))) expect(h).toBe("/sign-in");

  // Every link: an anchor on this page, the contact address, sign-in or an app route.
  const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
  for (const h of hrefs) {
    if (h.startsWith("#")) expect(await page.locator(`[id="${h.slice(1)}"]`).count(), h).toBe(1);
    else if (LIVE_PATHS.includes(h.split("#")[0]) || h.startsWith("/help/articles/")) expect((await page.request.get(h.split("#")[0])).status(), h).toBe(200);
    else expect(h, h).toMatch(/^(mailto:[^@]+@[^@]+$|\/sign-(in|up)$|\/app(\/[a-z-]+)?(\?.*)?$)/);
  }

  // App routes linked from the homepage exist (they send signed-out visitors to sign-in).
  for (const path of ["/app/companies", "/app/people", "/app/search", "/sign-in", "/sign-up"]) {
    const r = await page.request.get(path);
    expect(r.status(), path).toBe(200);
  }

  // Pricing is information only: no checkout from the homepage.
  const pricing = page.locator("#pricing");
  await expect(pricing).toContainText("AED 99");
  await expect(pricing).toContainText("20,000 credits");
  await expect(pricing).toContainText("checkout isn't open yet");
  await expect(pricing.getByRole("button")).toHaveCount(0);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/site-home-desktop.png", fullPage: true });
});

test("homepage: Help Center guides, the industry/emirate picker opens the real search, menus work", async ({ page }) => {
  await page.goto("/");
  // The old FAQ moved to the Help Center (founder, 2026-12-25).
  await expect(page.locator("#faq")).toHaveCount(0);
  await expect(page.locator("#help").getByRole("link", { name: /What is UAEGTM\?/ })).toHaveAttribute("href", "/help/articles/what-is-uaegtm");

  // Picker: one industry, any emirates; the button carries both to the company search.
  const picker = page.locator("#emirates");
  await picker.getByRole("button", { name: "Healthcare" }).click();
  await expect(picker.getByRole("button", { name: "Healthcare" })).toHaveAttribute("aria-pressed", "true");
  await picker.getByRole("button", { name: "Sharjah" }).click();
  await expect(picker.getByText("Healthcare companies in Dubai, Sharjah")).toBeVisible();
  await expect(picker.getByRole("link", { name: "See matching companies" })).toHaveAttribute("href", "/app/companies?q=healthcare&emirate=AE-DU%2CAE-SH");

  await page.getByRole("button", { name: "Resources" }).click();
  await page.getByRole("banner").getByRole("link", { name: /Use cases/ }).click();
  await expect(page).toHaveURL(/\/use-cases$/);
});

test("homepage: How UAEGTM works walks through four stages on real screens, with no prices and a closing call to action", async ({ page }) => {
  await page.goto("/");
  const how = page.locator("#how");
  await expect(how.getByRole("heading", { level: 2 })).toHaveText("Know who to target. Know where to start.");
  for (const s of WALKTHROUGH) {
    await expect(how.getByRole("heading", { level: 3, name: s.title })).toBeVisible();
    await expect(how.getByRole("link", { name: s.link.label }).first()).toBeVisible();
    await expect(page.locator(`#step-${s.n}`)).toHaveCount(1);
  }
  await how.getByRole("navigation").or(how.getByRole("list", { name: "The four stages" })).getByRole("link", { name: /Spot the openings/ }).click();
  await expect(page).toHaveURL(/#step-03$/);
  await expect(how).toContainText("not proof the business needs one");
  // Every screen is a real image that loaded, with alt text.
  for (const img of await how.locator("img").all()) {
    await img.scrollIntoViewIfNeeded();
    if (!(await img.isVisible())) continue;
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    expect((await img.getAttribute("alt"))!.length).toBeGreaterThan(20);
  }
  expect(await how.textContent()).not.toMatch(/\d+\s*credits?\b/i);
  await expect(how.getByRole("link", { name: "Explore UAEGTM" })).toHaveAttribute("href", "/sign-up");
  await expect(how.getByRole("link", { name: "Explore the Database" })).toHaveAttribute("href", "/uae-b2b-database");
  await expect(how.getByRole("link", { name: "Restaurants in Dubai" })).toHaveAttribute("href", /\/app\/search\?q=restaurant&emirate=AE-DU$/);
  if (process.env.E2E_SCREENSHOTS) await how.screenshot({ path: "test-results/site-home-how.png" });
});

test("homepage on a phone: drawer menu, no sideways scrolling", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await expect(drawer).toBeVisible();
  await drawer.getByText("Industries", { exact: true }).click();
  await expect(drawer.getByRole("link", { name: "Logistics" })).toBeVisible();
  await drawer.getByRole("link", { name: "Pricing" }).click();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/\/pricing$/);
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  if (process.env.E2E_SCREENSHOTS) {
    await page.goto("/");
    await page.screenshot({ path: "test-results/site-home-mobile.png", fullPage: true });
  }
  await ctx.close();
});

test("/how-it-works: its own page with the four stages, free vs credits, FAQs, structured data, accessible on every size", async ({ page }) => {
  await page.goto("/how-it-works");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText("How UAEGTM turns a UAE market into a working list.");
  await expect(page).toHaveTitle("How UAEGTM Works: From UAE Market to Prospect List | UAEGTM");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/how-it-works$/);
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.map((j) => JSON.parse(j)["@type"]).sort()).toEqual(["BreadcrumbList", "FAQPage"]);
  for (const s of WALKTHROUGH) await expect(page.getByRole("heading", { level: 3, name: s.title })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Uses credits" })).toBeVisible();
  expect(await page.locator("main").textContent()).not.toMatch(/\d+\s*credits?\b/i);
  await page.getByRole("link", { name: "See the four stages" }).click();
  await expect(page).toHaveURL(/#how$/);
  const hrefs = [...new Set(await page.locator('main a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!.split("#")[0].split("?")[0]).filter(Boolean)))];
  for (const h of hrefs) expect((await page.request.get(h)).status(), h).toBeLessThan(400);
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await expect(page.locator("footer").getByRole("link", { name: "How it works" })).toHaveAttribute("href", "/how-it-works");
  expect(await (await page.request.get("/sitemap.xml")).text()).toContain("/how-it-works</loc>");
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/how-page.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/how-it-works");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
