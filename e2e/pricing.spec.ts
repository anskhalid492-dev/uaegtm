// Pay-as-you-go pricing (C-86): the Pricing page shows the founder's packages and top-ups in AED with
// cost per 1,000 credits, the trial box and the no-subscription message; Admin → Credit packs changes a price
// (a new, audited version) and the page shows it. Buying uses the existing checkout (billing specs).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminSignIn, newCustomer, WCAG } from "./helpers";

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};

test("Pricing: packages, top-ups, trial, admin price change", async ({ page, browser }) => {
  test.setTimeout(240_000);
  await newCustomer(page, "pricing.view@example.com", "Priya Pricing", "Pricing View Co");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app/pricing");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "Simple, pay-as-you-go pricing" })).toBeVisible();
  await expect(main.getByText("Pay once. Use your credits whenever you need them. No monthly subscription.")).toBeVisible();
  const packs = main.getByRole("region", { name: "Credit packages" }).getByRole("list").first().locator(":scope > li");
  await expect(packs).toHaveCount(3);
  await expect(packs.nth(0)).toContainText("Starter");
  await expect(packs.nth(0)).toContainText("AED 99");
  await expect(packs.nth(0)).toContainText("2,000 credits");
  await expect(packs.nth(0)).toContainText("AED 49.50 per 1,000 credits");
  await expect(packs.nth(1)).toContainText("AED 249");
  await expect(packs.nth(2)).toContainText("Best value");
  await expect(packs.nth(2)).toContainText("20,000 credits");
  await expect(packs.nth(2)).toContainText("One-time purchase");
  // Every top-up stays off until the founder approves its price (2026-12-20): none on the page.
  await expect(main.getByRole("group", { name: "Choose a top-up" })).toHaveCount(0);
  await expect(main.getByRole("region", { name: /day free trial/ })).toBeVisible();
  await axeClean(page);

  // Admin changes the Starter price: a new version, audited; the page shows it at once.
  const admin = await (await browser.newContext()).newPage();
  await adminSignIn(admin);
  await admin.goto("/admin/credits/packs");
  await admin.getByRole("button", { name: "Change price of Starter" }).click();
  const d = admin.getByRole("dialog", { name: "Price of Starter" });
  await d.getByLabel("Price in AED (test mode)").fill("89");
  await d.getByLabel("Reason").fill("E2E price check");
  await d.getByRole("button", { name: "Save new price" }).click();
  await expect(admin.getByRole("row", { name: /Starter/ })).toContainText("AED 89");
  await expect(admin.getByRole("row", { name: /Starter/ })).toContainText("v2");
  await admin.goto("/admin/audit-logs?action=billing.pack_price_changed");
  await expect(admin.getByRole("table").getByRole("row").nth(1)).toBeVisible();
  await expect(admin.getByRole("table")).toContainText("Credit pack price changed");
  await expect(admin.getByRole("table")).toContainText("to: 8900");
  // Turning one top-up on shows it to customers; turning it off hides it again.
  const toggleTopup = async (on: boolean) => {
    await admin.goto("/admin/credits/packs");
    await admin.getByRole("button", { name: "Change 3,000 credits" }).click();
    const e = admin.getByRole("dialog", { name: "Change 3,000 credits" });
    await e.getByLabel("On sale").setChecked(on);
    await e.getByLabel("Reason").fill(on ? "E2E top-up check" : "Off again after E2E");
    await e.getByRole("button", { name: "Save" }).click();
    await expect(admin.getByRole("row", { name: /3,000 credits/ })).toContainText(on ? "On sale" : "Hidden");
  };
  await toggleTopup(true);
  await page.reload();
  await expect(main.getByRole("group", { name: "Choose a top-up" }).getByRole("radio")).toHaveCount(1);
  await main.getByRole("radio", { name: /3,000\s*credits\s*AED 159/ }).check();
  await expect(main.getByText(/3,000 credits for AED 159, one-time payment/)).toBeVisible();
  await toggleTopup(false);
  await page.reload();
  await expect(main.getByRole("group", { name: "Choose a top-up" })).toHaveCount(0);
  await admin.goto("/admin/credits/packs");
  await expect(admin.getByRole("heading", { name: "Purchased credit expiry" })).toBeVisible();
  await expect(admin.getByLabel("Purchased credits")).toHaveValue("never");

  // Put it back for the rest of the suite.
  await admin.goto("/admin/credits/packs");
  await admin.getByRole("button", { name: "Change price of Starter" }).click();
  await admin.getByRole("dialog").getByLabel("Price in AED (test mode)").fill("99");
  await admin.getByRole("dialog").getByLabel("Reason").fill("Restore after E2E");
  await admin.getByRole("dialog").getByRole("button", { name: "Save new price" }).click();
  await expect(admin.getByRole("row", { name: /Starter/ })).toContainText("v3");

  await page.reload();
  await expect(packs.nth(0)).toContainText("AED 99");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await axeClean(page);
});
