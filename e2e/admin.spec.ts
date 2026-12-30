import path from "node:path";
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { b2bXlsx, localCsv, LOCAL_EXPECTED } from "./fixtures";

const auth = () => JSON.parse(readFileSync(path.join(__dirname, ".auth.json"), "utf8")) as { email: string; token: string };

async function signIn(page: Page) {
  await page.context().addCookies([{ name: "__Host-uaegtm_admin", value: auth().token, domain: "localhost", path: "/", secure: true, httpOnly: true, sameSite: "Strict" }]);
}

async function addSource(page: Page, name: string, product: "b2b" | "local") {
  await page.goto("/admin/data-sources/new");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Product").selectOption(product);
  // Synthetic: these fixtures use reserved test domains, which real sources leave out (C-158).
  await page.getByLabel("Real or synthetic").selectOption("synthetic");
  await page.getByLabel("Owner").fill("E2E tests");
  await page.getByLabel("How the data was collected").fill("Synthetic test data.");
  await page.getByRole("button", { name: "Add data source" }).click();
  await page.waitForURL(/\/admin\/data-sources\/[0-9a-f-]{36}$/);
}

/** Upload → analysis → mapping → validation. Returns the import's URL. */
async function uploadAndValidate(page: Page, productLabel: string, source: string, file: { name: string; mimeType: string; buffer: Buffer }) {
  await page.goto("/admin/imports/new");
  await page.getByLabel(productLabel).check();
  await page.getByLabel("Data source").selectOption({ label: source });
  await page.getByRole("button", { name: "Start import" }).click();
  await page.waitForURL(/\/admin\/imports\/[0-9a-f-]{36}$/);
  const url = page.url();
  await page.locator('input[type="file"]').first().setInputFiles(file);
  await expect(page.getByRole("button", { name: "Continue to analysis" })).toBeEnabled();
  await page.getByRole("button", { name: "Continue to analysis" }).click();
  await expect(page.getByRole("heading", { name: "Column mapping" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Save and validate" }).click();
  await expect(page.getByRole("heading", { name: "Profile and validation" })).toBeVisible();
  return url;
}

const stat = (page: Page, label: string) => page.locator("dt", { hasText: label }).locator("xpath=following-sibling::dd[1]");

test.describe.configure({ mode: "serial" });

test("admin is locked without a session, and responses carry security headers", async ({ page, request }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);
  await expect(page.getByLabel("Authenticator code")).toBeVisible();
  expect((await request.post("/api/admin/health", { headers: { Origin: "http://localhost:8799" } })).status()).toBe(403);
  const res = await request.get("/");
  expect(res.headers()["x-frame-options"]).toBe("DENY");
  expect(res.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect((await request.get("/admin/login")).headers()["cache-control"]).toBe("no-store");
});

test("local business CSV: validation counts are exact, import writes every column", async ({ page }) => {
  await signIn(page);
  await addSource(page, "E2E gyms", "local");
  const url = await uploadAndValidate(page, "Local Business Intelligence", "E2E gyms", { name: "gyms.csv", mimeType: "text/csv", buffer: Buffer.from(localCsv()) });

  await expect(stat(page, "Data rows")).toHaveText(String(LOCAL_EXPECTED.dataRows));
  await expect(stat(page, "Unique valid records")).toHaveText(String(LOCAL_EXPECTED.valid));
  await expect(stat(page, "Duplicates in file")).toHaveText(String(LOCAL_EXPECTED.duplicates));
  await expect(stat(page, "Rejected rows")).toHaveText(String(LOCAL_EXPECTED.rejected));
  await expect(stat(page, "Values left out")).toHaveText(String(LOCAL_EXPECTED.valuesLeftOut));
  await expect(page.getByText("نادي اختبار 5")).toBeVisible(); // preview keeps Arabic text

  await page.getByRole("button", { name: `Approve and import ${LOCAL_EXPECTED.valid} records` }).click();
  await expect(page.getByRole("heading", { name: "Import report" })).toBeVisible();
  await expect(stat(page, "New records")).toHaveText(String(LOCAL_EXPECTED.valid));

  await page.getByRole("link", { name: "View imported records" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(LOCAL_EXPECTED.valid);
  await expect(page.getByRole("columnheader", { name: /Logo URL/ })).toBeVisible(); // extra field kept
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download CSV" }).click();
  const csv = readFileSync(await (await download).path(), "utf8").replace(/^﻿/, "").trim().split("\n");
  expect(csv).toHaveLength(LOCAL_EXPECTED.valid + 1);
  expect(csv[1]).toContain("•••• ••"); // contact values masked while the legal basis is unreviewed (L3)
  expect(csv.join("\n")).not.toContain("+971");

  // Same file again: nothing new to import.
  await uploadAndValidate(page, "Local Business Intelligence", "E2E gyms", { name: "gyms.csv", mimeType: "text/csv", buffer: Buffer.from(localCsv()) });
  await expect(stat(page, "New for this source")).toHaveText("0");
  await expect(page.getByText("Nothing to import")).toBeVisible();
  expect(url).not.toBe(page.url());
});

test("B2B Excel workbook is converted in the browser and imported", async ({ page }) => {
  await signIn(page);
  await addSource(page, "E2E people", "b2b");
  await uploadAndValidate(page, "B2B Intelligence", "E2E people", {
    name: "people.xlsx",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    buffer: b2bXlsx(),
  });
  await expect(stat(page, "Unique valid records")).toHaveText("10");
  await expect(stat(page, "Values left out")).toHaveText("0"); // (212) 352-3200 read as +1
  await page.getByRole("button", { name: "Approve and import 10 records" }).click();
  await expect(page.getByRole("heading", { name: "Import report" })).toBeVisible();
  await page.getByRole("link", { name: "View imported records" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(10);
  await expect(page.getByRole("cell", { name: "•••• ••00" })).toBeVisible(); // masked (L3); the US number still parsed
  await expect(page.getByRole("cell", { name: "+12123523200" })).toHaveCount(0);
});

test("audit log records the imports and the export; backups page explains its setup", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/audit-logs");
  await expect(page.getByRole("table").getByText("Imported records downloaded")).toBeVisible();
  await expect(page.getByRole("table").getByText("Import completed").first()).toBeVisible();
  await page.goto("/admin/backups");
  await expect(page.getByText("Backups aren't set up in this environment yet.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Back up now" })).toBeDisabled();
  // C-95: frequency and retention are saved through the admin API and shown (development defaults: monthly, 62 days).
  await expect(page.getByText("Now: monthly backups at 02:00 UAE, kept 62 days.")).toBeVisible();
  await page.getByLabel("Daily (every night)").check();
  await page.getByLabel("Keep backup files for (days)").fill("14");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await expect(page.getByText("Now: daily backups at 02:00 UAE, kept 14 days.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Backup management" }).locator("..")).toContainText("Daily database backups");
  // Put the defaults back for other tests.
  await page.getByLabel("Monthly (the 1st)").check();
  await page.getByLabel("Keep backup files for (days)").fill("62");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Now: monthly backups at 02:00 UAE, kept 62 days.")).toBeVisible();
});

test("design system page: every component passes automated accessibility checks", async ({ page }) => {
  await signIn(page);
  await page.goto("/admin/design-system");
  await expect(page.getByRole("heading", { name: "Design system", level: 1 })).toBeVisible();
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/design-system.png", fullPage: true }); // for visual review
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

  // The confirm dialog traps focus, names its action and closes on Esc.
  await page.getByRole("button", { name: "Delete example" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete this example?" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("admin sign-in page passes automated accessibility checks", async ({ page }) => {
  await page.goto("/admin/login");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("iframe").analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});
