import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminSignIn, blockTurnstile, newCustomer, ORIGIN, requestLink, setupAsInvited, WCAG } from "./helpers";

// Workspace Spending Limits (founder brief, 2026-12-24): the owner sets, edits and removes the workspace's
// monthly limit and member limits; every change shows in the history; a member sees only their own allowance
// and can't change any limit, even by calling the server directly. Synthetic accounts only.
const act = (page: Page, data: Record<string, unknown>) => page.request.post("/api/app/actions", { headers: { origin: ORIGIN, "content-type": "application/json" }, data });

test("spending limits: owner sets and removes limits, history records them, members can't change them", async ({ browser, page }) => {
  await blockTurnstile(page);
  await newCustomer(page, "limits.owner@example.com", "Lina Owner", "Limits Trading");
  await page.goto("/app/settings/spending");
  await expect(page.getByRole("heading", { name: "Spending limits" }).first()).toBeVisible();
  await expect(page.getByText("No limit set").first()).toBeVisible();

  // Workspace limit: set, edit, remove.
  const input = page.getByLabel("Your monthly limit (credits)");
  await input.fill("-5");
  await page.getByRole("button", { name: "Set limit" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "whole number" })).toBeVisible();
  await input.fill("10000");
  await page.getByRole("button", { name: "Set limit" }).click();
  await expect(page.getByText("of 10,000").first()).toBeVisible();
  await input.fill("8000");
  await page.getByRole("button", { name: "Save limit" }).click();
  await expect(page.getByText("of 8,000").first()).toBeVisible();
  const history = page.getByRole("table", { name: "Limit changes" });
  await expect(history.getByRole("row")).toHaveCount(3); // header + two changes
  await expect(history.getByRole("row").nth(1)).toContainText("10,000 credits");
  await expect(history.getByRole("row").nth(1)).toContainText("8,000 credits");
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/spending-limits.png", fullPage: true });

  // A member joins: they see their own allowance only and can't change limits.
  await page.goto("/app/settings/team");
  await page.getByLabel("Email").fill("limits.member@example.com");
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText("Invitation sent to limits.member@example.com.")).toBeVisible();
  const member = await (await browser.newContext()).newPage();
  await blockTurnstile(member);
  await member.goto(await requestLink(member, "limits.member@example.com"));
  await setupAsInvited(member, "Mo Member", "join");
  await member.goto("/app/settings/spending");
  await expect(member.getByRole("heading", { name: "Your allowance" })).toBeVisible();
  await expect(member.getByLabel("Your monthly limit (credits)")).toHaveCount(0);
  await expect(member.getByText("Only the workspace owner can change this limit.")).toBeVisible();

  const admin = await (await browser.newContext()).newPage();
  await adminSignIn(admin);
  await admin.goto(`/admin/workspaces?q=${encodeURIComponent("Limits Trading")}`);
  await admin.getByRole("link", { name: "Limits Trading", exact: true }).click();
  await expect(admin).toHaveURL(/\/admin\/workspaces\/[\w-]+$/);
  const ws = admin.url().split("/").pop()!;
  const memberId = await member.evaluate(async () => ((await (await fetch("/api/auth/get-session")).json()) as { user: { id: string } }).user.id);
  expect((await act(member, { action: "credits.set_workspace_limit", workspaceId: ws, monthlyLimit: 999999 })).status()).toBe(403);
  expect((await act(member, { action: "credits.set_member_limit", workspaceId: ws, userId: memberId, spendingEnabled: true, monthlyLimit: 999999 })).status()).toBe(403);

  // The owner pauses the member; the member sees it.
  expect((await act(page, { action: "credits.set_member_limit", workspaceId: ws, userId: memberId, spendingEnabled: false, monthlyLimit: 500 })).status()).toBe(200);
  await member.reload();
  await expect(member.getByText("Your workspace owner has paused credit spending for your account.")).toBeVisible();
  await page.goto("/app/settings/spending");
  await expect(history).toContainText("Paused");
  await expect(history).toContainText("500 credits");

  // Remove the workspace limit.
  await page.getByRole("button", { name: "Remove limit" }).click();
  await expect(page.getByText("No limit set").first()).toBeVisible();
  await expect(history.getByRole("row").nth(1)).toContainText("No limit");
});
