// Saved lists page (founder brief, 2026-12-19): lists of records and saved searches together, kept
// apart as resources; tabs with real counts, filters, sorting, views, row actions (open, rename, share,
// delete) for both, bulk delete, sidebar sub-items, a colleague's view, at every size.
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
const tab = (page: Page, name: RegExp) => page.getByRole("main").getByRole("tab", { name });

test("Saved lists: lists and saved searches, tabs, filters, actions, at every size", async ({ page }) => {
  test.setTimeout(240_000);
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

  // A saved search made the way people make one: from the Companies toolbar.
  await page.goto("/app/companies?industry=banking&employees=100-");
  await page.getByRole("button", { name: "Save search" }).click();
  const save = page.getByRole("dialog", { name: "Save search" });
  await save.getByLabel("Name").fill("Big banks");
  await save.getByRole("button", { name: "Save search" }).click();
  await expect(page.getByText("It's in Saved lists, under Lists.")).toBeVisible();

  // The sidebar's Lists group opens the page.
  await page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "Saved lists", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/lists$/);
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "Saved lists" })).toBeVisible();
  await expect(tab(page, /^All lists\s*5$/)).toHaveAttribute("aria-selected", "true");
  await expect(tab(page, /^My lists\s*5$/)).toBeVisible();
  await expect(tab(page, /^Shared with me\s*0$/)).toBeVisible();

  // The saved search is its own kind of item, with its criteria, no stored count, and reopens its filters.
  const search = page.getByRole("row", { name: /Big banks/ });
  await expect(search).toContainText("Saved search");
  await expect(search).toContainText("Industry: Banking · Employees: 100+");
  await expect(search).toContainText("Runs live");
  await expect(search).toContainText("Private");
  await expect(page.getByRole("row", { name: /Dubai CEOs/ })).toContainText("Shared");
  await expect(main.getByText("Showing 1–5 of 5")).toBeVisible();
  await axeClean(page);

  // Filters: resource, type, name or criteria, owner.
  await main.getByLabel("Lists or searches").selectOption("search");
  await expect(main.getByRole("table").getByRole("row")).toHaveCount(2);
  await main.getByLabel("Lists or searches").selectOption("all");
  await main.getByLabel("Type").selectOption("people");
  await expect(main.getByRole("table").getByRole("row")).toHaveCount(3);
  await main.getByLabel("Type").selectOption("all");
  await main.getByRole("searchbox").fill("banking");
  await expect(main.getByRole("table").getByRole("row")).toHaveCount(2);
  await main.getByRole("searchbox").fill("nothing like this");
  await expect(main.getByText("Nothing matches")).toBeVisible();
  await main.getByRole("searchbox").fill("");
  await main.getByLabel("Sort lists").selectOption("name_asc");
  await expect(main.getByRole("table").getByRole("row").nth(1)).toContainText("Abu Dhabi founders");

  // Row actions on a saved search: rename, share, open (filters come back).
  await main.getByRole("button", { name: "Actions for Big banks" }).click();
  // The row menu is never clipped by the table: its last item is fully on screen and clickable.
  const lastItem = page.getByRole("menuitem", { name: "Delete saved search" });
  await expect(lastItem).toBeInViewport({ ratio: 1 });
  expect(
    await lastItem.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return !!hit && el.contains(hit);
    }),
  ).toBe(true);
  await page.getByRole("menuitem", { name: "Rename" }).click();
  const ren = page.getByRole("dialog", { name: "Rename saved search" });
  await ren.getByLabel("Name").fill("Large banks");
  await ren.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("row", { name: /Large banks/ })).toBeVisible();
  await main.getByRole("button", { name: "Actions for Large banks" }).click();
  await page.getByRole("menuitem", { name: "Share with workspace" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Share" }).click();
  await expect(page.getByRole("row", { name: /Large banks/ })).toContainText("Shared");
  // A list can be made private too (new: list.set_visibility).
  await main.getByRole("button", { name: "Actions for Dubai CEOs" }).click();
  await page.getByRole("menuitem", { name: "Make private" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Make private" }).click();
  await expect(page.getByRole("row", { name: /Dubai CEOs/ })).toContainText("Private");
  await main.getByRole("link", { name: "Large banks" }).click();
  await expect(page).toHaveURL(/\/app\/companies\?.*industry=banking/);
  await expect(page).toHaveURL(/employees=100-/);
  await page.goBack();

  // Tabs from the sidebar keep their place in the URL.
  await page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "My lists" }).click();
  await expect(page).toHaveURL(/tab=mine/);
  await expect(tab(page, /^My lists/)).toHaveAttribute("aria-selected", "true");

  // Bulk delete with confirmation, across both resources.
  await page.goto("/app/lists");
  await main.getByRole("checkbox", { name: "Select Large banks" }).check();
  await main.getByRole("checkbox", { name: "Select Sharjah clinics" }).check();
  const bar = main.getByRole("region", { name: "Selected lists" });
  await bar.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByText("2 deleted")).toBeVisible();
  await expect(tab(page, /^All lists\s*3$/)).toBeVisible();

  // Grid view.
  await main.getByRole("button", { name: "Grid view" }).click();
  await expect(main.getByRole("link", { name: "Fintech firms" })).toBeVisible();
  await main.getByRole("button", { name: "Table view" }).click();

  // Every size: no sideways scrolling, accessible.
  for (const size of ["tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    await page.goto("/app/lists");
    await expect(main.getByRole("link", { name: "Fintech firms" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await axeClean(page);
    if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/lists-${size}.png`, fullPage: true });
  }
});
