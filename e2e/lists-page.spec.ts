// Lists page (founder-approved preview, 2026-12-18): real counts as filters, search, type filter,
// sorting, grid/table view, row actions (open, rename, delete), bulk delete, at every size.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newCustomer, WCAG } from "./helpers";

const SIZES = { mobile: { width: 390, height: 844 }, tablet: { width: 834, height: 1112 }, desktop: { width: 1440, height: 900 } } as const;
const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const act = (page: Page, body: unknown) =>
  page.evaluate(async (b) => (await fetch("/api/app/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) })).json(), body);

test("Lists page: counts, filters, sorting, views, row and bulk actions, at every size", async ({ page }) => {
  test.setTimeout(180_000);
  await newCustomer(page, "lists.page@example.com", "Lina Lists", "Lists Page Co");
  await page.setViewportSize(SIZES.desktop);
  const req = page.waitForRequest((r) => r.url().endsWith("/api/app/b2b-search"));
  await page.goto("/app/people");
  const ws = (JSON.parse((await req).postData() ?? "{}") as { workspaceId: string }).workspaceId;
  for (const [name, kind, visibility] of [
    ["Dubai CEOs", "people", "workspace"],
    ["Fintech firms", "companies", "private"],
    ["Sharjah clinics", "businesses", "workspace"],
    ["Abu Dhabi founders", "people", "private"],
  ] as const)
    expect(await act(page, { action: "list.create", workspaceId: ws, name, kind, visibility })).toMatchObject({ ok: true });

  await page.goto("/app/lists");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "Lists" })).toBeVisible();
  await expect(main.getByText("4 of 200 lists used", { exact: false })).toBeVisible();
  // Counts are the real numbers of lists, and each one filters.
  await expect(main.getByRole("button", { name: /^4\s*Total lists$/ })).toHaveAttribute("aria-pressed", "true");
  await expect(main.getByRole("button", { name: /^2\s*People lists$/ })).toBeVisible();
  await expect(main.getByRole("button", { name: /^1\s*Company lists$/ })).toBeVisible();
  await expect(main.getByRole("button", { name: /^1\s*Local business lists$/ })).toBeVisible();
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(4);
  await expect(page.getByRole("row", { name: /Fintech firms/ })).toContainText("Only you");
  await expect(page.getByRole("row", { name: /Dubai CEOs/ })).toContainText("Workspace (made by you)");
  await expect(main.getByText("Showing 1–4 of 4 lists")).toBeVisible();
  await axeClean(page);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/lists-desktop.png", fullPage: true });

  await main.getByRole("button", { name: /People lists$/ }).click();
  await expect(rows).toHaveCount(2);
  await main.getByRole("group", { name: "List type" }).getByRole("button", { name: "All lists" }).click();
  await main.getByRole("searchbox").fill("sharjah");
  await expect(rows).toHaveCount(1);
  await main.getByRole("searchbox").fill("nothing like this");
  await expect(main.getByText("No lists match")).toBeVisible();
  await main.getByRole("searchbox").fill("");
  await main.getByLabel("Sort lists").selectOption("name_asc");
  await expect(rows.first()).toContainText("Abu Dhabi founders");
  await main.getByLabel("Sort lists").selectOption("name_desc");
  await expect(rows.first()).toContainText("Sharjah clinics");

  // Row actions: rename through the menu.
  await main.getByRole("button", { name: "Actions for Fintech firms" }).click();
  await page.getByRole("menuitem", { name: "Rename" }).click();
  const dlg = page.getByRole("dialog", { name: "Rename list" });
  await dlg.getByLabel("List name").fill("UAE fintech firms");
  await dlg.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("row", { name: /UAE fintech firms/ })).toBeVisible();
  // Open goes to the list.
  await main.getByRole("button", { name: "Actions for UAE fintech firms" }).click();
  await expect(page.getByRole("menuitem", { name: "Open list" })).toHaveAttribute("href", /^\/app\/lists\/.+/);
  await page.keyboard.press("Escape");

  // Grid view shows the same lists as cards.
  await main.getByRole("button", { name: "Grid view" }).click();
  await expect(main.getByRole("link", { name: "Dubai CEOs" })).toBeVisible();
  await expect(rows).toHaveCount(0);
  await main.getByRole("button", { name: "Table view" }).click();

  // Bulk delete two lists.
  await main.getByRole("checkbox", { name: "Select Dubai CEOs" }).check();
  await main.getByRole("checkbox", { name: "Select Sharjah clinics" }).check();
  const bar = main.getByRole("region", { name: "Selected lists" });
  await expect(bar).toContainText("2 selected");
  await bar.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete lists" }).click();
  await expect(page.getByText("2 lists deleted")).toBeVisible();
  await expect(rows).toHaveCount(2);
  await expect(main.getByRole("button", { name: /^2\s*Total lists$/ })).toBeVisible();

  // Every size: no sideways scrolling, accessible.
  for (const size of ["tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    await page.goto("/app/lists");
    await expect(main.getByRole("link", { name: "UAE fintech firms" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await axeClean(page);
    if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/lists-${size}.png`, fullPage: true });
  }
});
