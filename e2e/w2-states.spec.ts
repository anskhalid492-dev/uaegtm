import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminSignIn, newCustomer, WCAG } from "./helpers";

// W2.10: every customer page at phone, tablet and desktop width: a page title, no sideways scrolling,
// no accessibility violations (WCAG 2.1 A/AA), and nothing internal in the page source (admin emails,
// admin reasons). Plus the shared states: switched-off exports, not found, empty workspace.

test.describe.configure({ mode: "serial" });

const SIZES = [
  ["mobile", { width: 390, height: 844 }],
  ["tablet", { width: 768, height: 1024 }],
  ["desktop", { width: 1280, height: 800 }],
] as const;
const ADMIN_EMAIL = "support@munchreach.com"; // the admin identity of the e2e server (serve.mjs)
const REASON = "W2 states internal reason";

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};

async function adminDo(admin: Page, f: (p: Page) => Promise<void>) {
  await adminSignIn(admin);
  await f(admin);
}

test("every customer page fits phone, tablet and desktop, passes axe, and keeps internal data out of the source", async ({ page, browser }) => {
  test.setTimeout(300_000);
  await newCustomer(page, "w2.states@example.com", "Sami States", "W2 States Co");
  // An admin action with an internal reason, so the source check has something to look for.
  const admin = await (await browser.newContext()).newPage();
  await adminDo(admin, async (a) => {
    await a.goto("/admin/credits?q=W2%20States%20Co");
    await a.getByRole("link", { name: "W2 States Co", exact: true }).click();
    await a.getByLabel("Credits", { exact: true }).fill("5");
    await a.getByRole("button", { name: "Grant credits" }).click();
    await a.getByRole("dialog").getByLabel("Reason").fill(REASON);
    await a.getByRole("dialog").getByRole("button", { name: "Grant credits" }).click();
    await expect(a.getByText("Granted 5 credits.")).toBeVisible();
  });
  // A list, so the list page has something to show.
  await page.goto("/app/lists");
  await page.getByRole("button", { name: "New list" }).click();
  await page.getByRole("dialog", { name: "New list" }).getByLabel("Name", { exact: true }).fill("States list");
  await page.getByRole("dialog", { name: "New list" }).getByRole("button", { name: "Create list" }).click();
  await page.getByRole("link", { name: "States list" }).click();
  const listPath = new URL(page.url()).pathname;

  const routes = ["/app", "/app/people", "/app/companies", "/app/search", "/app/lists", listPath, "/app/exports", "/app/credits", "/app/settings", "/app/settings/team", "/app/settings/profile", "/app/settings/security", "/app/settings/preferences", "/app/settings/credits", "/app/settings/spending", "/app/settings/usage", "/app/settings/resources", "/app/settings/activity", "/app/settings/notifications", "/app/settings/integrations", "/app/settings/policies", "/app/settings/billing", "/app/workspaces/new"] // /app/help now opens the public Help Center (help-center.spec.ts);
  for (const [name, size] of SIZES) {
    await page.setViewportSize(size);
    for (const path of routes) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${path} at ${name} scrolls sideways`).toBe(true);
      const source = await page.content();
      expect(source, `${path} source`).not.toContain(ADMIN_EMAIL);
      expect(source, `${path} source`).not.toContain(REASON);
      await axeClean(page);
    }
  }
});

test("shared states: exports switched off, records not found, an empty workspace", async ({ page, browser }) => {
  await newCustomer(page, "w2.states2@example.com", "Sana States", "W2 States Two");
  const admin = await (await browser.newContext()).newPage();
  const setExports = async (on: boolean) =>
    adminDo(admin, async (a) => {
      await a.goto("/admin/data-access");
      const box = a.getByLabel("Exports on");
      if ((await box.isChecked()) === on) return;
      if (on) await box.check();
      else await box.uncheck();
      await a.getByRole("button", { name: "Save settings" }).click();
      await expect(a.getByText("Saved. Changes apply to the next request.")).toBeVisible();
    });
  const exportsWereOn = await adminDo(admin, async (a) => {
    await a.goto("/admin/data-access");
  }).then(() => admin.getByLabel("Exports on").isChecked());

  await setExports(false);
  await page.goto("/app/exports");
  await expect(page.getByRole("status").filter({ hasText: "Exports aren't available yet" })).toBeVisible();
  await expect(page.getByText("Earlier exports are listed for your records.")).toBeVisible();
  await page.goto("/app");
  await expect(page.getByRole("status").filter({ hasText: /exports aren't available yet|Exports aren't available yet/ })).toBeVisible();
  await setExports(exportsWereOn);

  // Not found, with a way back, for every kind of record.
  for (const [path, text, back] of [
    ["/app/people/ct_000000000000000000000000", "This person isn't available", "Back to People"],
    ["/app/companies/co_000000000000000000000000", "This company isn't available", "Back to Companies"],
    ["/app/search/loc_000000000000000000000000", "This business isn't available", "Back to Local businesses"],
    ["/app/lists/lst_000000000000000000000000", "This list isn't available", "All lists"],
  ] as const) {
    await page.goto(path);
    await expect(page.getByText(text)).toBeVisible();
    await expect(page.getByRole("link", { name: back })).toBeVisible();
  }

  // An empty workspace: useful empty states, no invented records.
  await page.goto("/app");
  await expect(page.getByRole("region", { name: "Recent activity" }).getByText("No activity yet")).toBeVisible();
  await page.goto("/app/lists");
  await expect(page.getByText("Nothing saved yet")).toBeVisible();
  await page.goto("/app/exports");
  await expect(page.getByText("No exports yet")).toBeVisible();
  await page.goto("/app/credits");
  await expect(page.getByText("No credits received yet")).toBeVisible();
  await page.getByRole("tab", { name: "Transactions" }).click();
  await expect(page.getByText("No transactions yet")).toBeVisible();
});
