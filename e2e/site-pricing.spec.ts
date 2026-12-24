import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { copyFor } from "../src/lib/marketing/inventory";
import { WCAG } from "./helpers";

// Public pricing page (C-127). The local test database has the trial and checkout switched off and no
// add-ons on, so the page must say so and offer nothing that can't be bought.
test("pricing: metadata, one H1, packages from the database, honest states, accessible, fits a phone", async ({ page }) => {
  const copy = copyFor("pricing");
  const res = await page.goto(copy.path);
  expect(res?.status()).toBe(200);
  await expect(page).toHaveTitle(copy.seoTitle);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://uaegtm.com/pricing");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toHaveText(copy.h1);
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(ld.map((j) => JSON.parse(j)["@type"]).sort()).toEqual(["BreadcrumbList", "FAQPage", "Product"]);
  // Trial off: said plainly, and no activation button anywhere.
  await expect(page.getByText("Free trial currently unavailable.").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Start Free Trial/ })).toHaveCount(0);
  // Packages come from the database, each with its per-1,000 price.
  const packages = page.locator("#packages");
  for (const name of ["Starter", "Growth", "Business"]) await expect(packages.getByRole("heading", { name, exact: true })).toBeVisible();
  await expect(packages.getByText(/per 1,000/).first()).toBeVisible();
  await expect(packages.getByText("Checkout isn't open yet").first()).toBeVisible();
  // The hero's Buy credits window: no add-ons switched on, checkout closed; choosing a package updates the order.
  const win = page.getByRole("main").locator("section").first();
  await expect(win.getByText("Add-on credits aren't available right now.")).toBeVisible();
  await win.getByRole("radio", { name: /Starter/ }).check({ force: true });
  await expect(win.getByText("Your order").locator("..")).toContainText("Starter");
  await expect(page.locator('a[href*="/app/pricing?pack="]')).toHaveCount(0);
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/pricing.png", fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(copy.path);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
