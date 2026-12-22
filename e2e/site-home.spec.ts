import { copyFor } from "../src/lib/marketing/inventory";
import { LIVE_PATHS } from "../src/lib/marketing/site-map";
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
  expect(await page.getByText("Sample data", { exact: true }).count()).toBeGreaterThanOrEqual(6);
  // Pay as you go, never "ready-made" (founder, 2026-12-22).
  expect(await page.locator("body").innerText()).not.toMatch(/ready[- ]made/i);
  // Habibi is a preview: every action opens sign-in.
  for (const h of await page.getByRole("complementary", { name: "Habibi" }).locator("a").evaluateAll((as) => as.map((a) => a.getAttribute("href")))) expect(h).toBe("/sign-in");

  // Every link: an anchor on this page, the contact address, sign-in or an app route.
  const hrefs = await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
  for (const h of hrefs) {
    if (h.startsWith("#")) expect(await page.locator(`[id="${h.slice(1)}"]`).count(), h).toBe(1);
    else if (LIVE_PATHS.includes(h)) expect((await page.request.get(h)).status(), h).toBe(200);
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

test("homepage: FAQ opens, the industry/emirate picker opens the real search, menus work", async ({ page }) => {
  await page.goto("/");
  await page.locator("#faq summary", { hasText: "Does UAEGTM require a subscription?" }).click();
  await expect(page.getByText("No. Credits come in one-time packages")).toBeVisible();

  // Picker: one industry, any emirates; the button carries both to the company search.
  const picker = page.locator("#emirates");
  await picker.getByRole("button", { name: "Healthcare" }).click();
  await expect(picker.getByRole("button", { name: "Healthcare" })).toHaveAttribute("aria-pressed", "true");
  await picker.getByRole("button", { name: "Sharjah" }).click();
  await expect(picker.getByText("Healthcare companies in Dubai, Sharjah")).toBeVisible();
  await expect(picker.getByRole("link", { name: "See matching companies" })).toHaveAttribute("href", "/app/companies?q=healthcare&emirate=AE-DU%2CAE-SH");

  await page.getByRole("button", { name: "Resources" }).click();
  await page.getByRole("banner").getByRole("link", { name: /Use cases/ }).click();
  await expect(page).toHaveURL(/#teams$/);
});

test("homepage: the How it works line draws as you scroll and lights each step", async ({ page, browser }) => {
  // Reduced motion (this suite's default): the whole line and every step show at once.
  await page.goto("/");
  await expect(page.locator("#how [data-dot][data-on=true]")).toHaveCount(5);
  const ctx = await browser.newContext({ reducedMotion: "no-preference" });
  page = await ctx.newPage();
  await page.goto("/");
  const dots = page.locator("#how [data-dot]");
  await expect(dots).toHaveCount(5);
  await expect(dots.first()).toHaveAttribute("data-on", "false");
  await dots.nth(1).scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 200);
  await expect(dots.first()).toHaveAttribute("data-on", "true");
  await expect(dots.last()).toHaveAttribute("data-on", "false");
  await page.getByRole("link", { name: "Start your list" }).last().scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, 400);
  await expect(dots.last()).toHaveAttribute("data-on", "true");
  await ctx.close();
});

test("homepage on a phone: drawer menu, no sideways scrolling", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await expect(drawer).toBeVisible();
  await drawer.getByText("Industries").click();
  await expect(drawer.getByRole("link", { name: "Logistics" })).toBeVisible();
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
