import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminSignIn, WCAG } from "./helpers";

// W3 admin dashboard, phase by phase. Real server responses from fresh local databases only.

test.describe.configure({ mode: "serial" });

const SIZES = [
  ["mobile", { width: 390, height: 844 }],
  ["tablet", { width: 768, height: 1024 }],
  ["desktop", { width: 1280, height: 800 }],
] as const;

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const shot = async (page: Page, name: string, fullPage = false) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/w3-${name}.png`, fullPage });
};

// Every admin page that exists without a record id.
const ROUTES = [
  "/admin", "/admin/system-health", "/admin/data-overview", "/admin/data-profiling", "/admin/review-queue", "/admin/taxonomy", "/admin/geography", "/admin/local-businesses",
  "/admin/imports", "/admin/imports/new", "/admin/data-sources", "/admin/data-sources/new", "/admin/column-mapping", "/admin/duplicates", "/admin/jobs",
  "/admin/customers", "/admin/workspaces", "/admin/workspaces/limits", "/admin/data-access",
  "/admin/credits", "/admin/credits/transactions", "/admin/credits/pricing", "/admin/credits/reserved", "/admin/credits/failures", "/admin/credits/reconciliation", "/admin/credits/promotions", "/admin/credits/trials", "/admin/credits/rules",
  "/admin/settings", "/admin/launch-controls", "/admin/audit-logs", "/admin/backups", "/admin/design-system",
  "/admin/subscriptions", "/admin/dodo-payments", "/admin/data-refresh", "/admin/billing", "/admin/security",
];

test("W3.0 every admin page: a title, no sideways scrolling and no accessibility violations at 390, 768 and 1280", async ({ page }) => {
  test.setTimeout(420_000);
  await adminSignIn(page);
  for (const [name, size] of SIZES) {
    await page.setViewportSize(size);
    for (const path of ROUTES) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 }), path).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${path} at ${name} scrolls sideways`).toBe(true);
      await axeClean(page);
    }
  }
});

test("W3.0 navigation: icons, honest deferred labels, and deferred pages that say what to use meanwhile", async ({ page }) => {
  await adminSignIn(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin");
  const nav = page.getByRole("complementary", { name: "Admin navigation" });
  for (const label of ["Subscriptions", "Dodo Payments", "Data refresh"]) {
    const link = nav.getByRole("link", { name: new RegExp(`^${label}`) });
    await expect(link).toContainText("Deferred");
  }
  await expect(nav.getByRole("link", { name: /^Dashboard/ }).locator("svg")).toHaveAttribute("aria-hidden", "true");
  await shot(page, "nav-desktop");

  await page.goto("/admin/subscriptions");
  await expect(page.getByRole("main").getByText("Deferred", { exact: true })).toBeVisible();
  await expect(page.getByText("decision C-61", { exact: false })).toBeVisible();
  await expect(page.getByText("credits are granted by admins or bought as one-time test packs", { exact: false })).toBeVisible();
  await page.goto("/admin/dodo-payments");
  await expect(page.getByText("Dodo Payments isn't integrated", { exact: false })).toBeVisible();
  await page.goto("/admin/data-refresh");
  await expect(page.getByText("Not built, and not scheduled.")).toBeVisible();
  await expect(page.getByText("upload the new file as a new import", { exact: false })).toBeVisible();
  await page.goto("/admin/billing");
  await expect(page.getByText("Planned for W3.6.")).toBeVisible();
  // Old Finance entries that suggested plans and providers are gone.
  await page.goto("/admin/pricing-plans");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Pricing plans");
});
