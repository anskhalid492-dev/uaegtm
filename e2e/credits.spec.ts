import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminSignIn, blockTurnstile, newCustomer, requestLink, WCAG, setupAsInvited } from "./helpers";

// Credits (C-43): admin grants/deductions with reasons, prices as versions, customer balance and
// Credits & usage page, role-based visibility, mobile and accessibility.
test.describe.configure({ mode: "serial" });

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const shot = async (page: Page, name: string, fullPage = true) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/${name}.png`, fullPage });
};

async function openWorkspaceCredits(page: Page, name: string) {
  await adminSignIn(page);
  await page.goto(`/admin/credits?q=${encodeURIComponent(name)}`);
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { name: `Credits: ${name}` })).toBeVisible();
}

async function withReason(page: Page, confirm: string, reason: string) {
  const d = page.getByRole("dialog");
  await expect(d.getByRole("button", { name: confirm })).toBeDisabled(); // a reason is required
  await d.getByLabel("Reason").fill(reason);
  await d.getByRole("button", { name: confirm }).click();
  await expect(d).toHaveCount(0);
}

test("empty states, then an admin grant shows up for the customer", async ({ browser, page }) => {
  const owner = await (await browser.newContext()).newPage();
  await newCustomer(owner, "credits.owner@example.com", "Cora Credits", "Credit Co");
  await expect(owner.getByRole("link", { name: /^0 credits available/ })).toBeVisible();
  await owner.getByRole("link", { name: "Credits & usage" }).click();
  await expect(owner.getByRole("heading", { name: "Credits & usage" })).toBeVisible();
  await expect(owner.getByText("No upcoming expirations")).toBeVisible();
  await expect(owner.getByText("No usage yet")).toBeVisible();
  await expect(owner.getByText("No credits received yet")).toBeVisible();
  await expect(owner.getByRole("button", { name: /buy|upgrade|purchase/i })).toHaveCount(0);
  await axeClean(owner);

  await adminSignIn(page);
  await page.goto("/admin/credits");
  await expect(page.getByText("Prices are test values")).toBeVisible();
  await expect(page.getByText("Automatic free trials are off.")).toBeVisible();
  await axeClean(page);
  await openWorkspaceCredits(page, "Credit Co");
  await page.getByLabel("Allocation type").selectOption("promotional");
  await page.getByLabel("Credits", { exact: true }).fill("250");
  await page.getByLabel("Campaign").fill("GITEX 2026");
  await page.getByRole("button", { name: "Grant credits" }).click();
  await withReason(page, "Grant credits", "Launch partner offer");
  await expect(page.getByText("Granted 250 credits.")).toBeVisible();
  await expect(page.getByRole("cell", { name: /Promotional GITEX 2026/ })).toBeVisible();
  await axeClean(page);
  await shot(page, "admin-workspace-credits");

  // Deductions never go below zero, and need a reason.
  await page.getByLabel("Credits", { exact: true }).fill("400");
  await page.getByRole("button", { name: "Deduct credits" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Reason").fill("Too much on purpose");
  await d.getByRole("button", { name: "Deduct credits" }).click();
  await expect(d.getByText(/only 250 available credits/)).toBeVisible();
  await d.getByRole("button", { name: "Cancel" }).click();
  await page.getByLabel("Credits", { exact: true }).fill("50");
  await page.getByRole("button", { name: "Deduct credits" }).click();
  await withReason(page, "Deduct credits", "Duplicate grant correction");
  await expect(page.getByText("Deducted 50 credits.")).toBeVisible();

  await owner.reload();
  await expect(owner.getByRole("link", { name: /^200 credits available/ })).toBeVisible();
  await expect(owner.getByRole("tab", { name: "Credits received" })).toHaveAttribute("aria-selected", "true");
  await expect(owner.getByRole("cell", { name: "Promotional" })).toBeVisible();
  await expect(owner.getByRole("heading", { name: "Expiring soon" })).toBeVisible();
  await expect(owner.getByText("Launch partner offer")).toHaveCount(0); // internal reasons stay internal
  // ...not even in the page source: no admin reason, admin email or campaign note reaches the browser (W2.9).
  const source = await owner.content();
  expect(source).not.toContain("Launch partner offer");
  expect(source).not.toContain("support@munchreach.com");
  expect(source).not.toContain("GITEX 2026");
  expect(source).not.toContain("Duplicate grant correction");
  // Transactions (second tab) can be narrowed by type (in the URL) and cleared.
  await owner.getByRole("tab", { name: "Transactions" }).click();
  await expect(owner.getByRole("cell", { name: "UAEGTM" }).first()).toBeVisible();
  await owner.getByLabel("Type").selectOption("grant");
  await owner.getByRole("button", { name: "Show" }).click();
  await expect(owner).toHaveURL(/type=grant/);
  await expect(owner.getByRole("cell", { name: "Credits received" }).first()).toBeVisible();
  await expect(owner.getByRole("tab", { name: "Transactions" })).toHaveAttribute("aria-selected", "true");
  await owner.getByRole("link", { name: "Clear" }).click();
  await expect(owner).not.toHaveURL(/type=/);
  await axeClean(owner);
  await shot(owner, "customer-credits");

  await page.goto("/admin/audit-logs");
  await expect(page.getByRole("table").getByText("Credits granted").first()).toBeVisible();
  await expect(page.getByRole("table").getByText("Credits deducted").first()).toBeVisible();
});

test("members see the shared balance and only their own usage", async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  await newCustomer(owner, "team.owner@example.com", "Tia Team", "Team Credits");
  await owner.goto("/app/settings/team");
  await owner.getByLabel("Email").fill("team.member@example.com");
  await owner.getByRole("button", { name: "Send invitation" }).click();
  await expect(owner.getByText("Invitation sent to team.member@example.com.")).toBeVisible();
  const member = await (await browser.newContext()).newPage();
  await blockTurnstile(member);
  await member.goto(await requestLink(member, "team.member@example.com"));
  await setupAsInvited(member, "Max Member", "join");
  await member.getByRole("link", { name: "Credits & usage" }).click();
  await expect(member.getByText("Used by you")).toBeVisible();
  await expect(member.getByRole("heading", { name: "Usage by team member" })).toHaveCount(0);
  await expect(member.getByRole("tab", { name: "Credits received" })).toHaveCount(0);
  await expect(member.getByRole("heading", { name: "Your transactions" })).toBeVisible();
  await owner.goto("/app/credits");
  await expect(owner.getByRole("heading", { name: "Usage by team member" })).toBeVisible();
});

test("prices change as versions with history; allocation rules and trials need reasons", async ({ page }) => {
  await adminSignIn(page);
  await page.goto("/admin/credits/pricing");
  const row = page.getByRole("row", { name: /Business email reveal/ });
  await expect(row.getByText("Test value", { exact: true })).toBeVisible();
  await expect(row.getByText("Disabled", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: "Change" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel(/Credits per field/).fill("0");
  await d.getByText("Enabled", { exact: true }).click();
  await d.getByLabel("Reason").fill("Free during private beta (test)");
  await d.getByRole("button", { name: "Save new version" }).click();
  await expect(row.getByText("Free", { exact: true })).toBeVisible();
  await expect(row.getByText("Enabled", { exact: true })).toBeVisible();
  await row.getByRole("button", { name: "History" }).click();
  // Earlier tests may have added versions (e.g. the email verification test): the newest is Free, the first 1 credit.
  await expect(page.getByRole("dialog").getByText(/v\d+: Free/).first()).toBeVisible();
  await expect(page.getByRole("dialog").getByText(/v1: 1 credits/)).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await axeClean(page);
  await shot(page, "admin-pricing");

  await page.goto("/admin/credits/trials");
  await expect(page.getByLabel("Give free trials automatically")).not.toBeChecked();
  await axeClean(page);
  await page.goto("/admin/credits/rules");
  await page.getByRole("button", { name: "Save rules" }).click();
  await withReason(page, "Save rules", "Confirm starting values");
  await expect(page.getByText("Rules saved.")).toBeVisible();

  for (const tab of ["reserved", "failures", "reconciliation", "promotions", "transactions"]) {
    await page.goto(`/admin/credits/${tab}`);
    await expect(page.getByRole("navigation", { name: "Credit management" })).toBeVisible();
    await axeClean(page);
  }
  await page.goto("/admin/credits/reconciliation");
  await expect(page.getByText(/credit accounts match their history/)).toBeVisible();
  await shot(page, "admin-reconciliation");
  await page.goto("/admin/credits/promotions");
  await expect(page.getByRole("cell", { name: "GITEX 2026" })).toBeVisible();
});

test("credits page on a phone", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await newCustomer(page, "phone.credits@example.com", "Pia Phone", "Phone Credits");
  await page.goto("/app/credits");
  await expect(page.getByRole("heading", { name: "Credits & usage" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await axeClean(page);
  await shot(page, "customer-credits-mobile");
  await ctx.close();
});
