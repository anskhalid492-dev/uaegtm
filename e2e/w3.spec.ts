import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminSignIn, newCustomer, ORIGIN, WCAG } from "./helpers";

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

test("W3.1 dashboard: figures from the database, warnings that lead somewhere, recent admin activity", async ({ page }) => {
  await adminSignIn(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin");
  const main = page.getByRole("main");
  for (const area of ["Customers", "Credits", "Billing", "Data sources", "Imports", "Backups"]) {
    await expect(main.getByRole("region", { name: area })).toBeVisible();
  }
  await expect(main.getByRole("heading", { name: "Needs attention" })).toBeVisible();
  // Every warning link opens a real admin page with a heading.
  const hrefs = await main.locator("section[aria-labelledby='warn-h'] a").evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
  for (const href of hrefs) {
    const res = await page.request.get(href);
    expect(res.status(), href).toBe(200);
  }
  if (hrefs.length === 0) await expect(main.getByText("Nothing needs attention right now.")).toBeVisible();
  await expect(main.getByRole("table", { name: "Last 10 admin actions, newest first" })).toBeVisible();
  await expect(main.getByRole("link", { name: "All audit logs" })).toHaveAttribute("href", "/admin/audit-logs");
  await shot(page, "dashboard-desktop", true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await shot(page, "dashboard-mobile", true);
});

test("W3.2 workspace page: credits summary, read-only roles, member spending limits with a reason and an audit entry", async ({ browser, page }) => {
  const owner = await (await browser.newContext()).newPage();
  await newCustomer(owner, "w3.limits@example.com", "Lima Limits", "Limits Co");
  await adminSignIn(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/admin/workspaces?q=${encodeURIComponent("Limits Co")}`);
  await page.getByRole("link", { name: "Limits Co", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Limits Co" })).toBeVisible();
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "Credits and transactions" })).toBeVisible();
  await expect(main.getByText("Spending allowed")).toBeVisible();
  await expect(main.getByText("they're read-only here", { exact: false })).toBeVisible();

  const table = main.getByRole("table", { name: /^Member spending limits/ });
  const row = table.getByRole("row", { name: /w3\.limits@example\.com/ });
  await expect(row).toContainText("No limit");
  await row.getByRole("button", { name: "Change limit for w3.limits@example.com" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Monthly limit (credits)").fill("25");
  await d.getByLabel("Reason").fill("too short");
  await expect(d.getByRole("button", { name: "Save limit" })).toBeDisabled();
  await d.getByLabel("Reason").fill("Owner asked to cap this seat for December");
  await axeClean(page);
  await shot(page, "member-limit-dialog");
  await d.getByRole("button", { name: "Save limit" }).click();
  await expect(d).toHaveCount(0);
  await expect(row).toContainText("25");
  await expect(row).toContainText("Allowed");

  // The server refuses a change without a meaningful reason, even if the page is bypassed.
  const wsId = page.url().split("/").pop()!;
  const res = await page.request.post("/api/admin/credits", {
    headers: { origin: ORIGIN, "content-type": "application/json" },
    data: { action: "set_member_limit", workspaceId: wsId, userId: "nobody", spendingEnabled: true, monthlyLimit: 1, reason: "x" },
  });
  expect(res.status()).toBe(400);

  await page.goto("/admin/audit-logs");
  await expect(page.getByRole("table").getByText("Member spending limit changed").first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/admin/workspaces/${wsId}`);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await axeClean(page);
  await owner.context().close();
});

test("W3.3 data sources: filters in the URL, a waiting-for-permission view, and publication readiness on the source", async ({ page }) => {
  await adminSignIn(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  const create = async (name: string) => {
    await page.goto("/admin/data-sources/new");
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Product").selectOption("local");
    await page.getByLabel("Real or synthetic").selectOption("synthetic");
    await page.getByLabel("Owner").fill("E2E tests");
    await page.getByLabel("How the data was collected").fill("Synthetic test data.");
    await page.getByRole("button", { name: "Add data source" }).click();
    await page.waitForURL(/\/admin\/data-sources\/[0-9a-f-]{36}$/);
  };
  await create("W3 pending source");
  // A new source starts pending: the page says what blocks publishing.
  await expect(page.getByRole("heading", { name: "Publication readiness" })).toBeVisible();
  await expect(page.getByText("Usage permission is still pending review.")).toBeVisible();
  await expect(page.getByText("Synthetic (test) data.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Imports from this source" })).toBeVisible();

  await page.goto("/admin/data-sources");
  await page.getByRole("link", { name: /^Waiting for permission \(\d+\)$/ }).click();
  await expect(page).toHaveURL(/usage=pending/);
  await expect(page.getByRole("link", { name: /^Waiting for permission/ })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("link", { name: "W3 pending source" })).toBeVisible();

  const form = page.getByRole("search", { name: "Filter data sources" });
  await form.getByLabel("Usage permission").selectOption("approved");
  await form.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/usage=approved/);
  await expect(page.getByRole("link", { name: "W3 pending source" })).toHaveCount(0);
  await form.getByLabel("Name or owner").fill("W3 pending");
  await form.getByLabel("Usage permission").selectOption("");
  await form.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByRole("link", { name: "W3 pending source" })).toBeVisible();
  await expect(page.getByText(/^1 (source|of \d+ sources match)$/)).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/admin\/data-sources$/);
  await axeClean(page);
});

test("W3.4 imports: status, product and source filters in the URL on Import center and Background jobs; no new controls", async ({ page }) => {
  await adminSignIn(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const path of ["/admin/imports", "/admin/jobs"]) {
    await page.goto(path);
    const form = page.getByRole("search", { name: "Filter imports" });
    await form.getByLabel("Status").selectOption("failed");
    await form.getByLabel("Product").selectOption("creator");
    await form.getByRole("button", { name: "Apply" }).click();
    await expect(page).toHaveURL(new RegExp(`${path}\\?status=failed&product=creator`));
    await expect(page.getByText("No imports match these filters.")).toBeVisible();
    await page.getByRole("link", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await axeClean(page);
  }
  // The source page links into the filtered list only when there are more than ten imports; the filter works directly.
  await page.goto("/admin/imports?source=not-a-source");
  await expect(page.getByRole("search", { name: "Filter imports" }).getByLabel("Data source")).toHaveValue("");
  await expect(page.getByRole("main").getByText("Refreshing a source isn't built yet", { exact: false })).toBeVisible();
});

test("W3.5 credits: shared filters, workspace history from the workspace page, accurate notices", async ({ browser, page }) => {
  const owner = await (await browser.newContext()).newPage();
  await newCustomer(owner, "w3.history@example.com", "Hal History", "History Co");
  await adminSignIn(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin/credits");
  await expect(page.getByText("Purchases and subscriptions arrive", { exact: false })).toHaveCount(0);
  const form = page.getByRole("search", { name: "Filter workspaces" });
  await form.getByLabel("Workspace name").fill("History Co");
  await form.getByLabel("Show").selectOption("blocked");
  await form.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/q=History\+Co&flag=blocked/);
  await expect(page.getByRole("link", { name: "History Co", exact: true })).toHaveCount(0);
  await page.getByRole("link", { name: "Clear filters" }).click();

  await page.goto(`/admin/workspaces?q=${encodeURIComponent("History Co")}`);
  await page.getByRole("link", { name: "History Co", exact: true }).click();
  await page.getByRole("link", { name: "Credit history" }).click();
  await expect(page).toHaveURL(/\/admin\/credits\/transactions\?workspace=/);
  await expect(page.getByRole("main").getByText("Workspace:")).toBeVisible();
  const tx = page.getByRole("search", { name: "Filter transactions" });
  await tx.getByLabel("Type").selectOption("grant");
  await tx.getByRole("button", { name: "Apply" }).click();
  // The workspace filter is kept when other filters change.
  await expect(page).toHaveURL(/workspace=[^&]+.*type=grant|type=grant.*workspace=/);
  await expect(page.getByRole("main").getByText("Workspace:")).toBeVisible();
  await axeClean(page);
  await page.getByRole("link", { name: "Show all workspaces" }).click();
  await expect(page).not.toHaveURL(/workspace=/);
  await owner.context().close();
});

