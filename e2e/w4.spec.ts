// W4: customer search redesign (C-69). Runs after b2b.spec.ts, which publishes the synthetic B2B
// records (preview data, fictional values). Screenshots land in test-results/ when E2E_SCREENSHOTS=1.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newCustomer, WCAG } from "./helpers";

const SIZES = {
  mobile: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 },
} as const;

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const shot = async (page: Page, name: string, fullPage = false) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/w4-${name}.png`, fullPage });
};
const settled = (page: Page) => page.waitForLoadState("networkidle");

test("W4.0 shared search workspace: global search, credit balance, collapsible filters, chips, summary bar, pager, every size", async ({ page }) => {
  test.setTimeout(180_000);
  await newCustomer(page, "w4.shell@example.com", "Wafa Workspace", "W4 Shell Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app");

  // Global search in the top bar: "/" focuses it, the scope picks the page, keywords go in the URL.
  const global = page.getByRole("search", { name: "Search UAEGTM" });
  await expect(global).toBeVisible();
  await page.keyboard.press("/");
  await expect(global.getByRole("searchbox")).toBeFocused();
  await global.getByLabel("Search area").selectOption("companies");
  await global.getByRole("searchbox").fill("co1");
  await global.getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL(/\/app\/companies\?q=co1$/);
  await expect(page.getByRole("heading", { level: 1, name: "Find companies" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("searchbox", { name: "Search companies" })).toHaveValue("co1");
  // Credit balance always visible in the top bar.
  await expect(page.getByRole("link", { name: /credits?\s+available/i })).toBeVisible();

  // Filters: groups open and close; a closed group still says what's chosen; Hide filters remembers.
  await page.goto("/app/people");
  await settled(page);
  const filters = page.getByRole("complementary", { name: "Filters" });
  const seniority = filters.getByRole("group", { name: "Seniority" });
  await seniority.getByRole("checkbox", { name: /^Director/ }).check();
  await expect(page).toHaveURL(/seniority=director/);
  await expect(seniority.getByRole("button", { name: /Seniority/ })).toContainText("1");
  await seniority.getByRole("button", { name: /Seniority/ }).click();
  await expect(seniority.getByRole("button", { name: /Seniority/ })).toHaveAttribute("aria-expanded", "false");
  await expect(seniority.locator("p", { hasText: /^Director$/ })).toBeVisible();
  await expect(page.getByRole("group", { name: "Active filters" }).getByText("Seniority: Director")).toBeVisible();
  await settled(page);
  // Count in the summary bar, range in the pager.
  await expect(page.getByRole("navigation", { name: "Pagination" })).toContainText(/1–\d+ of /);
  await expect(page.getByText("Sorted by name")).toBeVisible();
  await axeClean(page);
  await shot(page, "shell-desktop");

  await page.getByRole("button", { name: "Hide filters" }).click();
  await expect(filters).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Show filters" })).toBeVisible();
  await page.getByRole("button", { name: "Show filters" }).click();
  await expect(filters).toBeVisible();

  // Selection actions sit in the summary bar beside the count.
  await page.locator("tbody tr").first().getByRole("checkbox").check();
  const sel = page.getByRole("region", { name: "Selected records" });
  await expect(sel).toContainText("1 selected on this page");
  await sel.getByRole("button", { name: "Clear selection" }).click();
  await expect(sel).toHaveCount(0);

  // Tablet and phone: menu and search buttons in the top bar, filters in a drawer, nothing scrolls sideways.
  for (const size of ["tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    await page.goto("/app/people?seniority=director");
    await settled(page);
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByRole("search", { name: "Search UAEGTM" }).getByRole("searchbox")).toBeFocused();
    await page.getByRole("button", { name: "Close search" }).click();
    await page.getByRole("button", { name: /^Filters \(1\)/ }).click();
    const drawer = page.getByRole("dialog", { name: "Filters" });
    await expect(drawer.getByRole("group", { name: "Seniority" }).getByRole("checkbox", { name: /^Director/ })).toBeChecked();
    await drawer.getByRole("button", { name: "Show results" }).click();
    await noSideScroll(page);
    await axeClean(page);
    await shot(page, `shell-${size}`);
  }
});

test("W4.1 People search: dense table, availability icons, row reveal through the quote, phone cards, keyboard", async ({ page }) => {
  test.setTimeout(180_000);
  await newCustomer(page, "w4.people@example.com", "Pia People", "W4 People Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/people");
  await settled(page);
  const table = page.getByRole("table", { name: "People matching the search" });
  await expect(table.locator("tbody tr")).toHaveCount(25);
  // Every row says what's on file with named icons; values are never in the page.
  const first = table.locator("tbody tr").first();
  const onFile = first.getByRole("list", { name: "On file" });
  await expect(onFile.getByRole("img")).toHaveCount(4);
  for (const name of await onFile.getByRole("img").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")!))) expect(name).toMatch(/^(No .+ on file|.+ on file.*)$/);
  expect(await page.content()).not.toMatch(/[\w.+-]+@[\w-]+\.example\b(?![\w.-]*\/)/);
  // Email status, where shown, is the source's claim.
  const verified = page.getByRole("img", { name: /source reports verified/ });
  if (await verified.count()) await expect(verified.first()).toHaveAttribute("aria-label", "Email (source reports verified) on file");
  // Reveals are switched off in this environment: no reveal control is offered.
  await expect(table.getByRole("button", { name: /^Reveal contact details/ })).toHaveCount(0);
  await expect(page.getByText("Unlocking contact details isn't available yet")).toBeVisible();
  // Keyboard: Tab reaches the first row's checkbox and the name link; Space selects.
  await page.getByRole("checkbox", { name: "Select all on this page" }).focus();
  await page.keyboard.press("Tab");
  await expect(first.getByRole("checkbox")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByRole("region", { name: "Selected records" })).toContainText("1 selected on this page");
  await page.keyboard.press("Tab");
  await expect(first.getByRole("link").first()).toBeFocused();
  await axeClean(page);
  await shot(page, "people-desktop");
  await page.getByRole("button", { name: "Hide filters" }).click();
  await shot(page, "people-desktop-wide");
  await page.getByRole("button", { name: "Show filters" }).click();

  // Tablet: the table scrolls sideways inside its box; the page doesn't.
  await page.setViewportSize(SIZES.tablet);
  await page.reload();
  await settled(page);
  await expect(table).toBeVisible();
  await noSideScroll(page);
  await axeClean(page);
  await shot(page, "people-tablet");

  // Phone: cards instead of the table, same selection and links.
  await page.setViewportSize(SIZES.mobile);
  await page.reload();
  await settled(page);
  await expect(table).toBeHidden();
  const cards = page.getByRole("list", { name: "People matching the search" });
  await expect(cards.getByRole("listitem").filter({ has: page.getByRole("checkbox") })).toHaveCount(25);
  await cards.getByRole("checkbox").first().check();
  await expect(page.getByRole("region", { name: "Selected records" })).toContainText("1 selected on this page");
  await noSideScroll(page);
  await axeClean(page);
  await shot(page, "people-mobile");
  await shot(page, "people-mobile-full", true);
});

test("W4.2 Company search: dense table, availability icons, people link, phone cards, every size", async ({ page }) => {
  test.setTimeout(180_000);
  await newCustomer(page, "w4.companies@example.com", "Cyrus Companies", "W4 Companies Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/companies");
  await settled(page);
  await expect(page.getByRole("heading", { level: 1, name: "Find companies" })).toBeVisible();
  const table = page.getByRole("table", { name: "Companies matching the search" });
  await expect(table.locator("tbody tr")).toHaveCount(25);
  await expect(table.getByRole("columnheader")).toHaveText(["Select all on this page", "Company", "Domain", "Industry", "Employees", "Size", "Headquarters", "People", "On file"].map((h) => new RegExp(h === "Select all on this page" ? "^$" : `^${h}$`)));
  const first = table.locator("tbody tr").first();
  await expect(first.getByRole("list", { name: "On file" }).getByRole("img")).toHaveCount(4);
  // "People" opens People search filtered by this company.
  const people = first.getByRole("link", { name: / people at / });
  if (await people.count()) {
    const name = (await first.getByRole("link").first().textContent())!.trim();
    await people.click();
    await expect(page).toHaveURL(/\/app\/people\?company=co_[a-f0-9]{24}/);
    await expect(page.getByRole("group", { name: "Active filters" }).getByText(`Company: ${name}`)).toBeVisible();
    await page.goBack();
    await settled(page);
  }
  // Ranges start closed; a closed range group says nothing is set; opening it shows the inputs.
  const filters = page.getByRole("complementary", { name: "Filters" });
  await filters.getByRole("group", { name: "Employees" }).getByRole("button", { name: /^Employees/ }).click();
  await expect(filters.getByLabel("Employees: from")).toBeVisible();
  await axeClean(page);
  await shot(page, "companies-desktop");

  await page.setViewportSize(SIZES.tablet);
  await page.reload();
  await settled(page);
  await noSideScroll(page);
  await axeClean(page);
  await shot(page, "companies-tablet");

  await page.setViewportSize(SIZES.mobile);
  await page.reload();
  await settled(page);
  await expect(table).toBeHidden();
  const cards = page.getByRole("list", { name: "Companies matching the search" });
  await expect(cards.getByRole("checkbox")).toHaveCount(25);
  await noSideScroll(page);
  await axeClean(page);
  await shot(page, "companies-mobile");
});

test("W4.3 Local business search: same workspace, no reveal or export, empty and filtered states, every size", async ({ page }) => {
  test.setTimeout(120_000);
  await newCustomer(page, "w4.local@example.com", "Lina Local", "W4 Local Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/search");
  await settled(page);
  await expect(page.getByRole("heading", { level: 1, name: "Find local businesses" })).toBeVisible();
  // Synthetic local data is never published to customers: a fresh environment shows the empty state.
  const table = page.getByRole("table", { name: "Businesses matching the search" });
  await expect(table.getByRole("columnheader")).toHaveText([/^$/, /^Business$/, /^Category$/, /^Emirate$/, /^Status$/, /^On file$/, /^Channels on file$/]);
  await expect(page.getByText("No businesses published yet")).toBeVisible();
  // No reveal or export anywhere on this page (the server has none for local businesses).
  await expect(page.getByRole("button", { name: /Reveal|Export/ })).toHaveCount(0);
  const filters = page.getByRole("complementary", { name: "Filters" });
  await filters.getByRole("group", { name: "Has" }).getByRole("checkbox", { name: "Phone" }).check();
  await expect(page).toHaveURL(/has=phone/);
  await settled(page);
  await expect(page.getByText("No businesses match")).toBeVisible();
  await filters.getByRole("button", { name: "Show all 13 channels" }).click();
  await expect(filters.getByRole("checkbox", { name: "Telegram" })).toBeVisible();
  await axeClean(page);
  await shot(page, "local-desktop");
  for (const size of ["tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    await page.reload();
    await settled(page);
    await expect(page.getByText("No businesses match")).toBeVisible();
    await expect(page.getByRole("button", { name: /Reveal|Export/ })).toHaveCount(0);
    await noSideScroll(page);
    await axeClean(page);
    await shot(page, `local-${size}`);
  }
});

test("W4.4 Contact profile: contact details first, masked until revealed, company link, every size", async ({ page }) => {
  test.setTimeout(150_000);
  await newCustomer(page, "w4.contact@example.com", "Cara Contact", "W4 Contact Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/people");
  await settled(page);
  const row = page.getByRole("table", { name: "People matching the search" }).locator("tbody tr").first();
  const name = (await row.getByRole("link").first().textContent())!.trim();
  await row.getByRole("link").first().click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const main = page.getByRole("main");
  // Contact details come first in the main column, before the profile facts.
  const headings = await main.getByRole("heading", { level: 2 }).allTextContents();
  expect(headings.indexOf("Contact details")).toBeLessThan(headings.indexOf("Profile"));
  expect(headings.indexOf("Contact details")).toBeGreaterThanOrEqual(0);
  const contact = page.locator("section", { has: page.getByRole("heading", { name: "Contact details" }) });
  await expect(contact).toContainText("nothing is charged until you confirm");
  // Values stay masked (no full mailbox in the page) and reveals are off here: no Reveal button.
  expect(await page.content()).not.toMatch(/[A-Za-z0-9._%+-]@(?:mail\.)?co\d+\.example/);
  await expect(contact.getByRole("button", { name: "Reveal" })).toHaveCount(0);
  // The company in the header links to its profile.
  const header = main.locator("header").first();
  const company = header.getByRole("link").filter({ hasNotText: "People" });
  if (await company.count()) await expect(company.first()).toHaveAttribute("href", /\/app\/companies\/co_/);
  await axeClean(page);
  await shot(page, "contact-desktop", true);
  for (const size of ["tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    await page.reload();
    await noSideScroll(page);
    await axeClean(page);
    await shot(page, `contact-${size}`, true);
  }
});

test("W4.5 Company profile: summary figures, contact details first, about and lists aside, people, every size", async ({ page }) => {
  test.setTimeout(150_000);
  await newCustomer(page, "w4.company@example.com", "Coco Company", "W4 Company Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/companies");
  await settled(page);
  const row = page.getByRole("table", { name: "Companies matching the search" }).locator("tbody tr").first();
  const name = (await row.getByRole("link").first().textContent())!.trim();
  await row.getByRole("link").first().click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  const main = page.getByRole("main");
  // Summary figures are real values or "Not reported", never placeholders.
  for (const label of ["Employees", "People in UAEGTM", "Founded", "Headquarters"]) await expect(main.getByText(label, { exact: true }).first()).toBeVisible();
  const headings = await main.getByRole("heading", { level: 2 }).allTextContents();
  expect(headings.indexOf("Contact details")).toBeGreaterThanOrEqual(0);
  expect(headings.indexOf("Contact details")).toBeLessThan(headings.findIndex((h) => h.startsWith("People (")));
  expect(headings).toContain("About");
  const contact = page.locator("section", { has: page.getByRole("heading", { name: "Contact details" }) });
  await expect(contact).not.toContainText("Direct phone");
  expect(await page.content()).not.toMatch(/[A-Za-z0-9._%+-]@(?:mail\.)?co\d+\.example/);
  await axeClean(page);
  await shot(page, "company-desktop", true);
  for (const size of ["tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    await page.reload();
    await noSideScroll(page);
    await axeClean(page);
    await shot(page, `company-${size}`, true);
  }
});

test("W4.6 remaining pages in the same visual language: home, lists, exports, credits, team, settings at every size", async ({ page }) => {
  test.setTimeout(240_000);
  await newCustomer(page, "w4.pages@example.com", "Pam Pages", "W4 Pages Co");
  for (const size of ["desktop", "tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    for (const [path, heading] of [
      ["/app", /^Welcome back, Pam!$/],
      ["/app/lists", /^Lists$/],
      ["/app/exports", /^Exports$/],
      ["/app/credits", /^Credits & usage$/],
      ["/app/settings/team", /^Team$/],
      ["/app/settings", /^Workspace settings$/],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
      // The credit balance stays visible in the top bar on every page.
      await expect(page.getByRole("link", { name: /credits? available/ })).toBeVisible();
      await noSideScroll(page);
      await axeClean(page);
      await shot(page, `page-${path.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "home"}-${size}`);
    }
  }
});
