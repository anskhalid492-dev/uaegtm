// Phase 3.0 Data management, end to end on a local Worker with synthetic data only.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { localCsv } from "./fixtures";
import { adminSignIn, WCAG } from "./helpers";

const shot = async (page: Page, name: string) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/${name}.png`, fullPage: true });
};
const axe = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
};

test("data management: import, checks, profiling, review, taxonomy and geography", async ({ page }) => {
  test.setTimeout(180_000);
  await adminSignIn(page);
  // A source and a completed import (synthetic gyms).
  await page.goto("/admin/data-sources/new");
  const sourceName = `E2E data management ${test.info().retry}`; // a retry gets its own source (names are unique)
  await page.getByLabel("Name").fill(sourceName);
  await page.getByLabel("Product").selectOption("local");
  await page.getByLabel("Owner").fill("E2E tests");
  await page.getByLabel("How the data was collected").fill("Synthetic test data.");
  await page.getByRole("button", { name: "Add data source" }).click();
  await page.waitForURL(/\/admin\/data-sources\/[0-9a-f-]{36}$/);
  await page.goto("/admin/imports/new");
  await page.getByLabel("Local Business Intelligence").check();
  await page.getByLabel("Data source").selectOption({ label: sourceName });
  await page.getByRole("button", { name: "Start import" }).click();
  await page.waitForURL(/\/admin\/imports\/[0-9a-f-]{36}$/);
  await page.locator('input[type="file"]').first().setInputFiles({ name: "gyms.csv", mimeType: "text/csv", buffer: Buffer.from(localCsv()) });
  await page.getByRole("button", { name: "Continue to analysis" }).click();
  await page.getByRole("button", { name: "Save and validate" }).click();
  await page.getByRole("button", { name: /Approve and import \d+ records/ }).click();
  await expect(page.getByRole("heading", { name: "Import report" })).toBeVisible();

  // Geography: add a place and an alias, so some records can match.
  await page.goto("/admin/geography");
  await expect(page.getByRole("heading", { name: "Geographic management" })).toBeVisible();
  await page.getByLabel("Type", { exact: true }).first().selectOption("city");
  await page.getByLabel("English name").fill("Test City");
  await page.getByRole("button", { name: "Add place" }).click();
  await expect(page.getByText("Place added.")).toBeVisible();
  await expect(page.getByRole("cell", { name: "Test City" })).toBeVisible();
  await axe(page);
  await shot(page, "dm-geography");

  // Overview → run checks.
  await page.goto("/admin/data-overview");
  const row = page.getByRole("row", { name: new RegExp(sourceName) });
  await row.getByRole("button", { name: "Run checks" }).click();
  await expect(page.getByText(new RegExp(`Checked ${sourceName}: 36 records`))).toBeVisible();
  await expect(row.getByText("36 of 36")).toBeVisible(); // categories (Gym, Fitness center) all mapped
  await axe(page);
  await shot(page, "dm-overview");

  // Profiling: every column listed with fill rates; Excel damage shown; classes editable.
  await row.getByRole("link", { name: sourceName }).click();
  await expect(page.getByRole("heading", { name: "Columns (8)" })).toBeVisible();
  await expect(page.getByText("5 damaged by Excel")).toBeVisible(); // 3 rows + 2 duplicated copies
  await expect(page.getByRole("heading", { name: "Import readiness" })).toBeVisible();
  // This source is "real" (the default): the server refuses contact-level processing until L3 (C-49).
  await expect(page.getByRole("heading", { name: "Normalise" })).toBeVisible();
  await page.getByRole("button", { name: "Normalise records" }).click();
  await expect(page.getByText(/legal review \(L3\)/)).toBeVisible();
  const confirm = page.getByRole("row", { name: /Logo URL/ }).getByRole("button", { name: "Confirm" });
  await confirm.click();
  await expect(page.getByRole("row", { name: /Logo URL/ }).getByRole("button", { name: "Confirmed" })).toBeVisible();
  await axe(page);
  await shot(page, "dm-profiling");

  // Review queue: unknown places (no reference list for these emirates yet) and personal columns.
  await page.goto("/admin/review-queue");
  await expect(page.getByRole("heading", { name: "Review queue" })).toBeVisible();
  await expect(page.locator("tbody").getByText("Possibly personal data").first()).toBeVisible();
  await expect(page.locator("tbody").getByText("Damaged values").first()).toBeVisible();
  await page.getByLabel("Issue").selectOption("damaged_value");
  await page.getByRole("button", { name: "Apply" }).click();
  // Wait for the filtered page (and its script) before typing: typing into the old page is lost.
  await expect(page).toHaveURL(/damaged_value/);
  await page.waitForLoadState("networkidle");
  const item = page.getByRole("row", { name: /International Phone/ });
  // Typing before the page's script has loaded is lost (slow CI): retype until the button is enabled.
  await expect(async () => {
    await item.getByLabel("Note").fill("Re-export requested as text");
    await expect(item.getByRole("button", { name: "Resolve" })).toBeEnabled({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  await item.getByRole("button", { name: "Resolve" }).click();
  await expect(page.getByRole("row", { name: /International Phone/ })).toHaveCount(0);
  await page.getByLabel("Issue").selectOption("");
  await page.getByRole("button", { name: "Apply" }).click();
  await axe(page);
  await shot(page, "dm-review-queue");

  // Taxonomy: add a category under an industry, map a term.
  await page.goto("/admin/taxonomy");
  await page.getByLabel("Name").fill("Climbing gyms");
  await page.getByLabel("Parent").selectOption({ label: "Fitness and wellness" });
  await page.getByRole("button", { name: "Add category" }).click();
  await expect(page.getByText("Added.")).toBeVisible();
  await page.getByLabel("Source term").fill("Climbing gym");
  await page.getByLabel("Maps to").selectOption({ label: "Fitness and wellness › Climbing gyms" });
  await page.getByRole("button", { name: "Save term" }).click();
  await expect(page.getByRole("cell", { name: "Climbing gym", exact: true })).toBeVisible();
  await axe(page);
  await shot(page, "dm-taxonomy");

  // Field mapping list stays reachable.
  await page.goto("/admin/column-mapping");
  await expect(page.getByRole("heading", { name: "Field mapping" })).toBeVisible();
});
