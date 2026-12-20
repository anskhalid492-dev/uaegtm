// Support requests (core/0035): a customer opens one with a screenshot, an admin adds an internal note
// and replies, the customer sees the reply (never the note), answers, and resolves it. Files are private.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminSignIn, newCustomer, WCAG } from "./helpers";

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]);
const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};

test("support: open with a file, admin note and reply, customer reply and resolve; files private", async ({ page, browser }) => {
  test.setTimeout(150_000);
  await newCustomer(page, "support-customer@example.com", "Sara Support", "Support Co");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/app");
  await page.getByRole("navigation", { name: "Workspace" }).getByRole("link", { name: "Support" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Support" })).toBeVisible();
  await expect(page.getByText("No support requests yet")).toBeVisible();
  await axeClean(page);

  await page.getByRole("link", { name: "New request" }).first().click();
  await page.getByLabel("What is it about?").selectOption("data");
  await page.getByLabel("Subject").fill("Export missing phone numbers");
  await page.getByLabel("Message").fill("My export from yesterday has empty phone columns.");
  await page.locator('input[type="file"]').setInputFiles({ name: "screenshot.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("list", { name: "Files to attach" })).toContainText("screenshot.png");
  await axeClean(page);
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page).toHaveURL(/\/app\/support\/tkt_[a-f0-9]{24}$/);
  const ticketUrl = page.url();
  await expect(page.getByRole("heading", { level: 1, name: "Export missing phone numbers" })).toBeVisible();
  await expect(page.getByText("Open", { exact: true }).first()).toBeVisible();
  const fileLink = page.getByRole("link", { name: /screenshot\.png/ });
  const fileHref = (await fileLink.getAttribute("href"))!;
  const own = await page.request.get(fileHref);
  expect(own.status()).toBe(200);
  expect(own.headers()["content-type"]).toBe("image/png");
  expect(own.headers()["x-content-type-options"]).toBe("nosniff");
  // Nobody else can open the file or the request.
  expect((await (await browser.newContext()).request.get(fileHref)).status()).not.toBe(200);
  const other = await (await browser.newContext()).newPage();
  await newCustomer(other, "support-other@example.com", "Omar Other", "Other Co");
  expect((await other.request.get(fileHref)).status()).toBe(404);
  await other.goto(ticketUrl);
  await expect(other.getByText("Export missing phone numbers")).toHaveCount(0);

  // Admin: list, internal note, reply.
  const admin = await (await browser.newContext()).newPage();
  await adminSignIn(admin);
  await admin.goto("/admin/support");
  await expect(admin.getByRole("heading", { level: 1, name: "Support" })).toBeVisible();
  await admin.getByRole("link", { name: /Export missing phone numbers/ }).click();
  await expect(admin.getByText("My export from yesterday has empty phone columns.")).toBeVisible();
  expect((await admin.request.get(fileHref.replace("/api/app/", "/api/admin/"))).status()).toBe(200);
  await admin.getByRole("radio", { name: "Internal note" }).click();
  await admin.getByRole("textbox", { name: "Internal note" }).fill("Checked the export log: phone fields were not unlocked.");
  await admin.getByRole("button", { name: "Add note" }).click();
  await expect(admin.getByText("Internal note, not visible to the customer")).toBeVisible();
  await admin.getByRole("radio", { name: "Reply to customer" }).click();
  await admin.getByRole("textbox", { name: "Reply" }).fill("Phone numbers need a reveal first; we've added a note to the docs.");
  await admin.getByRole("button", { name: "Send reply" }).click();
  await expect(admin.getByLabel("Status", { exact: true })).toHaveValue("waiting_on_customer");
  await admin.getByLabel("Priority").selectOption("high");
  await admin.getByRole("button", { name: "Assign to me" }).click();
  await expect(admin.getByRole("button", { name: "Unassign me" })).toBeVisible();
  await axeClean(admin);

  // Customer: sees the reply (as UAEGTM Support), never the note; replies; resolves.
  await page.reload();
  await expect(page.getByText("Waiting on you")).toBeVisible();
  await expect(page.getByText("UAEGTM Support", { exact: true })).toBeVisible();
  await expect(page.getByText("Phone numbers need a reveal first")).toBeVisible();
  await expect(page.getByText("Checked the export log")).toHaveCount(0);
  await expect(page.content()).resolves.not.toContain("admin@");
  await page.getByRole("textbox", { name: "Reply" }).fill("Thanks, that makes sense.");
  await page.getByRole("button", { name: "Send reply" }).click();
  await expect(page.getByText("Thanks, that makes sense.")).toBeVisible();
  await page.getByRole("button", { name: "Mark as resolved" }).click();
  await expect(page.getByText("Resolved", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Reopen" })).toBeVisible();
  await axeClean(page);
  await page.goto("/app/support");
  await expect(page.getByRole("link", { name: "Export missing phone numbers" })).toBeVisible();

  // Phone width: no sideways scrolling.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(ticketUrl);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
