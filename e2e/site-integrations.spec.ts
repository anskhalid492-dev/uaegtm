import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { copyFor } from "../src/lib/marketing/inventory";
import { INTEGRATIONS } from "../src/lib/marketing/integrations";
import { WCAG } from "./helpers";

// Integrations and MCP pages (founder brief, 2026-12-25): metadata, one H1, FAQ structured data, every
// integration with its audited status, no connect buttons for what isn't live, no server address published.
for (const key of ["integrations", "mcp"] as const) {
  // The MCP page lives at /integrations/mcp: /mcp itself is the real MCP server address.
  test(`/${key}: metadata, one H1, honest statuses, accessible, fits a phone`, async ({ page }) => {
    const copy = copyFor(key);
    const res = await page.goto(copy.path);
    expect(res?.status()).toBe(200);
    await expect(page).toHaveTitle(copy.seoTitle);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${copy.path}$`));
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("h1")).toHaveText(copy.h1);
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(ld.some((x) => x.includes('"FAQPage"'))).toBe(true);
    // Nothing offers to connect a service that isn't switched on.
    await expect(page.getByRole("link", { name: /^connect/i })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^connect/i })).toHaveCount(0);
    expect(await page.content()).not.toContain("workers.dev");
    const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/${key}.png`, fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
}

test("integration directory shows each integration with its audited status", async ({ page }) => {
  await page.goto("/integrations");
  expect((await page.request.get("/mcp")).status()).not.toBe(200); // the server, never the marketing page
  const dir = page.locator("#directory");
  for (const i of INTEGRATIONS) {
    const row = dir.locator("li").filter({ has: page.getByText(i.name, { exact: true }) }).first();
    await expect(row).toContainText({ available: "Available", built_in: "Built in", in_development: "In development", planned: "Planned" }[i.status]);
  }
  await expect(page.locator("#google-sheets")).toContainText("In development");
});
