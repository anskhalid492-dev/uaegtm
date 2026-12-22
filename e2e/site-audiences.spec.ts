import { INDUSTRY_CONTENT } from "../src/lib/marketing/industries";
import { copyFor } from "../src/lib/marketing/inventory";
import { LOCATION_CONTENT } from "../src/lib/marketing/locations";
import { PROFESSIONAL_CONTENT } from "../src/lib/marketing/professionals";
import { LIVE_PATHS } from "../src/lib/marketing/site-map";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { WCAG } from "./helpers";

// Industry and professional landing pages (C-105 phases 2-3): every page checked like the product pages.
const pages = [...INDUSTRY_CONTENT, ...PROFESSIONAL_CONTENT, ...LOCATION_CONTENT].map((c) => ({ key: c.key, name: c.name }));
const seen = new Map<string, number>();

async function linksAreReal(page: Page) {
  const hrefs = [...new Set(await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? "")))];
  for (const h of hrefs) {
    if (h.startsWith("#")) expect(await page.locator(`[id="${h.slice(1)}"]`).count(), h).toBe(1);
    else if (h.startsWith("/#")) expect(["how", "teams", "faq", "pricing", "emirates"], h).toContain(h.slice(2));
    else if (LIVE_PATHS.includes(h)) {
      if (!seen.has(h)) seen.set(h, (await page.request.get(h)).status());
      expect(seen.get(h), h).toBe(200);
    } else expect(h, h).toMatch(/^(mailto:[^@]+@[^@]+$|\/sign-(in|up)$|\/app(\/[a-z-]+)?(\?.*)?$)/);
  }
}

for (const p of pages) {
  const copy = copyFor(p.key);
  test(`${copy.path}: metadata, one H1, structured data, demo label, accessible, real links`, async ({ page }) => {
    const res = await page.goto(copy.path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(copy.seoTitle);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", copy.meta);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://uaegtm.com${copy.path}`);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(copy.h1);
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText(p.name);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.map((j) => JSON.parse(j)["@type"]).sort()).toEqual(["BreadcrumbList", "FAQPage"]);
    await expect(page.getByText("Demonstration data").first()).toBeVisible();
    const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    await linksAreReal(page);
    if (process.env.E2E_SCREENSHOTS && ["real-estate", "ceos", "sharjah"].includes(p.key)) await page.screenshot({ path: `test-results/audience-${p.key}.png`, fullPage: true });
  });
}

test("unknown industry or role addresses are 404s", async ({ page }) => {
  expect((await page.request.get("/industries/not-a-sector")).status()).toBe(404);
  expect((await page.request.get("/professionals/astronauts")).status()).toBe(404);
  expect((await page.request.get("/uae/muscat")).status()).toBe(404);
});

test("landing pages fit a phone; menus reach industries, professionals and emirates", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/industries/real-estate", "/industries/financial-services", "/professionals/business-development-directors", "/professionals/ceos", "/uae/ras-al-khaimah", "/uae/dubai"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
  }
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/audience-dubai-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await drawer.getByText("Industries", { exact: true }).click();
  await expect(drawer.getByRole("link", { name: "Construction", exact: true })).toHaveAttribute("href", "/industries/construction");
  await drawer.getByText("Professionals", { exact: true }).click();
  await expect(drawer.getByRole("link", { name: "HR Directors", exact: true })).toHaveAttribute("href", "/professionals/hr-directors");
  await drawer.getByText("Locations", { exact: true }).click();
  await expect(drawer.getByRole("link", { name: "Umm Al Quwain", exact: true })).toHaveAttribute("href", "/uae/umm-al-quwain");
});

test("sitemap lists every industry, professional and emirate page", async ({ page }) => {
  const xml = await (await page.request.get("/sitemap.xml")).text();
  for (const p of pages) expect(xml).toContain(`https://uaegtm.com${copyFor(p.key).path}`);
});
