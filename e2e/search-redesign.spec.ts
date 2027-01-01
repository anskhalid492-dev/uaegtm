// Search redesign (C-75, founder-approved preview 2026-12-18): one toolbar (saved searches, filters,
// keywords, Habibi, save search, sort, columns), job titles any-of, company headcount, business email,
// page size, "Page N of M", list membership on rows, and no unsupported controls.
// Runs after b2b.spec.ts (publishes the synthetic data) and habibi.spec.ts (leaves Habibi on, mock provider).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newCustomer, WCAG } from "./helpers";

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const settled = async (page: Page) => {
  await expect(page.getByText(/Searching…|Counting…/)).toHaveCount(0);
  await expect(page.locator('table[aria-busy="true"]')).toHaveCount(0);
};
const shot = async (page: Page, name: string, full = false) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/search-${name}.png`, fullPage: full });
};

test("Search redesign: toolbar, new filters, sort, page size, columns, saved searches, Habibi, list tags", async ({ page }) => {
  test.setTimeout(240_000);
  await newCustomer(page, "search.redesign@example.com", "Sara Search", "Search Redesign Co");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app/people");
  await settled(page);
  const main = page.getByRole("main");
  const rows = page.locator("tbody tr");

  // The toolbar has only supported controls.
  for (const name of ["Saved searches", "Research with Habibi"]) await expect(main.getByRole("button", { name })).toBeVisible();
  await expect(main.getByRole("button", { name: /^Filters/ })).toBeVisible();
  await expect(main.getByRole("button", { name: "Save search" })).toBeVisible();
  await expect(main.getByLabel("Sort results")).toHaveValue("name_asc");
  await expect(main.getByRole("button", { name: "Columns" })).toBeVisible();
  await expect(page.getByText(/Create workflow|Sequences|Buying intent|Lead score/i)).toHaveCount(0);
  await expect(main.getByRole("columnheader")).toHaveText([/^$/, /^Name$/, /^Job title$/, /^Company$/, /^Headcount$/, /^Location$/, /^Department$/, /^Company revenue$/, /^Technologies$/, /^Email$/, /^Phone$/, /^Handles$/]);
  await axeClean(page);
  await shot(page, "people-desktop");

  // Each filter list has its own small keyword search.
  const seniority = page.getByRole("complementary", { name: "Filters" }).getByRole("group", { name: "Seniority" });
  await seniority.getByLabel("Search seniority").fill("dir");
  await expect(seniority.getByRole("checkbox")).toHaveCount(1);
  await expect(seniority.getByRole("checkbox", { name: /^Director/ })).toBeVisible();
  await seniority.getByLabel("Search seniority").fill("zzz");
  await expect(seniority.getByText(/No seniority matches .zzz.\./)).toBeVisible();
  await seniority.getByLabel("Search seniority").fill("");

  // Page size and "Page N of M".
  await expect(rows).toHaveCount(50); // 50 by default (founder, 2026-12-18)
  await main.getByLabel("Rows per page").selectOption("25");
  await expect(page).toHaveURL(/per=25/);
  await settled(page);
  await expect(rows).toHaveCount(25);
  await expect(page.getByRole("navigation", { name: "Pagination" })).toContainText(/Showing 1–25 of [\d,]+ · Page 1 of \d+/);

  // Job titles: any of them, as removable chips; the URL carries them.
  const filters = page.getByRole("complementary", { name: "Filters" });
  const titles = filters.getByRole("group", { name: "Job titles" });
  await titles.getByLabel("Add a job title").fill("Director");
  await titles.getByLabel("Add a job title").press("Enter");
  await expect(page).toHaveURL(/title=Director/);
  const chips = page.getByRole("group", { name: "Active filters" });
  await expect(chips.getByText("Job title: Director")).toBeVisible();
  await settled(page);
  for (const t of await rows.locator("td:nth-child(3)").allTextContents()) expect(t.toLowerCase()).toContain("director");

  // Sort: a bounded order works for a small result set and is kept in the URL.
  await main.getByLabel("Sort results").selectOption("employees_desc");
  await expect(page).toHaveURL(/sort=employees_desc/);
  await settled(page);
  await expect(page.getByText("This sort order isn't available for this search")).toHaveCount(0);
  const heads = (await rows.locator("td:nth-child(5)").allTextContents()).map((t) => (t === "—" ? -1 : Number(t.replace(/,/g, ""))));
  for (let i = 1; i < heads.length; i++) if (heads[i] >= 0) expect(heads[i]).toBeLessThanOrEqual(heads[i - 1] < 0 ? Infinity : heads[i - 1]);

  // Save the search (private), clear the filters, then reopen it from Saved searches.
  await main.getByRole("button", { name: "Save search" }).click();
  const dlg = page.getByRole("dialog", { name: "Save search" });
  await dlg.getByLabel("Name").fill("Directors by size");
  await dlg.getByRole("button", { name: "Save search" }).click();
  await expect(page.getByText('Saved "Directors by size"')).toBeVisible();
  await page.getByRole("button", { name: /^Clear all/ }).click();
  await expect(page).not.toHaveURL(/title=/);
  await expect(page).toHaveURL(/sort=employees_desc/); // sort and page size aren't filters
  await main.getByRole("button", { name: "Saved searches" }).click();
  const saved = page.getByRole("region", { name: "Saved searches" });
  await expect(saved.getByRole("button", { name: /Directors by size/ })).toContainText("Only you");
  await saved.getByRole("button", { name: /Directors by size/ }).click();
  await expect(page).toHaveURL(/title=Director/);
  await expect(page).toHaveURL(/sort=employees_desc/);
  await page.getByRole("button", { name: /^Clear all/ }).click();
  await main.getByLabel("Sort results").selectOption("name_asc");
  await expect(page).not.toHaveURL(/sort=/);

  // Headcount and business email filters reach the URL and the server.
  const headcount = filters.getByRole("group", { name: "Headcount" });
  await headcount.getByRole("button", { name: /^Headcount/ }).click();
  await filters.getByLabel("Headcount: from").fill("1000");
  await filters.getByLabel("Headcount: from").press("Enter");
  await expect(page).toHaveURL(/employees=1000-/);
  await settled(page);
  for (const t of await rows.locator("td:nth-child(5)").allTextContents()) expect(Number(t.replace(/,/g, ""))).toBeGreaterThanOrEqual(1000);
  await filters.getByRole("group", { name: "Email" }).getByRole("button", { name: /^Email/ }).click();
  await filters.getByRole("group", { name: "Email" }).getByRole("checkbox", { name: "Business email" }).check();
  await expect(page).toHaveURL(/has=work_email/);
  await settled(page);
  await expect(page.getByText(/Check the search|Search is temporarily unavailable/)).toHaveCount(0);
  await page.getByRole("button", { name: /^Clear all/ }).click();

  // Typed keywords (C-101): technology, industry and place reach the URL as chips; exact names only.
  for (const [group, value, param] of [["Technologies", "Salesforce", "tech=Salesforce"], ["Industry", "Real estate", "industry=Real"], ["Location", "Dubai", "location=Dubai"]] as const) {
    const g = filters.getByRole("group", { name: group });
    const input = g.getByRole("textbox");
    if (!(await input.isVisible())) await g.getByRole("button", { name: new RegExp(`^${group}`) }).click();
    await input.fill(value);
    await input.press("Enter");
    await expect(page).toHaveURL(new RegExp(param));
  }
  await expect(page.getByRole("button", { name: /Remove.*Salesforce|Salesforce/ }).first()).toBeVisible();
  await settled(page);
  await expect(page.getByText(/Check the search|Search is temporarily unavailable/)).toHaveCount(0);
  await page.getByRole("button", { name: /^Clear all/ }).click();
  await expect(page).not.toHaveURL(/tech=/);

  // Columns: optional columns come and go; the choice is this browser's.
  await main.getByRole("button", { name: "Columns" }).click();
  await page.getByRole("region", { name: "Columns" }).getByRole("checkbox", { name: "Job function" }).check();
  await page.keyboard.press("Escape");
  await expect(main.getByRole("columnheader", { name: "Job function" })).toBeVisible();
  await page.reload();
  await expect(main.getByRole("columnheader", { name: "Job function" })).toBeVisible();

  // List membership shows on the row once a record is in a list.
  await settled(page);
  const req = page.waitForRequest((r) => r.url().endsWith("/api/app/b2b-search"));
  await page.reload();
  const ws = (JSON.parse((await req).postData() ?? "{}") as { workspaceId: string }).workspaceId;
  await settled(page);
  const href = (await rows.first().getByRole("link").first().getAttribute("href"))!;
  const ref = `b2b:${href.split("/").pop()}`;
  const made = (await page.evaluate(async (b) => (await fetch("/api/app/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) })).json(), { action: "list.create", workspaceId: ws, name: "Tagged", kind: "people", visibility: "private" })) as { list: { id: string } };
  await page.evaluate(async (b) => (await fetch("/api/app/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) })).json(), { action: "list.add", workspaceId: ws, listId: made.list.id, refs: [ref] });
  await page.reload();
  await settled(page);
  await expect(rows.first().getByText("1 list")).toBeVisible();

  // Research with Habibi: the answer becomes this page's filters.
  await main.getByRole("button", { name: "Research with Habibi" }).click();
  const habibi = page.getByRole("region", { name: "Research with Habibi" });
  await habibi.getByLabel("Message Habibi").fill("Find CEOs in Dubai.");
  await habibi.getByLabel("Message Habibi").press("Enter");
  await expect(page).toHaveURL(/\/app\/people\?.*seniority=c_suite/);
  await expect(page).toHaveURL(/emirate=AE-DU/);
  await expect(page.content()).resolves.not.toMatch(/OpenAI|Google Gemini|gpt-|gemini-/i);

  // Companies and Local businesses use the same toolbar with their own filters and sorts.
  await page.goto("/app/companies");
  await settled(page);
  await expect(main.getByLabel("Sort results")).toBeVisible();
  await expect(filters.getByRole("group", { name: "Job titles" })).toHaveCount(0);
  await axeClean(page);
  await shot(page, "companies-desktop");
  await page.goto("/app/search");
  await settled(page);
  // Local sorts: name, plus bounded rating and reviews; "Best match" only with keywords.
  const localSort = main.getByLabel("Sort results");
  await expect(localSort).toBeVisible();
  await expect(localSort.locator("option")).toHaveText(["Name A–Z", "Highest rated (up to 5,000)", "Most reviews (up to 5,000)"]);
  // Local businesses: no reveals; exports hold basic business details only (C-91 A).
  await expect(main.getByRole("button", { name: /Reveal/ })).toHaveCount(0);
  await axeClean(page);
  await shot(page, "local-desktop");

  // Phone and tablet: no sideways scrolling; filters in a drawer.
  for (const [w, h, name] of [
    [390, 844, "mobile"],
    [834, 1112, "tablet"],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/app/people");
    await settled(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await main.getByRole("button", { name: /^Filters/ }).click();
    await expect(page.getByRole("dialog", { name: "Filters" })).toBeVisible();
    await page.getByRole("dialog", { name: "Filters" }).getByRole("button", { name: "Show results" }).click();
    await axeClean(page);
    await shot(page, `people-${name}`, true);
  }
});
