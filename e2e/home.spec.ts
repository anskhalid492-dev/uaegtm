// Home dashboard (C-72, the founder's concept): hero with the Habibi mascot, search, search type,
// recent activity from recorded events, suggested searches, quick links and the UAE banner.
// Runs after habibi.spec.ts (which leaves OpenAI, via the mock provider, active).
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { newCustomer, WCAG } from "./helpers";

const SIZES = { mobile: { width: 390, height: 844 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1280, height: 800 } } as const;
const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const shot = async (page: Page, name: string) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/home-${name}.png`, fullPage: true });
};
const act = (page: Page, body: unknown) =>
  page.evaluate(async (b) => (await fetch("/api/app/actions", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) })).json(), body);

test("Home: concept layout with real activity, at every size, accessible", async ({ page }) => {
  test.setTimeout(180_000);
  await newCustomer(page, "home.v2@example.com", "Hiba Home", "Home V2 Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1, name: "Welcome back, Hiba!" })).toBeVisible();
  await expect(main.getByRole("img", { name: "Habibi, your UAE sales research assistant" })).toBeVisible();
  // A new workspace: honest empty state, no invented activity.
  const activity = main.getByRole("region", { name: "Recent activity" });
  await expect(activity.getByText("No activity yet")).toBeVisible();
  await shot(page, "empty-desktop");

  // Real events appear: a shared list and a saved search.
  const req = page.waitForRequest((r) => r.url().endsWith("/api/app/b2b-search"));
  await page.goto("/app/people");
  const ws = (JSON.parse((await req).postData() ?? "{}") as { workspaceId: string }).workspaceId;
  expect(await act(page, { action: "list.create", workspaceId: ws, name: "Dubai founders", kind: "people", visibility: "workspace" })).toMatchObject({ ok: true });
  expect(await act(page, { action: "saved_search.create", workspaceId: ws, name: "CEOs in Dubai", product: "people", params: "seniority=c_suite&emirate=AE-DU" })).toMatchObject({ ok: true });
  await page.goto("/app");
  await expect(activity.getByRole("link", { name: /Saved search: CEOs in Dubai/ })).toHaveAttribute("href", "/app/people?seniority=c_suite&emirate=AE-DU");
  await expect(activity.getByRole("link", { name: /List: Dubai founders/ })).toBeVisible();

  // Search type: none pressed = Auto; pressing one pins it, pressing again returns to Auto.
  const types = main.getByRole("group", { name: "Search type" });
  await types.getByRole("button", { name: "Companies" }).click();
  await expect(types.getByRole("button", { name: "Companies" })).toHaveAttribute("aria-pressed", "true");
  await types.getByRole("button", { name: "Companies" }).click();
  await expect(types.getByRole("button", { name: "Companies" })).toHaveAttribute("aria-pressed", "false");
  // The hero carries no explanatory paragraphs (founder, 2026-12-18).
  await expect(main.getByText(/Auto: Habibi|turns your request|Find the right business contacts/)).toHaveCount(0);

  // Keyboard: the search box is reachable and labelled; quick links and banner go to real pages.
  await main.getByLabel("Message Habibi").focus();
  await expect(main.getByLabel("Message Habibi")).toBeFocused();
  const quick = page.getByRole("navigation", { name: "Quick links" });
  for (const [name, href] of [["Explore UAE businesses", "/app/search"], ["Find decision-makers", "/app/people"], ["Build prospect lists", "/app/lists"], ["Company research", "/app/companies"]] as const)
    await expect(quick.getByRole("link", { name })).toHaveAttribute("href", href);
  await expect(main.getByRole("region", { name: "Your gateway to UAE business opportunities" }).getByRole("link", { name: "Explore lists" })).toHaveAttribute("href", "/app/lists");
  // Top bar: credits with the gem, and the account.
  await expect(page.getByRole("link", { name: /^0 credits available/ })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Product navigation" }).getByRole("link", { name: "Account" })).toHaveAttribute("href", "/app/account");

  for (const size of ["desktop", "tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    await page.goto("/app");
    await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await noSideScroll(page);
    await axeClean(page);
    await shot(page, size);
  }
});
