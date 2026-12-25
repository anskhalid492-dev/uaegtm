import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { COMPETITORS } from "../src/lib/marketing/compare";
import { copyFor } from "../src/lib/marketing/inventory";
import { WCAG } from "./helpers";

// Competitor comparison pages (C-136): metadata, one H1, the direct answer, the table, sources, structured data
// without ratings, the demo, live UAEGTM prices, internal links that resolve, accessibility and phone width.
for (const c of COMPETITORS) {
  test(`/compare/${c.slug}: metadata, table, sources, structured data, accessible, fits a phone`, async ({ page }) => {
    const copy = copyFor(c.key);
    const res = await page.goto(copy.path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(copy.seoTitle);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", copy.meta);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${copy.path}$`));
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(copy.h1);
    await expect(page.getByText(c.pick.uaegtm)).toBeVisible();
    await expect(page.getByText(c.pick.them)).toBeVisible();
    await expect(page.locator(`img[src="${c.logo.src}"]`).first()).toBeVisible();
    await expect(page.getByText(/read on its own website|Check current prices/)).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Explore UAEGTM" })).toHaveAttribute("href", "/uae-b2b-database");
    await expect(page.getByRole("link", { name: "Compare features" })).toHaveAttribute("href", "#compare");
    await expect(page.getByRole("list", { name: `UAEGTM and ${c.name} compared` }).getByRole("listitem")).toHaveCount(c.rows.length);
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).join("\n");
    for (const t of ['"FAQPage"', '"BreadcrumbList"', '"WebPage"', '"Organization"']) expect(ld).toContain(t);
    expect(ld).not.toMatch(/aggregateRating|ratingValue|"Review"/);
    await expect(page.getByRole("heading", { name: "Find your next UAE business opportunities with UAEGTM" })).toBeVisible();
    // Pricing comes from the database: the section always links to the live pricing page.
    await expect(page.getByRole("link", { name: "See full pricing" })).toHaveAttribute("href", "/pricing");
    // Every internal link on the page resolves.
    const hrefs = [...new Set(await page.locator('main a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!.split("#")[0]).filter(Boolean)))];
    for (const h of hrefs) expect((await page.request.get(h)).status(), h).toBe(200);
    const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/compare-${c.slug}.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("unknown comparison pages are 404s, and the demo adds filters step by step", async ({ page }) => {
  expect((await page.request.get("/compare/zoominfo")).status()).toBe(404);
  await page.goto("/compare/gulfleads");
  const demo = page.locator("section").filter({ has: page.getByRole("heading", { name: COMPETITORS[4].demo.title }) });
  const last = COMPETITORS[4].demo.filters.at(-1)!;
  await demo.getByRole("button", { name: new RegExp(last.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }).click();
  await expect(demo.getByText(last, { exact: true })).toBeVisible();
});
