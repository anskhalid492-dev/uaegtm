// Lead management on Lists (P-22): tracking from a list (one lead per record), the pipeline (move by
// menu and by drag, filters, overdue), the lead drawer (owner, follow-up, notes, history, stop
// tracking), Habibi proposing changes that only apply after confirmation, the activity log, phone size.
// Runs after b2b.spec (synthetic data) and habibi.spec (Habibi switched on with the mock provider).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newCustomer, WCAG } from "./helpers";

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const dubaiDay = (offset: number) => {
  const d = new Date(Date.now() + 4 * 3600_000);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};

test("Leads: track from Habibi and a list, pipeline, drawer, filters, activity, phone", async ({ page }) => {
  test.setTimeout(300_000);
  // A fresh account per attempt, so a retry doesn't land on an account the first attempt already set up.
  const retry = test.info().retry;
  await newCustomer(page, `leads.flow${retry ? `.retry${retry}` : ""}@example.com`, "Layla Leads", "Leads Flow Co");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/app");
  const main = page.getByRole("main");
  const input = main.getByLabel("Message Habibi");
  const log = main.getByRole("list", { name: "Conversation with Habibi" });
  const last = () => log.locator(":scope > li").last();
  const ask = async (m: string) => {
    const done = page.waitForResponse((r) => r.url().endsWith("/api/app/habibi"));
    await input.fill(m);
    await input.press("Enter");
    expect((await done).status()).toBe(200);
  };

  // A list with three people, made through Habibi (confirmed).
  await ask("Create a people list called Q1 prospects");
  await last().getByRole("button", { name: "Create list" }).click();
  await expect(last()).toContainText('Created "Q1 prospects".');
  await ask("Find managers");
  await expect(page).toHaveURL(/seniority=manager/);
  const table = main.getByRole("region", { name: "Find people" }).getByRole("table");
  // Tick rows only once the managers' results have loaded, so they aren't replaced underneath the test.
  await expect(table).not.toHaveAttribute("aria-busy", "true");
  const boxes = table.locator("tbody").getByRole("checkbox");
  // Wait for each tick to register (the selection reaches Habibi after the page updates) before asking.
  for (let i = 0; i < 3; i++) {
    await boxes.nth(i).check();
    await expect(boxes.nth(i)).toBeChecked();
  }
  await expect(main.getByText("3 selected on this page")).toBeVisible();
  await ask("Add the selected people to my Q1 prospects list");
  await last().getByRole("button", { name: "Add to list" }).click();
  await expect(last()).toContainText("Added to");

  // Habibi proposes a lead change with counts; nothing changes until it is confirmed.
  await ask("Mark these contacts as contacted");
  await expect(last()).toContainText("For 3 leads: mark as Contacted.");
  await expect(last()).toContainText("3 aren't tracked yet");
  await page.goto("/app/lists/pipeline");
  await expect(main.getByText("No leads yet")).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/seniority=manager/);
  for (let i = 0; i < 3; i++) await boxes.nth(i).check();
  await ask("Mark these contacts as contacted");
  await last().getByRole("button", { name: "Apply to leads" }).click();
  await expect(last()).toContainText("Leads updated.");
  await ask("Show all leads in contacted");
  await expect(last()).toContainText("You have 3 leads in Contacted.");
  await last().getByRole("link", { name: "Open the pipeline with these filters" }).click();
  await expect(page).toHaveURL(/\/app\/lists\/pipeline\?status=contacted/);
  await expect(main.getByRole("region", { name: /^Contacted, 3 leads$/ }).getByRole("listitem")).toHaveCount(3);

  // The list shows each record's lead status; tracking again keeps one lead per record.
  await page.goto("/app/lists");
  await main.getByRole("link", { name: "Q1 prospects" }).click();
  await expect(main.getByRole("table").getByText("Contacted")).toHaveCount(3);
  await main.getByRole("checkbox", { name: /^Select / }).first().check();
  await main.getByRole("button", { name: "Track as leads" }).click();
  await expect(page.getByText("Already tracked")).toBeVisible();

  // The board: move by menu, then by drag and drop.
  await page.goto("/app/lists/pipeline");
  const col = (s: string) => main.getByRole("region", { name: new RegExp(`^${s}, \\d+ leads?$`) });
  await expect(col("Contacted").getByRole("listitem")).toHaveCount(3);
  await axeClean(page);
  const firstCard = col("Contacted").getByRole("listitem").first();
  const name = (await firstCard.getByRole("button").first().innerText()).trim();
  await firstCard.getByRole("button", { name: `Move ${name}` }).click();
  await page.getByRole("menuitem", { name: "Move to Replied" }).click();
  await expect(page.getByText(`Moved ${name} to Replied`)).toBeVisible();
  await expect(col("Replied").getByRole("listitem")).toHaveCount(1);
  await col("Contacted").getByRole("listitem").first().dragTo(col("Meeting"));
  await expect(col("Meeting").getByRole("listitem")).toHaveCount(1);
  await expect(col("Contacted").getByRole("listitem")).toHaveCount(1);
  await page.reload();
  await expect(col("Meeting").getByRole("listitem")).toHaveCount(1);

  // The drawer: owner, an overdue follow-up, notes (add, edit, delete), history.
  await col("Replied").getByRole("button", { name, exact: true }).click();
  const drawer = page.getByRole("dialog", { name });
  await drawer.getByLabel("Owner").selectOption({ label: "Layla Leads" });
  await expect(drawer.getByText(/assigned it to Layla Leads/)).toBeVisible();
  await drawer.getByLabel("Follow-up date").fill(dubaiDay(-2));
  await expect(drawer.getByText(/^Overdue/)).toBeVisible();
  await drawer.getByLabel("Add a note").fill("Asked for pricing, call again Monday");
  await drawer.getByRole("button", { name: "Add note" }).click();
  await expect(drawer.getByText("Asked for pricing, call again Monday")).toBeVisible();
  await drawer.getByRole("button", { name: "Edit" }).click();
  await drawer.getByLabel("Edit note").fill("Asked for pricing, demo booked");
  await drawer.getByRole("button", { name: "Save note" }).click();
  await expect(drawer.getByText("Asked for pricing, demo booked")).toBeVisible();
  await expect(drawer.getByText(/edited a note/)).toBeVisible();
  await expect(drawer.getByText(/moved it from Contacted to Replied/)).toBeVisible();
  await axeClean(page);
  await drawer.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog", { name: "Delete this note?" }).getByRole("button", { name: "Delete note" }).click();
  await expect(drawer.getByText("No notes yet.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(col("Replied").getByText(/^Overdue/)).toBeVisible();

  // Filters: overdue, mine; Habibi's "my overdue follow-ups" agrees.
  await main.getByLabel("Follow-up").selectOption("overdue");
  await expect(page).toHaveURL(/followUp=overdue/);
  await expect(main.getByRole("listitem")).toHaveCount(1);
  await main.getByLabel("Owner").selectOption("me");
  await expect(main.getByRole("listitem")).toHaveCount(1);
  await main.getByLabel("Owner").selectOption("none");
  await expect(main.getByText("No leads match these filters")).toBeVisible();
  await page.goto("/app");
  await expect(main.getByRole("region", { name: "Your follow-ups" })).toContainText("1 overdue");
  await ask("Show my overdue follow-ups");
  await expect(last()).toContainText("You have 1 overdue follow-up assigned to you.");

  // Stop tracking (confirmed); the activity log has the lead events, without note text.
  await page.goto("/app/lists/pipeline");
  await col("Meeting").getByRole("listitem").first().getByRole("button").first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Stop tracking" }).click();
  await page.getByRole("dialog", { name: "Stop tracking this lead?" }).getByRole("button", { name: "Stop tracking" }).click();
  await expect(page.getByText("Stopped tracking")).toBeVisible();
  await expect(col("Meeting").getByRole("listitem")).toHaveCount(0);
  await page.goto("/app/settings/activity?type=leads");
  await expect(main.getByText("Stopped tracking a lead")).toBeVisible();
  await expect(main.getByText("Changed a lead's status").first()).toBeVisible();
  await expect(main.getByText(/pricing/)).toHaveCount(0);

  // Phone: one status at a time, move with the menu, no sideways scrolling.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app/lists/pipeline");
  await main.getByRole("tab", { name: /^Replied/ }).click();
  await expect(main.getByRole("region", { name: /^Replied, 1 lead$/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await axeClean(page);
});
