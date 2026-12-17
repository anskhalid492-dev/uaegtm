import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminSignIn, newCustomer, WCAG } from "./helpers";

// W2 customer application frontend, phase by phase. Everything here uses real server responses
// from fresh local databases: no sample records. Sizes: phone 390, tablet 768, desktop 1280.

test.describe.configure({ mode: "serial" });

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
const shot = async (page: Page, name: string, fullPage = true) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/w2-${name}.png`, fullPage });
};

async function setSpending(admin: Page, workspace: string, block: boolean) {
  await adminSignIn(admin);
  await admin.goto(`/admin/credits?q=${encodeURIComponent(workspace)}`);
  await admin.getByRole("link", { name: workspace, exact: true }).click();
  const label = block ? "Block spending" : "Allow spending";
  await admin.getByRole("button", { name: label }).click();
  const d = admin.getByRole("dialog");
  await d.getByLabel("Reason").fill(block ? "W2 e2e: spending paused check" : "W2 e2e: spending allowed again");
  await d.getByRole("button", { name: label }).click();
  await expect(d).toHaveCount(0);
}

test("W2.0 navigation: grouped sections with icons, current page marked, at every size", async ({ page }) => {
  await newCustomer(page, "w2.nav@example.com", "Nadia Nav", "W2 Nav Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/people");
  const sidebar = page.getByRole("complementary", { name: "Product navigation" });
  const nav = sidebar.getByRole("navigation", { name: "Workspace" });
  for (const [group, links] of [
    ["Search", ["People", "Companies", "Local businesses"]],
    ["Your work", ["Lists", "Exports"]],
    ["Workspace", ["Credits & usage", "Team", "Settings"]],
  ] as const) {
    const g = nav.getByRole("group", { name: group });
    await expect(g).toBeVisible();
    for (const l of links) await expect(g.getByRole("link", { name: l, exact: true })).toBeVisible();
  }
  await expect(nav.getByRole("link", { name: "People", exact: true })).toHaveAttribute("aria-current", "page");
  // Icons are decorative: the link names stay plain words.
  await expect(nav.getByRole("link", { name: "People", exact: true }).locator("svg")).toHaveAttribute("aria-hidden", "true");
  await noSideScroll(page);
  await axeClean(page);
  await shot(page, "nav-desktop", false);

  for (const size of ["tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    await page.goto("/app/companies");
    await page.getByRole("button", { name: "Open navigation" }).click();
    const drawer = page.getByRole("dialog", { name: "Navigation" });
    await expect(drawer.getByRole("group", { name: "Search" }).getByRole("link", { name: "Companies" })).toHaveAttribute("aria-current", "page");
    await axeClean(page);
    await shot(page, `nav-${size}`, false);
    await page.keyboard.press("Escape");
    await noSideScroll(page);
  }
});

test("W2.0 detail pages: breadcrumbs on desktop, a back link on phones, and a clear not-found state", async ({ page }) => {
  await newCustomer(page, "w2.crumbs@example.com", "Bilal Crumbs", "W2 Crumbs Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/lists");
  await page.getByRole("button", { name: "New list" }).click();
  await page.getByRole("dialog", { name: "New list" }).getByLabel("Name", { exact: true }).fill("Abu Dhabi prospects");
  await page.getByRole("dialog", { name: "New list" }).getByRole("button", { name: "Create list" }).click();
  await page.getByRole("link", { name: "Abu Dhabi prospects" }).click();
  await expect(page.getByRole("heading", { name: "Abu Dhabi prospects", level: 1 })).toBeVisible();
  const crumbs = page.getByRole("main").getByRole("navigation", { name: "Breadcrumb" });
  await expect(crumbs.getByRole("link", { name: "Lists" })).toBeVisible();
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText("Abu Dhabi prospects");
  await axeClean(page);
  const listUrl = page.url();

  for (const size of ["tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    await page.goto(listUrl);
    // Below desktop only the way back shows; the page title names the page.
    await expect(crumbs.getByRole("link", { name: "Lists" })).toBeVisible();
    await expect(crumbs.locator('[aria-current="page"]')).toBeHidden();
    await noSideScroll(page);
    await axeClean(page);
    await shot(page, `list-detail-${size}`, false);
  }
  await page.getByRole("main").getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Lists" }).click();
  await expect(page).toHaveURL(/\/app\/lists$/);

  // Records that don't exist (or belong to someone else) say so and offer a way back.
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/lists/does-not-exist");
  await expect(page.getByText("This list isn't available")).toBeVisible();
  await expect(page.getByRole("link", { name: "All lists" })).toBeVisible();
  await page.goto("/app/people/ct_000000000000000000000000");
  await expect(page.getByText("This person isn't available")).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to People" })).toBeVisible();
  await axeClean(page);
});

test("W2.0 paused spending: every customer page says so, and it clears when UAEGTM allows spending again", async ({ browser, page }) => {
  const owner = await (await browser.newContext()).newPage();
  await newCustomer(owner, "w2.paused@example.com", "Pari Paused", "W2 Paused Co");
  await expect(owner.getByText("Credit spending is paused")).toHaveCount(0);

  await setSpending(page, "W2 Paused Co", true);
  for (const path of ["/app", "/app/people", "/app/lists", "/app/credits"]) {
    await owner.goto(path);
    await expect(owner.getByRole("status").filter({ hasText: "Credit spending is paused" })).toBeVisible();
  }
  // The banner names the support address from settings, not a hardcoded one.
  await expect(owner.getByText(/Contact \S+@\S+ to resolve it/)).toBeVisible();
  await axeClean(owner);
  await owner.setViewportSize(SIZES.mobile);
  await noSideScroll(owner);
  await shot(owner, "spending-paused-mobile", false);

  await setSpending(page, "W2 Paused Co", false);
  await owner.reload();
  await expect(owner.getByText("Credit spending is paused")).toHaveCount(0);
});

test("W2.1 dashboard: a new workspace sees empty states and real figures, quick search opens the right page", async ({ page }) => {
  await newCustomer(page, "w2.home@example.com", "Hana Home", "W2 Home Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "Welcome, Hana", level: 1 })).toBeVisible();
  // Real figures from this workspace (all zero for a new one), never examples.
  await expect(page.getByText("Credits available", { exact: true }).locator("..")).toContainText("0");
  for (const label of ["Saved people", "Saved companies", "Saved businesses"]) await expect(page.getByText(label, { exact: true }).locator("..")).toContainText("0");
  await expect(page.getByText("No lists yet")).toBeVisible();
  await expect(page.getByText("No exports yet")).toBeVisible();
  await expect(page.getByRole("link", { name: "Invite them to W2 Home Co" })).toBeVisible();
  await noSideScroll(page);
  await axeClean(page);
  await shot(page, "home-desktop");

  // A list made here shows up on the dashboard.
  await page.goto("/app/lists");
  await page.getByRole("button", { name: "New list" }).click();
  await page.getByRole("dialog", { name: "New list" }).getByLabel("Name", { exact: true }).fill("Sharjah logistics");
  await page.getByRole("dialog", { name: "New list" }).getByRole("button", { name: "Create list" }).click();
  await expect(page.getByRole("link", { name: "Sharjah logistics" })).toBeVisible();
  await page.goto("/app");
  await expect(page.getByRole("link", { name: "Sharjah logistics" })).toBeVisible();
  await expect(page.getByText("No lists yet")).toHaveCount(0);

  // Quick search: choose where, type, and land on that search with the words in the URL.
  await page.getByRole("group", { name: "Search in" }).getByText("Companies", { exact: true }).click();
  await expect(page.getByRole("radio", { name: "Companies" })).toBeChecked();
  await page.getByRole("searchbox", { name: "Search companies" }).fill("Gulf Freight");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/\/app\/companies\?q=Gulf\+Freight|\/app\/companies\?q=Gulf%20Freight/);
  await page.goto("/app");
  await page.getByRole("searchbox", { name: "Search people" }).fill("finance");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/app\/people\?q=finance/);

  for (const size of ["tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    await page.goto("/app");
    await noSideScroll(page);
    await axeClean(page);
    await shot(page, `home-${size}`);
  }
});

test("W2.7 local businesses: shared search frame, URL filters, no reveal or export, at every size", async ({ page }) => {
  await newCustomer(page, "w2.local@example.com", "Laith Local", "W2 Local Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/search");
  await page.waitForLoadState("networkidle");
  // Synthetic local data is never published to customers, so a fresh environment has none.
  await expect(page.getByText("No businesses published yet")).toBeVisible();
  const filters = page.getByRole("complementary", { name: "Filters" });
  const chips = page.getByRole("group", { name: "Active filters" });

  await filters.getByRole("group", { name: "Emirate" }).getByRole("button", { name: "Exclude Dubai" }).click();
  await expect(page).toHaveURL(/emirate_not=/);
  await expect(chips.getByText("Exclude Emirate: Dubai")).toBeVisible();
  await filters.getByRole("group", { name: "Has" }).getByRole("checkbox", { name: "WhatsApp" }).check();
  await expect(page).toHaveURL(/has=whatsapp/);
  await page.waitForLoadState("networkidle");
  await expect(page.getByText("No businesses match")).toBeVisible();
  await page.reload();
  await expect(chips.getByText("Has: WhatsApp")).toBeVisible();
  // Local businesses have no reveal or export on the server, so none is offered.
  await expect(page.getByRole("button", { name: /Reveal|Export/ })).toHaveCount(0);
  await axeClean(page);
  await shot(page, "local-desktop", false);
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).not.toHaveURL(/emirate_not|has=/);

  // A business that isn't published says so.
  await page.goto("/app/search/loc_000000000000000000000000");
  await expect(page.getByText("This business isn't available")).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to Local businesses" })).toBeVisible();

  for (const size of ["tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    await page.goto("/app/search?has=website");
    await page.getByRole("button", { name: /^Filters \(1\)/ }).click();
    const drawer = page.getByRole("dialog", { name: "Filters" });
    await expect(drawer.getByRole("checkbox", { name: "Website" })).toBeChecked();
    await drawer.getByRole("button", { name: "Show results" }).click();
    await noSideScroll(page);
    await axeClean(page);
    await shot(page, `local-${size}`, false);
  }
});

test("W2.8 settings, team and account: sections, saved message, roles explained, sign out from the account page", async ({ page }) => {
  await newCustomer(page, "w2.settings@example.com", "Sara Settings", "W2 Settings Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/settings");
  await expect(page.getByRole("heading", { name: "Workspace details" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Leave or delete" })).toBeVisible();
  // The only owner can't leave, and is told why.
  await expect(page.getByText("You're the only owner, so you can't leave.")).toBeVisible();
  await page.getByLabel("Website").fill("https://w2settings.example");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Workspace details saved.")).toBeVisible();
  await axeClean(page);
  await shot(page, "settings-desktop");

  await page.goto("/app/settings/team");
  await expect(page.getByRole("heading", { name: "What each role can do" })).toBeVisible();
  await expect(page.getByRole("row", { name: /Sara Settings/ })).toContainText("Owner");
  await axeClean(page);
  await shot(page, "team-desktop");

  for (const size of ["tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    for (const path of ["/app/settings", "/app/settings/team", "/app/account"]) {
      await page.goto(path);
      await noSideScroll(page);
      await axeClean(page);
    }
    await shot(page, `account-${size}`, false);
  }
  // On a phone, signing out is on the account page itself, not only in the menu.
  await page.getByRole("button", { name: "Sign out of this device" }).click();
  await expect(page).toHaveURL(/\/sign-in/);
});
