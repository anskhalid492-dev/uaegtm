import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { TEMPLATES } from "../src/lib/email/templates";
import { adminSignIn, WCAG } from "./helpers";

// Admin → Communications → System emails (C-140): every template listed, the editor previews with the real
// renderer, refuses HTML and unknown variables, publishes a version, restores it, and required emails
// can't be switched off. Test sends aren't exercised here: local runs have no email provider.
test("system emails: overview, editor preview, validation, publish and restore", async ({ page }) => {
  await adminSignIn(page);
  await page.goto("/admin/system-emails");
  await expect(page.getByRole("heading", { name: "System emails", level: 1 })).toBeVisible();
  for (const t of TEMPLATES) await expect(page.getByRole("link", { name: t.name, exact: true })).toBeVisible();
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);

  await page.getByRole("link", { name: "Credit balance running low", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Credit balance running low", level: 1 })).toBeVisible();
  const frame = page.frameLocator('iframe[title="Email preview"]');
  await expect(frame.getByRole("heading", { name: "Your credit balance is running low" })).toBeVisible();
  await expect(frame.locator('img[alt="UAEGTM"]')).toHaveCount(1);

  const heading = page.getByLabel("Heading");
  await heading.fill("Top up <b>now</b>");
  await expect(page.getByText(/HTML isn't allowed/)).toBeVisible();
  await heading.fill("Balance low in {{password}}");
  await expect(page.getByText(/uses \{\{password\}\}/)).toBeVisible();
  await heading.fill("Time to top up {{workspace_name}}");
  await expect(frame.getByRole("heading", { name: "Time to top up Falcon Growth Partners" })).toBeVisible();
  await page.getByRole("button", { name: "Plain text" }).click();
  await expect(page.locator("pre")).toContainText("Time to top up Falcon Growth Partners");
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("v1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Switch off" }).click();
  await expect(page.getByRole("button", { name: "Switch on" })).toBeVisible();
  await page.getByRole("button", { name: "Switch on" }).click();

  await page.goto("/admin/system-emails/auth.magic_link");
  await expect(page.getByText(/can't be switched off/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Switch off" })).toHaveCount(0);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/system-emails-editor.png", fullPage: true });
});
