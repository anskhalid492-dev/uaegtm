import { readFile } from "node:fs/promises";
import { FUNNELS } from "../src/lib/marketing/funnel";
import { copyFor } from "../src/lib/marketing/inventory";
import { PRODUCTS } from "../src/lib/marketing/products";
import { LEGAL_PAGES } from "../src/lib/legal/pages";
import { LIVE_PATHS as SITEMAP_PATHS } from "../src/lib/marketing/site-map";

// Pages a link may point to: everything in the sitemap, plus the legal pages (kept out of it until legal review, C-138).
const LIVE_PATHS = [...SITEMAP_PATHS, ...LEGAL_PAGES.map((p) => p.path)];
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { WCAG } from "./helpers";

// Core product landing pages (C-105): metadata from the inventory, one H1, structured data, labelled samples,
// accessible, every link real, and no sideways scrolling on a phone.
for (const c of PRODUCTS) {
  const copy = copyFor(c.key);

  test(`${copy.path}: metadata, one H1, structured data, demo label, accessible, real links`, async ({ page }) => {
    const res = await page.goto(copy.path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(copy.seoTitle);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", copy.meta);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://uaegtm.com${copy.path}`);
    await expect(page.locator("h1")).toHaveCount(1);
    expect((await page.locator("h1").textContent())?.replace(/\u2011/g, "-")).toBe(copy.h1);
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText(c.crumb);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.map((j) => JSON.parse(j)["@type"]).sort()).toEqual(["BreadcrumbList", "FAQPage"]);
    await expect(page.getByText("Demonstration data").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Explore the (data|Database)/ }).first()).toHaveAttribute("href", "/sign-up");

    const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

    // Every link: a section of this page, a homepage section, a live site page, contact, sign-in/up or an app route.
    const hrefs = [...new Set(await page.locator("a[href]").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? "")))];
    for (const h of hrefs) {
      if (h.startsWith("#")) expect(await page.locator(`[id="${h.slice(1)}"]`).count(), h).toBe(1);
      else if (h.startsWith("/#")) expect(["how", "teams", "help", "pricing", "emirates"], h).toContain(h.slice(2));
      else if (LIVE_PATHS.includes(h)) expect((await page.request.get(h)).status(), h).toBe(200);
      else expect(h, h).toMatch(/^(data:text\/csv;|mailto:[^@?]+@[^@?]+(\?subject=[^&]+)?$|\/sign-(in|up)$|\/app(\/[a-z-]+)?(\?.*)?$)/);
    }
    if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/product-${c.key}.png`, fullPage: true });
  });
}

test("product pages on a phone: no sideways scrolling, menu reaches every product page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const c of PRODUCTS) {
    await page.goto(copyFor(c.key).path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), c.key).toBeLessThanOrEqual(0);
  }
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/product-people-mobile.png", fullPage: true });
  await page.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await drawer.getByText("Platform", { exact: true }).click();
  for (const c of PRODUCTS) await expect(drawer.getByRole("link", { name: c.crumb, exact: true })).toHaveAttribute("href", copyFor(c.key).path);
});

test("sitemap lists the live product pages", async ({ page }) => {
  const xml = await (await page.request.get("/sitemap.xml")).text();
  for (const c of PRODUCTS) expect(xml).toContain(`https://uaegtm.com${copyFor(c.key).path}`);
});

// Product pages in the homepage style (C-106/C-107): eight sections, the step-through search, the sample
// download and the phone layout, for every page with funnel content.
for (const f of FUNNELS) {
  const copy = copyFor(f.key);
  test(`${copy.path}: eight sections, demo steps, sample CSV, phone layout`, async ({ page }) => {
    await page.goto(copy.path);
    const main = page.getByRole("main");
    await expect(main.getByRole("heading", { level: 2 })).toHaveCount(7);
    for (const t of [f.get.title, f.demo.title, f.audiences.title, f.final.title]) await expect(main.getByRole("heading", { level: 2, name: t })).toBeVisible();
    const step = f.demo.steps[2];
    await page.getByRole("button", { name: new RegExp(step.label) }).click();
    await expect(page.getByText(`Step 3: ${step.label}`)).toBeVisible();
    const dl = page.waitForEvent("download");
    await page.getByRole("link", { name: "Download sample CSV" }).click();
    const file = await dl;
    expect(file.suggestedFilename()).toBe(f.preview.csvName);
    const csv = await readFile((await file.path())!, "utf8");
    expect(csv).toContain("FICTIONAL DEMONSTRATION DATA");
    expect(csv).not.toMatch(/@/);
    await expect(page.getByRole("link", { name: "Request a Sample" })).toHaveAttribute("href", /^mailto:.+\?subject=Sample%20request/);
    await expect(page.getByText(/AED \d/)).toHaveCount(0);
    if (process.env.E2E_SCREENSHOTS) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(2500);
    }
    if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/funnel-${f.key}-desktop.png`, fullPage: true });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    if (process.env.E2E_SCREENSHOTS) await page.waitForTimeout(2500);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/funnel-${f.key}-mobile.png`, fullPage: true });
  });
}
