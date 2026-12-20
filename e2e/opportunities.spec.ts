// Opportunity Finder (founder layout, 2026-12-20): the Local Business search with "has" / "doesn't
// have" and rating/review filters, a page that scrolls as a whole, and no shortcut cards. Synthetic
// local data is never published to customers in this test, so a fresh environment shows the empty states.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newCustomer, WCAG } from "./helpers";

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};

test("Opportunity Finder: heading and toolbar, has/doesn't-have and rating filters, URL state, page scrolls, every size", async ({ page }) => {
  test.setTimeout(150_000);
  await newCustomer(page, "opportunities@example.com", "Omar Opportunity", "Opportunity Co");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/app");
  await page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "Opportunity Finder" }).click();
  // A first visit opens on phone on file, no website on file.
  await expect(page).toHaveURL(/\/app\/opportunities\?has=phone&has_not=website$/);
  await expect(page.getByRole("heading", { level: 1, name: "Find Business Opportunities in the UAE" })).toBeVisible();
  await expect(page.getByText("Opportunity Finder", { exact: true }).first()).toBeVisible();
  // No shortcut cards and no subtitle.
  await expect(page.getByRole("radiogroup", { name: "Opportunity" })).toHaveCount(0);
  await expect(page.getByText("Find businesses that may need")).toHaveCount(0);
  // One toolbar: search, Saved searches (and Save search); filters beside the results on desktop.
  await expect(page.getByRole("searchbox", { name: "Search local businesses" }).or(page.getByLabel("Search local businesses"))).toBeVisible();
  await expect(page.getByRole("button", { name: "Saved searches" })).toBeVisible();
  const filters = page.getByRole("complementary", { name: "Filters" });
  await expect(filters).toBeVisible();
  await expect(page.getByText("Doesn't have: Website").first()).toBeVisible();
  await expect(page.getByText("Has: Phone").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("No businesses published yet").or(page.getByText("No businesses match")).first()).toBeVisible();
  // The whole page scrolls (no fixed-height workspace).
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('section[aria-label="Find Business Opportunities in the UAE"]')!).height !== `${window.innerHeight - 56}px`)).toBe(true);
  await axeClean(page);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/opportunities-desktop.png", fullPage: true });

  // "Doesn't have" for any channel, kept in the URL with the other filters.
  await filters.getByRole("group", { name: "Contact availability" }).getByRole("button", { name: "Doesn't have Email" }).click();
  await expect(page).toHaveURL(/has_not=website(%2C|,)email/);
  // Rating and reviews: minimums.
  const rating = filters.getByRole("group", { name: "Rating & reviews" });
  await rating.getByRole("button", { name: /^Rating & reviews/ }).click();
  await rating.getByLabel("Minimum rating").selectOption("4");
  await expect(page).toHaveURL(/rating_min=4/);
  await rating.getByLabel("Minimum reviews").selectOption("50");
  await expect(page).toHaveURL(/reviews_min=50/);
  await expect(page.getByText("Rating: 4+").first()).toBeVisible();
  await expect(page.getByText("Reviews: 50+").first()).toBeVisible();
  // Sorting: kept in the URL; "Best match" appears once there are keywords.
  const sortBy = page.getByLabel("Sort results").first();
  await sortBy.selectOption("rating_desc");
  await expect(page).toHaveURL(/sort=rating_desc/);
  await expect(sortBy.locator("option", { hasText: "Best match" })).toHaveCount(0);
  await page.goto("/app/opportunities?has=phone&q=gym");
  await expect(page.getByLabel("Sort results").first().locator("option", { hasText: "Best match" })).toHaveCount(1);
  await page.getByLabel("Sort results").first().selectOption("relevance");
  await expect(page).toHaveURL(/sort=relevance/);
  // The same filters work in ordinary Local business search.
  await page.goto("/app/search?has_not=website&rating_min=4.5");
  await expect(page.getByText("Doesn't have: Website").first()).toBeVisible();
  await expect(page.getByText("Rating: 4.5+").first()).toBeVisible();

  for (const size of [{ width: 768, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await page.goto("/app/opportunities?has=phone&has_not=website");
    await page.waitForLoadState("networkidle");
    // Below 1024px the filters open in a drawer.
    await expect(page.getByRole("button", { name: /^Filters/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await axeClean(page);
    if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/opportunities-${size.width}.png`, fullPage: true });
  }
});
