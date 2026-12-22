import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { WCAG } from "./helpers";

// Public homepage (C-97): accessible, one H1, honest sample labels, and every link goes somewhere real.

test("homepage: one H1, metadata, accessible, and links only to real places", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("UAEGTM | UAE Business Intelligence & B2B Data Platform");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toContainText("Buy the UAE business data you need.");
  expect(await page.locator('link[rel="canonical"]').getAttribute("href")).toBe("https://uaegtm.com");
  expect(await page.locator('meta[property="og:title"]').getAttribute("content")).toContain("UAEGTM");

  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

  // Product previews are labelled as samples; no live counts.
  await expect(page.getByText("Sample data", { exact: true })).toHaveCount(1);
  // Habibi is a preview: every action opens sign-in.
  for (const h of await page.getByRole("complementary", { name: "Habibi" }).locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")))) expect(h).toBe("/sign-in");

  // Every link: an anchor on this page, the contact address, sign-in or an app route.
  const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
  for (const h of hrefs) {
    if (h.startsWith("#")) expect(await page.locator(`[id="${h.slice(1)}"]`).count(), h).toBe(1);
    else expect(h, h).toMatch(/^(mailto:[^@]+@[^@]+$|\/sign-in$|\/app(\/[a-z-]+)?(\?.*)?$)/);
  }

  // App routes linked from the homepage exist (they send signed-out visitors to sign-in).
  for (const path of ["/app/companies", "/app/people", "/app/search", "/sign-in"]) {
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

test("homepage: FAQ opens, hero search and the industry/emirate picker open the real search, menus work", async ({ page }) => {
  await page.goto("/");
  await page.locator("#faq summary", { hasText: "Does UAEGTM require a subscription?" }).click();
  await expect(page.getByText("No. Credits come in one-time packages")).toBeVisible();

  // Hero search submits to the app's local business search.
  await page.getByLabel("Search UAE businesses").fill("dental clinic");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/sign-in$|\/app\/search\?q=dental\+clinic$/);
  await page.goto("/");

  // Picker: one industry, any emirates; the button carries both to the company search.
  const picker = page.locator("#target");
  await picker.getByRole("button", { name: "Healthcare" }).click();
  await expect(picker.getByRole("button", { name: "Healthcare" })).toHaveAttribute("aria-pressed", "true");
  await picker.getByRole("button", { name: "Sharjah" }).click();
  await expect(picker.getByText("Healthcare companies in Dubai, Sharjah")).toBeVisible();
  await expect(picker.getByRole("link", { name: "See matching companies" })).toHaveAttribute("href", "/app/companies?q=healthcare&emirate=AE-DU%2CAE-SH");

  await page.getByRole("button", { name: "Resources" }).click();
  await page.getByRole("banner").getByRole("link", { name: /What you get/ }).click();
  await expect(page).toHaveURL(/#included$/);
});

test("homepage on a phone: drawer menu, no sideways scrolling", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await expect(drawer).toBeVisible();
  await drawer.getByText("Locations").click();
  await expect(drawer.getByRole("link", { name: "Fujairah" })).toBeVisible();
  await drawer.getByRole("link", { name: "Pricing" }).click();
  await expect(drawer).toBeHidden();
  await expect(page).toHaveURL(/#pricing$/);
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  if (process.env.E2E_SCREENSHOTS) {
    await page.goto("/");
    await page.screenshot({ path: "test-results/site-home-mobile.png", fullPage: true });
  }
  await ctx.close();
});
