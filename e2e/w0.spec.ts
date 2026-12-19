import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminSignIn, newCustomer, WCAG } from "./helpers";

// W0 shared design system: keyboard behaviour of the interactive components, responsive layouts
// (phone 390, tablet 768, desktop 1280) of the admin reference page and the customer app shell,
// and accessibility at each size. Screenshots for review when E2E_SCREENSHOTS is set.
test.describe.configure({ mode: "serial" });

const SIZES = { mobile: { width: 390, height: 844 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1280, height: 900 } } as const;

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const noSideScroll = async (page: Page) => {
  const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));
  expect(scroll, "page must not scroll sideways").toBeLessThanOrEqual(width);
};
const shot = async (page: Page, name: string, fullPage = true) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/w0-${name}.png`, fullPage });
};

test("reference page: every interactive W0 component works from the keyboard", async ({ page }) => {
  await adminSignIn(page);
  await page.goto("/admin/design-system");
  await expect(page.getByRole("heading", { name: "Design system", level: 1 })).toBeVisible();

  // Tabs: arrows move and select; the panel follows.
  const tabs = page.getByRole("tablist", { name: "Example sections" });
  await tabs.getByRole("tab", { name: "Overview" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.getByRole("tab", { name: "People" })).toBeFocused();
  await expect(tabs.getByRole("tab", { name: "People" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel", { name: "People" })).toContainText("People content.");
  await page.keyboard.press("End");
  await expect(tabs.getByRole("tab", { name: "Activity" })).toBeFocused();
  await page.keyboard.press("Home");
  await expect(tabs.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");

  // Menu: Enter opens and focuses the first item; arrows move; Esc closes and returns focus.
  const menuButton = page.getByRole("button", { name: "Actions for Example Trading LLC" });
  await menuButton.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu", { name: "Actions for Example Trading LLC" });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "Open profile" })).toBeFocused();
  await shot(page, "menu-open", false);
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("menuitem", { name: "Add to list" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(menu.getByRole("menuitem", { name: "Remove from list" })).toBeFocused();
  await page.keyboard.press("ArrowDown"); // wraps
  await expect(menu.getByRole("menuitem", { name: "Open profile" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(menuButton).toBeFocused();
  // A click outside closes it too.
  await menuButton.click();
  await expect(menu).toBeVisible();
  await page.getByRole("heading", { name: "Icons" }).click();
  await expect(menu).toHaveCount(0);

  // Tooltip: shown on keyboard focus, linked to its trigger, hidden with Esc.
  const info = page.getByRole("button", { name: "About credits" });
  await info.focus();
  await expect(page.getByRole("tooltip")).toHaveText("Credits are shared by everyone in the workspace");
  await expect(info).toHaveAttribute("aria-describedby", /.+/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tooltip")).toBeHidden();

  // Dialog: opens with focus inside, Esc closes, focus returns to the opener.
  const rename = page.getByRole("button", { name: "Rename list" });
  await rename.click();
  const dialog = page.getByRole("dialog", { name: "Rename list" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("List name")).toHaveValue("Dubai logistics");
  await shot(page, "dialog-open", false);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(rename).toBeFocused();

  // Drawer: same rules; the Close button works.
  const preview = page.getByRole("button", { name: "Preview company" });
  await preview.click();
  const drawer = page.getByRole("dialog", { name: "Example Trading LLC" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByText("Logistics")).toBeVisible();
  await shot(page, "drawer-open", false);
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(preview).toBeFocused();
  await preview.click();
  await drawer.getByRole("button", { name: "Close" }).click();
  await expect(drawer).toBeHidden();

  // Confirm dialog (now built on Dialog) still names its action and closes on Esc.
  await page.getByRole("button", { name: "Delete example" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete this example?" });
  await expect(confirm.getByRole("button", { name: "Delete example" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(confirm).toBeHidden();

  // Toast: announced in a live region, dismissible.
  await page.getByRole("button", { name: "Show a success toast" }).click();
  const toast = page.getByRole("status").filter({ hasText: "Saved 24 companies to Dubai logistics" });
  await expect(toast).toBeVisible();
  await shot(page, "toast", false);
  await toast.getByRole("button", { name: "Dismiss notification" }).click();
  await expect(toast).toHaveCount(0);

  // Filters: chips say what they do and can be removed; search clears.
  const filters = page.getByRole("region", { name: "Search and filters" });
  await expect(filters.getByText("Exclude Jurisdiction: Free zone")).toBeVisible();
  await filters.getByRole("button", { name: "Remove filter Exclude Jurisdiction: Free zone" }).click();
  await expect(filters.getByText("Exclude Jurisdiction: Free zone")).toHaveCount(0);
  await filters.getByRole("button", { name: "Clear filters" }).click();
  await expect(filters.getByRole("group", { name: "Active filters" })).toHaveCount(0);
  const search = filters.getByRole("searchbox", { name: "Search companies" });
  await search.fill("logistics");
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(search).toHaveValue("");

  // Steps and breadcrumbs expose the current position.
  await expect(page.getByRole("navigation", { name: "Example purchase steps" }).locator('[aria-current="step"]')).toContainText("Pay with Stripe");
  await expect(page.getByRole("main").getByRole("navigation", { name: "Breadcrumb" }).locator('[aria-current="page"]')).toHaveText("Duplicates & branches");
});

for (const [name, size] of Object.entries(SIZES)) {
  test(`reference page and admin shell at ${name} width (${size.width}px)`, async ({ page }) => {
    await page.setViewportSize(size);
    await adminSignIn(page);
    await page.goto("/admin/design-system");
    await expect(page.getByRole("heading", { name: "Design system", level: 1 })).toBeVisible();
    await noSideScroll(page);
    // The top bar always shows the current page readably (it must never shrink to nothing).
    const current = page.getByRole("banner").getByRole("navigation", { name: "Breadcrumb" }).locator('[aria-current="page"]');
    await expect(current).toBeVisible();
    expect((await current.boundingBox())!.width).toBeGreaterThan(60);
    await axeClean(page);
    const menuButton = page.getByRole("button", { name: "Open navigation" });
    if (size.width < 1024) {
      await expect(menuButton).toBeVisible();
      await menuButton.click();
      await expect(page.getByRole("navigation", { name: "Admin navigation" }).or(page.getByRole("complementary", { name: "Admin navigation" }))).toBeVisible();
      await shot(page, `admin-menu-${name}`, false);
      // The dimmed area beside the open menu closes it (click where the menu doesn't cover).
      await page.getByRole("button", { name: "Close navigation" }).click({ position: { x: size.width - 20, y: size.height / 2 } });
      await expect(menuButton).toBeVisible();
    } else {
      await expect(menuButton).toBeHidden();
    }
    await shot(page, `reference-${name}`);
  });
}

test("customer app shell: sidebar on desktop, drawer on tablet and phone", async ({ page }) => {
  await newCustomer(page, "w0.shell@example.com", "Wafa Shell", "W0 Shell Co");

  // Desktop: the sidebar is a column; no menu button; the current page is marked.
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/credits");
  const sidebar = page.getByRole("complementary", { name: "Product navigation" });
  await expect(sidebar).toBeVisible();
  await expect(page.getByRole("button", { name: "Open navigation" })).toBeHidden();
  await expect(sidebar.getByRole("link", { name: "Credits & usage" })).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Available").first()).toBeVisible(); // StatCard figures
  await noSideScroll(page);
  await axeClean(page);
  await shot(page, "app-desktop");

  for (const [name, size] of [
    ["tablet", SIZES.tablet],
    ["mobile", SIZES.mobile],
  ] as const) {
    await page.setViewportSize(size);
    await page.goto("/app/credits");
    await expect(sidebar).toBeHidden();
    const open = page.getByRole("button", { name: "Open navigation" });
    await expect(open).toBeVisible();
    await noSideScroll(page);
    await axeClean(page);
    await shot(page, `app-${name}`, false);
    // The drawer holds the same navigation; Esc closes it and focus returns to the menu button.
    await open.click();
    const nav = page.getByRole("dialog", { name: "Navigation" });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole("link", { name: "Credits & usage" })).toHaveAttribute("aria-current", "page");
    await shot(page, `app-${name}-menu`, false);
    await page.keyboard.press("Escape");
    await expect(nav).toBeHidden();
    await expect(open).toBeFocused();
    // Choosing a link navigates and closes the drawer.
    await open.click();
    await nav.getByRole("link", { name: "Saved lists", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/lists$/);
    await expect(nav).toBeHidden();
  }
});
