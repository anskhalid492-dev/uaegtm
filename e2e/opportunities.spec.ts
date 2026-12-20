// Opportunity Finder (founder approval 2026-12-20): Local Business search with "doesn't have" filters,
// reasons and factual on-file counts. No reveals, exports or credits. Synthetic local data is never
// published to customers, so a fresh environment shows the empty states.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newCustomer, WCAG } from "./helpers";

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};

test("Opportunity Finder: presets, doesn't-have filters, URL state, no paid actions, every size", async ({ page }) => {
  test.setTimeout(150_000);
  await newCustomer(page, "opportunities@example.com", "Omar Opportunity", "Opportunity Co");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/app");
  await page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "Opportunity Finder" }).click();
  // A first visit opens on "No website": phone on file, no website on file.
  await expect(page).toHaveURL(/\/app\/opportunities\?has=phone&has_not=website$/);
  await expect(page.getByRole("heading", { level: 1, name: "Opportunity Finder" })).toBeVisible();
  const picker = page.getByRole("radiogroup", { name: "Opportunity" });
  await expect(picker.getByRole("radio", { name: /^No website/ })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByText(/not that the business doesn.t have one/)).toBeVisible();
  await expect(page.getByText("Doesn't have: Website").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("No businesses published yet").or(page.getByText("No businesses match")).first()).toBeVisible();
  // No reveal or export here, and no credits are involved.
  await expect(page.getByRole("button", { name: /Reveal|Export/ })).toHaveCount(0);
  await axeClean(page);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/opportunities-desktop.png", fullPage: true });

  // Another opportunity keeps the other filters and replaces only the has / doesn't-have choice.
  await page.goto("/app/opportunities?has=phone&has_not=website&emirate=AE-DU");
  await picker.getByRole("radio", { name: /^Phone, no WhatsApp/ }).click();
  await expect(page).toHaveURL(/emirate=AE-DU/);
  await expect(page).toHaveURL(/has_not=whatsapp/);
  await expect(picker.getByRole("radio", { name: /^Phone, no WhatsApp/ })).toHaveAttribute("aria-checked", "true");

  // Custom: any detail can be required or ruled out in the filters; the picker follows.
  const filters = page.getByRole("complementary", { name: "Filters" });
  await filters.getByRole("group", { name: "Contact availability" }).getByRole("button", { name: "Doesn't have Email" }).click();
  await expect(page).toHaveURL(/has_not=whatsapp(%2C|,)email/);
  await expect(picker.getByRole("radio", { name: /^Custom/ })).toHaveAttribute("aria-checked", "true");
  // The same filter works in ordinary Local business search too.
  await page.goto("/app/search?has_not=website");
  await expect(page.getByText("Doesn't have: Website").first()).toBeVisible();

  for (const size of [{ width: 768, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await page.goto("/app/opportunities?has=phone&has_not=website");
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await axeClean(page);
  }
});
