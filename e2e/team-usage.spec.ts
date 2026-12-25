import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { adminSignIn, blockTurnstile, newCustomer, requestLink, setupAsInvited, WCAG } from "./helpers";

// Team Usage Reports (founder brief, 2026-12-24): owners see the team, members only themselves (even with
// another member's id in the address), and only owners and admins can download the CSV. Synthetic accounts.
test("team usage: owner report and CSV, member sees only their own usage and can't download", async ({ browser, page }) => {
  await blockTurnstile(page);
  await newCustomer(page, "usage.owner@example.com", "Uma Owner", "Usage Trading");
  await page.goto("/app/settings/usage");
  await expect(page.getByRole("heading", { name: "Team usage" }).first()).toBeVisible();
  await expect(page.getByText("No credits consumed in this period.")).toBeVisible();
  await expect(page.getByRole("table", { name: "Usage per member" })).toContainText("usage.owner@example.com");
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/team-usage.png", fullPage: true });
  const csvHref = await page.getByRole("link", { name: "Download CSV" }).getAttribute("href");
  const csv = await page.request.get(csvHref!);
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain("Member,Member email,Role,Action,Credits charged,Credits refunded,Status,Timestamp (UTC),Transaction reference");

  await page.goto("/app/settings/team");
  await page.getByLabel("Email").fill("usage.member@example.com");
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText("Invitation sent to usage.member@example.com.")).toBeVisible();
  const member = await (await browser.newContext()).newPage();
  await blockTurnstile(member);
  await member.goto(await requestLink(member, "usage.member@example.com"));
  await setupAsInvited(member, "Max Member", "join");

  const admin = await (await browser.newContext()).newPage();
  await adminSignIn(admin);
  await admin.goto(`/admin/workspaces?q=${encodeURIComponent("Usage Trading")}`);
  await admin.getByRole("link", { name: "Usage Trading", exact: true }).click();
  await expect(admin).toHaveURL(/\/admin\/workspaces\/[\w-]+$/);
  const ws = admin.url().split("/").pop()!;
  const ownerId = await page.evaluate(async () => ((await (await fetch("/api/auth/get-session")).json()) as { user: { id: string } }).user.id);

  await member.goto(`/app/settings/usage?member=${ownerId}`);
  await expect(member.getByRole("heading", { name: "Your usage" }).first()).toBeVisible();
  await expect(member.getByRole("table", { name: "Usage per member" })).toHaveCount(0);
  await expect(member.getByLabel("Member")).toHaveCount(0);
  await expect(member.getByRole("link", { name: "Download CSV" })).toHaveCount(0);
  expect((await member.request.get(`/api/app/usage?workspaceId=${ws}`)).status()).toBe(403);
  const anon = await browser.newContext();
  expect((await anon.request.get(`/api/app/usage?workspaceId=${ws}`)).status()).toBe(401);
});
