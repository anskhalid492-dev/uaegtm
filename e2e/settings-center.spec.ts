// C-81: notifications, time preferences, security policies, Slack, billing and documentation.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newCustomer, WCAG } from "./helpers";

test.describe.configure({ mode: "serial" });
const axe = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};

test("personal: notifications and time preferences are saved and used", async ({ page }) => {
  await newCustomer(page, "owner@settings.example", "Sara Settings", "Settings Co");
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.goto("/app/settings/notifications");
  await expect(page.getByRole("heading", { name: "Notifications", level: 1 })).toBeVisible();
  await page.getByLabel("Low credit balance").uncheck();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Notifications saved")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Low credit balance")).not.toBeChecked();
  await expect(page.getByLabel("Team changes")).toBeChecked();
  await axe(page);

  await page.goto("/app/settings/preferences");
  await page.getByLabel("Time zone").selectOption("Asia/Karachi");
  await page.getByLabel("Date format").selectOption("yyyy_mm_dd");
  await page.getByLabel("Time format").selectOption("12h");
  await expect(page.getByText(/Now: \d{4}-\d\d-\d\d, \d{1,2}:\d\d (am|pm)/)).toBeVisible();
  await page.getByRole("button", { name: "Save time settings" }).click();
  await expect(page.getByText("Time settings saved")).toBeVisible();
  await expect(page.getByText("Language: English")).toBeVisible();
  await axe(page);
  // Used across the app: the workspace's created date follows the new format.
  await page.goto("/app/settings");
  await expect(page.getByText(/\d{4}-\d\d-\d\d, \d{1,2}:\d\d (am|pm)/).first()).toBeVisible();
});

test("workspace: security policies are enforced on the server; Slack connects with an encrypted address", async ({ page }) => {
  await newCustomer(page, "owner@policy.example", "Omar Owner", "Policy Co");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/app/settings/policies");
  await expect(page.getByRole("heading", { name: "Security policies", level: 1 })).toBeVisible();
  // You can't lock your own domain out.
  await page.getByLabel("Allowed email domains").fill("other.example");
  await page.getByRole("button", { name: "Save policies" }).click();
  await expect(page.getByText(/Include your own domain \(policy\.example\)/)).toBeVisible();
  await page.getByLabel("Allowed email domains").fill("policy.example");
  await page.getByLabel("Only owners and admins can export").check();
  await page.getByRole("button", { name: "Save policies" }).click();
  await expect(page.getByText("Security policies saved")).toBeVisible();
  await axe(page);

  // An invitation outside the allowed domain is refused by the server.
  await page.goto("/app/settings/team");
  await page.getByLabel("Email").fill("someone@gmail.example");
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText(/only allows invitations to @policy\.example/)).toBeVisible();
  await page.getByLabel("Email").fill("colleague@policy.example");
  await page.getByRole("button", { name: "Send invitation" }).click();
  await expect(page.getByText("Invitation sent to colleague@policy.example.")).toBeVisible();

  // The activity log records the change.
  await page.goto("/app/settings/activity");
  await expect(page.getByText(/workspace\.policy_changed|changed the security policies/i).first()).toBeVisible();

  // Slack: only a Slack webhook is accepted; the address never comes back to the browser.
  await page.goto("/app/settings/integrations");
  await expect(page.getByRole("heading", { name: "Integrations", level: 1 })).toBeVisible();
  // Real counts: nothing connected yet; CSV export is built in.
  await expect(page.getByRole("region", { name: "Slack" }).getByText("Not connected")).toBeVisible();
  await page.getByRole("region", { name: "Slack" }).getByRole("button", { name: "Connect Slack" }).click();
  const drawer = page.getByRole("dialog", { name: "Slack", exact: true });
  await drawer.getByLabel("Webhook address").fill("https://example.com/not-slack");
  await drawer.getByRole("button", { name: "Connect Slack" }).click();
  await expect(drawer.getByText(/hooks\.slack\.com\/services/).first()).toBeVisible();
  const hook = "https://hooks.slack.com/services/T0E2E/B0E2E/abc123XYZ";
  await drawer.getByLabel("Webhook address").fill(hook);
  await drawer.getByRole("button", { name: "Connect Slack" }).click();
  await expect(page.getByText("Slack connected")).toBeVisible();
  await expect(page.getByRole("region", { name: "Slack" }).getByText("Connected", { exact: true })).toBeVisible();
  await page.getByRole("region", { name: "Slack" }).getByRole("button", { name: "Manage Slack" }).click();
  await drawer.getByRole("button", { name: "Send test message" }).click();
  await expect(page.getByText("Test message sent")).toBeVisible();
  expect(await page.content()).not.toContain(hook);
  await page.getByRole("region", { name: "Slack" }).getByRole("button", { name: "Manage Slack" }).click();
  await axe(page);
  await drawer.getByRole("button", { name: "Disconnect" }).click();
  await page.getByRole("dialog", { name: "Disconnect Slack?" }).getByRole("button", { name: "Disconnect" }).click();
  await expect(page.getByText("Slack disconnected")).toBeVisible();
});

test("billing and documentation", async ({ page }) => {
  await newCustomer(page, "owner@billing.example", "Bilal Billing", "Settings Billing Test");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/app/settings/billing");
  await expect(page.getByRole("heading", { name: "Billing", level: 1 })).toBeVisible();
  await expect(page.getByText(/test mode/).first()).toBeVisible();
  await expect(page.getByText("No purchases yet")).toBeVisible();
  await axe(page);

  await page.goto("/app/help");
  await expect(page.getByRole("heading", { name: "Documentation", level: 1 })).toBeVisible();
  await page.getByLabel("Search the documentation").fill("verified");
  await page.getByRole("link", { name: /Email verification and the Verified label/ }).click();
  await expect(page.getByRole("heading", { name: "Email verification and the Verified label", level: 1 })).toBeVisible();
  await axe(page);
  // The account menu links here.
  await page.getByRole("button", { name: /account menu$/ }).click();
  await expect(page.getByRole("menuitem", { name: "Documentation" })).toHaveAttribute("href", "/app/help");
});
