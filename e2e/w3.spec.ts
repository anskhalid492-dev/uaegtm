import AxeBuilder from "@axe-core/playwright";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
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
  "/admin/settings", ...["platform", "branding", "behaviour", "security", "administrators", "notifications", "email", "billing", "data", "integrations", "localization", "seo", "maintenance"].map((s) => `/admin/settings/${s}`), "/admin/launch-controls", "/admin/audit-logs", "/admin/backups", "/admin/design-system",
  "/admin/subscriptions", "/admin/dodo-payments", "/admin/data-refresh", "/admin/billing", "/admin/billing/orders", "/admin/billing/payments", "/admin/billing/reviews", "/admin/billing/reviews?status=decided", "/admin/billing/events", "/admin/security",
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
  await expect(page.getByRole("navigation", { name: "Billing" })).toBeVisible();
  // Old Finance entries that suggested plans and providers are gone.
  await page.goto("/admin/pricing-plans");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Pricing plans");
});

test("General settings centre: every section from the backend, search, links to where each setting is changed, no secrets", async ({ page }) => {
  await adminSignIn(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/admin/settings");
  await expect(page.getByRole("heading", { level: 1, name: "General settings" })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Settings sections" });
  await expect(nav.getByRole("link")).toHaveCount(14);
  await page.getByRole("searchbox", { name: "Search settings" }).fill("backup retention");
  await page.getByRole("link", { name: /Backup retention/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Data & retention" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Change backup retention" })).toHaveAttribute("href", "/admin/backups");
  // The contact email is the one setting edited on these pages, through its existing service.
  await page.goto("/admin/settings/platform");
  const field = page.getByLabel("Contact email");
  await field.fill("support@example.com");
  await expect(page.getByText("Unsaved change")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(field).toHaveValue("hello@uaegtm.com");
  // Secrets are reported as set or not set, never shown.
  await page.goto("/admin/settings/integrations");
  await expect(page.getByText("Suppression hashing key")).toBeVisible();
  expect(await page.content()).not.toMatch(/sk_(test|live)_[A-Za-z0-9]{6,}/);
  expect((await page.request.get("/admin/settings/not-a-section")).status()).toBe(404);
});

test("Table columns: an admin can hide a column; the choice stays in this browser and can be undone", async ({ page }) => {
  await adminSignIn(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/admin/imports");
  const table = page.getByRole("table", { name: "Import jobs, newest first" });
  await expect(table.getByRole("columnheader", { name: "Rejected" })).toBeVisible();
  await page.getByText("Columns", { exact: true }).click();
  await page.getByRole("checkbox", { name: "Rejected" }).uncheck();
  await expect(table.getByRole("columnheader", { name: "Rejected" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("table", { name: "Import jobs, newest first" }).getByRole("columnheader", { name: "Rejected" })).toHaveCount(0);
  await page.getByText(/^Columns \(/).click();
  await page.getByRole("button", { name: "Show all columns" }).click();
  await expect(page.getByRole("table", { name: "Import jobs, newest first" }).getByRole("columnheader", { name: "Rejected" })).toBeVisible();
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
  // Activity charts: real daily totals, with a range switch that keeps the page.
  await expect(main.getByRole("img", { name: /^Workspaces created: \d+ workspaces over the last 30 days/ })).toBeVisible();
  await main.getByRole("navigation", { name: "Activity range" }).getByRole("link", { name: "7 days" }).click();
  await expect(main.getByRole("img", { name: /over the last 7 days/ }).first()).toBeVisible();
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
  await expect(main.getByText("Allowed", { exact: true })).toBeVisible();
  // Member limits live on the Credits & spending tab (workspace management, 2026-12-20).
  await main.getByRole("link", { name: "Credits & spending" }).click();
  await expect(main.getByRole("heading", { name: "Workspace monthly limit" })).toBeVisible();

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
  const wsId = page.url().split("/").pop()!.split("?")[0];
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
  await expect(page.getByRole("navigation", { name: "Views" }).getByRole("link", { name: /^Waiting for permission/ })).toHaveAttribute("aria-current", "page");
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

test("W3.6 billing: overview with inferred reconciliation, read-only lists with filters, honest provider status", async ({ page }) => {
  await adminSignIn(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin/billing");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Reconciliation (inferred)" })).toBeVisible();
  await expect(main.getByText("its run results aren't stored, so this is not a reconciliation result", { exact: false })).toBeVisible();
  await expect(main.getByText("Not connected (deferred)")).toBeVisible();
  await expect(main.getByText("Subscriptions and Dodo Payments are deferred", { exact: false })).toBeVisible();
  // No control on this page changes billing settings; the only buttons are the Stripe key panel's (C-147).
  await expect(main.getByText("Stripe connection", { exact: true })).toBeVisible();
  const buttons = await main.getByRole("button").allTextContents();
  expect(buttons.every((t) => /save|check|remove|cancel/i.test(t))).toBe(true);
  for (const [tab, empty] of [["Orders", "No orders"], ["Payments", "No payments"], ["Reviews", "No reviews"], ["Payment events", "No payment events"]] as const) {
    await page.getByRole("navigation", { name: "Billing" }).getByRole("link", { name: tab }).click();
    await expect(page.getByRole("navigation", { name: "Billing" }).getByRole("link", { name: tab })).toHaveAttribute("aria-current", "page");
    await expect(main.getByText(empty, { exact: true })).toBeVisible();
  }
  await page.goto("/admin/billing/events");
  const f = page.getByRole("search", { name: "Filter payment events" });
  await f.getByLabel("Status").selectOption("failed");
  await f.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/status=failed/);
  await page.goto("/admin/billing/orders?status=bogus");
  await expect(page.getByRole("search", { name: "Filter orders" }).getByLabel("Status")).toHaveValue("");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByText("Orders")).toBeVisible();
  // Billing reads stay admin-only.
  const anon = await page.context().browser()!.newContext();
  const res = await (await anon.newPage()).request.get(`${ORIGIN}/admin/billing/payments`, { maxRedirects: 0 });
  expect(await res.text()).not.toContain("Verified payments, with the credits each one granted");
  await anon.close();
});

// Synthetic billing records written straight into the local e2e core database (no provider exists
// here): one paid order, its payment on a real admin-granted allocation, an open take-back review and
// a failed event. Fictional ids only.
function seedSql(sql: string) {
  const r = spawnSync("npx", ["wrangler", "d1", "execute", "uaegtm-db", "--local", "--persist-to", ".wrangler/e2e-state", "-c", ".wrangler-e2e.json", "--command", sql], { encoding: "utf8" });
  if (r.status !== 0) throw new Error(r.stderr || r.stdout);
}

test("W3.6 billing records: payment page with refunds, take-back basis and reviews; decide through the existing action, audited", async ({ browser, page }) => {
  const owner = await (await browser.newContext()).newPage();
  await newCustomer(owner, "w3.billing@example.com", "Bea Billing", "Billing Co");
  await adminSignIn(page);
  await page.goto(`/admin/workspaces?q=${encodeURIComponent("Billing Co")}`);
  await page.getByRole("link", { name: "Billing Co", exact: true }).click();
  await page.waitForURL(/\/admin\/workspaces\/[\w-]+$/);
  const ws = page.url().split("/").pop()!;
  const grant = await page.request.post("/api/admin/credits", { headers: { origin: ORIGIN, "content-type": "application/json" }, data: { action: "grant", workspaceId: ws, source: "purchase", credits: 100, reason: "E2E synthetic purchase", idempotencyKey: `w36-${ws}` } });
  expect(grant.status()).toBe(200);
  const at = new Date().toISOString();
  seedSql(`
    INSERT INTO billing_orders (id, workspace_id, user_id, idempotency_key, pack_id, price_id, provider, credits, amount_minor, currency, mode, environment, status, created_at, updated_at, paid_at)
      VALUES ('ord_e2e_w36', '${ws}', 'e2e', 'w36', 'pack_100', 'bpr_stripe_100_v1', 'stripe', 100, 1000, 'AED', 'test', 'development', 'paid', '${at}', '${at}', '${at}');
    INSERT INTO billing_payments (id, workspace_id, order_id, provider, provider_payment_id, amount_minor, currency, credits_granted, credit_lot_id, ledger_entry_id, refunded_minor, created_at, updated_at)
      VALUES ('pay_e2e_w36', '${ws}', 'ord_e2e_w36', 'stripe', 'pi_e2e_w36', 1000, 'AED', 100,
        (SELECT id FROM credit_lots WHERE workspace_id = '${ws}' LIMIT 1), (SELECT id FROM credit_ledger WHERE workspace_id = '${ws}' AND type = 'grant' LIMIT 1), 500, '${at}', '${at}');
    INSERT INTO billing_refunds (id, payment_id, workspace_id, provider, provider_refund_id, amount_minor, currency, status, initiated_by, reason, idempotency_key, created_at, updated_at)
      VALUES ('ref_e2e_w36', 'pay_e2e_w36', '${ws}', 'stripe', 're_e2e', 500, 'AED', 'succeeded', 'admin@example.com', 'E2E refund', 'w36r', '${at}', '${at}');
    INSERT INTO billing_reviews (id, workspace_id, payment_id, kind, source_ref, proposed_credits, basis, created_at)
      VALUES ('rev_e2e_w36', '${ws}', 'pay_e2e_w36', 'refund_takeback', 'ref_e2e_w36', 50, '{"granted":100,"paid":1000,"refunded":500,"lostDisputes":0,"approved":0,"waived":0,"open":0,"cap":50,"proposal":50}', '${at}');
    INSERT INTO billing_events (id, provider, event_id, type, mode, object_id, received_at, status, attempts, last_error)
      VALUES ('bev_e2e_w36', 'stripe', 'evt_e2e_w36', 'charge.refunded', 'test', 'ch_e2e', '${at}', 'failed', 5, 'provider_unavailable');
  `);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin/billing");
  await expect(page.getByRole("main").getByRole("listitem").filter({ hasText: "reviews waiting for a decision" }).getByRole("link", { name: /^Review/ })).toBeVisible();
  await page.goto("/admin/billing/payments/pay_e2e_w36");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { name: "Take-back basis" })).toBeVisible();
  await expect(main.getByRole("table", { name: "Refunds of this payment" })).toContainText("E2E refund");
  await expect(main.getByText("Take back credits after a refund")).toBeVisible();
  await axeClean(page);
  // Refund dialog: needs an amount within what's left, a reason and the confirmation tick. Not sent here.
  await main.getByRole("button", { name: "Refund…" }).click();
  const rd = page.getByRole("dialog");
  await rd.getByLabel("Amount (AED)").fill("6.00");
  await expect(rd.getByText("Enter an amount from 0.01 to 5.00.")).toBeVisible();
  await expect(rd.getByRole("button", { name: "Send refund" })).toBeDisabled();
  await rd.getByRole("button", { name: "Cancel" }).click();

  // Decide: dismiss with a reason, through the existing action.
  await page.goto("/admin/billing/reviews");
  await page.getByRole("button", { name: "Decide review rev_e2e_w36" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Dismiss (no credits move)").check();
  await d.getByLabel("Reason").fill("short");
  await expect(d.getByRole("button", { name: "Dismiss review" })).toBeDisabled();
  await d.getByLabel("Reason").fill("E2E synthetic review dismissed");
  await d.getByRole("button", { name: "Dismiss review" }).click();
  await expect(d).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Decide review rev_e2e_w36" })).toHaveCount(0);
  await page.goto("/admin/billing/reviews?status=decided");
  await expect(page.getByRole("main").getByText("E2E synthetic review dismissed", { exact: false })).toBeVisible();
  await page.goto("/admin/audit-logs");
  await expect(page.getByRole("table").getByText("Billing review decided", { exact: false }).first()).toBeVisible();

  // Failed event: a Retry control opens a confirmation (not sent: there is no provider here).
  await page.goto("/admin/billing/events?status=failed");
  await page.getByRole("button", { name: "Retry event evt_e2e_w36" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Retry event" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/admin/billing", "/admin/billing/payments/pay_e2e_w36", "/admin/billing/reviews?status=decided", "/admin/billing/events"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), path).toBe(true);
    await axeClean(page);
  }
  await owner.context().close();
});

test("W3.7 audit log: filters by admin, action group, target and date in the URL; health check runs are recorded; failures surfaced", async ({ page }) => {
  await adminSignIn(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/admin/system-health");
  await expect(page.getByRole("heading", { name: "Failures elsewhere" })).toBeVisible();
  await page.getByRole("button", { name: "Run checks" }).click();
  await expect(page.getByRole("button", { name: "Run checks again" })).toBeVisible({ timeout: 60_000 });

  await page.goto("/admin/audit-logs");
  await expect(page.getByText("Entries can't be edited or deleted.", { exact: false })).toBeVisible();
  const f = page.getByRole("search", { name: "Filter audit logs" });
  await f.getByLabel("Action").selectOption("system.");
  await f.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/action=system\./);
  await expect(page.getByRole("table").getByText("System health checks run").first()).toBeVisible();
  await expect(page.getByRole("table").getByText("Member spending limit changed")).toHaveCount(0);
  // A date range in the future shows nothing.
  await f.getByLabel("From (UAE)").fill("2099-01-01");
  await f.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("Nothing recorded yet")).toBeVisible();
  // Unknown filter values are ignored rather than trusted.
  await page.goto("/admin/audit-logs?actor=nobody%40example.com&action=drop+table");
  await expect(page.getByRole("search", { name: "Filter audit logs" }).getByLabel("Admin", { exact: true })).toHaveValue("");
  await expect(page.getByRole("search", { name: "Filter audit logs" }).getByLabel("Action", { exact: true })).toHaveValue("");
  await axeClean(page);
});

// ---------- W3.8 final verification ----------

const APP_DIR = path.join(__dirname, "../src/app");
const walkDir = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(path.join(d, n)).isDirectory() ? walkDir(path.join(d, n)) : [path.join(d, n)]));

test("W3.8 every admin API refuses requests without an admin session, and changes from another site", async ({ page, request }) => {
  test.setTimeout(240_000);
  const routes = walkDir(path.join(APP_DIR, "api/admin"))
    .filter((f) => f.endsWith("route.ts") && !f.includes(`${path.sep}auth${path.sep}`))
    .map((f) => ({
      url: `/${path.relative(APP_DIR, path.dirname(f)).split(path.sep).join("/").replace(/\[[^\]]+\]/g, "w38-none")}`,
      methods: [...readFileSync(f, "utf8").matchAll(/export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]),
    }));
  expect(routes.length).toBeGreaterThan(35);
  const send = (ctx: typeof request, method: string, url: string, origin?: string) =>
    ctx.fetch(url, { method, headers: { "content-type": "application/json", ...(origin ? { origin } : {}) }, data: method === "GET" ? undefined : {}, maxRedirects: 0 });
  for (const r of routes) {
    for (const m of r.methods) {
      // No session at all (same origin): refused.
      expect((await send(request, m, r.url, ORIGIN)).status(), `${m} ${r.url} without a session`).toBe(403);
    }
  }
  await adminSignIn(page);
  for (const r of routes) {
    for (const m of r.methods.filter((x) => x !== "GET")) {
      expect((await send(page.request, m, r.url, "https://evil.example")).status(), `${m} ${r.url} from another site`).toBe(403);
    }
  }
});

test("W3.8 admin pages never contain unmasked contact values from imported files, or secret values", async ({ page }) => {
  test.setTimeout(420_000);
  await adminSignIn(page);
  // Contact values from the synthetic fixtures imported by the other specs (emails and phone numbers).
  const values = new Set<string>();
  for (const file of ["synthetic-b2b.csv", "synthetic-fitness.csv"]) {
    const text = readFileSync(path.join(__dirname, "fixtures", file), "utf8");
    for (const m of text.matchAll(/[\w.+-]+@[\w-]+(\.[\w-]+)*\.example\b/g)) values.add(m[0]);
    for (const m of text.matchAll(/\+971 ?\d[\d ]{6,}\d/g)) values.add(m[0].replace(/\s+/g, " ").trim());
  }
  expect(values.size).toBeGreaterThan(20);
  const pages = [...ROUTES];
  // Detail pages reachable from the lists (imports, data sources, workspaces, customers).
  for (const list of ["/admin/imports", "/admin/data-sources", "/admin/workspaces", "/admin/customers", "/admin/billing/payments"]) {
    await page.goto(list);
    const hrefs = await page.getByRole("main").locator(`a[href^='${list}/']`).evaluateAll((as) => as.map((a) => a.getAttribute("href")!).filter((h) => !h.endsWith("/new")));
    pages.push(...[...new Set(hrefs)].slice(0, 6));
  }
  const secret = /\b(sk|rk)_(test|live)_[A-Za-z0-9]{8,}|whsec_[A-Za-z0-9]{8,}|"ADMIN_(PASSWORD_HASH|TOTP_SECRET|SESSION_SECRET)"\s*:/;
  for (const p of pages) {
    const html = await (await page.request.get(p)).text();
    const leaked = [...values].filter((v) => html.includes(v));
    expect(leaked.slice(0, 5), `${p} shows contact values`).toEqual([]);
    expect(secret.test(html), `${p} contains a secret value`).toBe(false);
  }
});

test("W3.8 loading, empty and denied states: admin pages without a session show no data", async ({ browser }) => {
  const anon = await browser.newContext();
  const p = await anon.newPage();
  for (const path of ["/admin", "/admin/billing", "/admin/audit-logs", "/admin/workspaces", "/admin/credits/transactions"]) {
    await p.goto(path);
    await expect(p.getByRole("heading", { level: 1 }), path).not.toHaveText(/Dashboard|Billing|Audit logs|Workspaces|Credit management/);
  }
  await anon.close();
});
