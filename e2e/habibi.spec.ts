// Habibi AI copilot (C-70). Runs after b2b.spec.ts, which publishes the synthetic B2B records.
// Provider calls go to the deterministic mock (src/lib/ai/mock.ts), which the local test Worker uses
// instead of OpenAI/Gemini: no paid API calls. Screenshots in test-results/ when E2E_SCREENSHOTS=1.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { adminSignIn, newCustomer, WCAG } from "./helpers";

const SIZES = {
  mobile: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 },
} as const;
const OPENAI_KEY = "sk-e2e-mock-0123456789abcdefghij";
const GEMINI_KEY = "AIza-e2e-mock-0123456789abcdefghij";

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const noSideScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
const shot = async (page: Page, name: string, fullPage = false) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/habibi-${name}.png`, fullPage });
};
/** A same-origin request from the page, as the app itself makes it. */
const call = (page: Page, url: string, method: string, body?: unknown) =>
  page.evaluate(
    async ([u, m, b]) => {
      const r = await fetch(u as string, { method: m as string, headers: { "content-type": "application/json" }, body: b === undefined ? undefined : JSON.stringify(b) });
      return { status: r.status, text: await r.text() };
    },
    [url, method, body] as const,
  );

async function adminPage(browser: Browser) {
  const ctx = await browser.newContext({ viewport: SIZES.desktop });
  const page = await ctx.newPage();
  await adminSignIn(page);
  await page.goto("/admin/ai-integrations");
  await expect(page.getByRole("heading", { level: 1, name: "AI integrations" })).toBeVisible();
  return page;
}
const panel = (page: Page, name: string) => page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name, exact: true }) });

async function configure(page: Page, name: "OpenAI" | "Google Gemini", key: string, model: string) {
  const p = panel(page, name);
  await p.getByLabel(new RegExp(`${name} API key`)).fill(key);
  await p.getByRole("button", { name: "Save key" }).click();
  await expect(p.getByText(/key saved and encrypted/)).toBeVisible();
  await p.getByLabel("Model").fill(model);
  await p.getByLabel(`${name} on`).check();
  const save = p.getByRole("button", { name: "Save", exact: true });
  if (await save.isDisabled()) return; // already this model and on: nothing to save
  await save.click();
  await expect(p.getByText(`${name} settings saved.`)).toBeVisible();
}
async function activate(page: Page, value: "openai" | "gemini" | "") {
  const p = panel(page, "Active provider");
  await p.getByLabel("Provider for Habibi").selectOption(value);
  await p.getByRole("button", { name: "Save", exact: true }).click();
  await expect(p.getByText(value ? /is now active/ : /switched off/)).toBeVisible();
}

test.describe.configure({ mode: "serial" });

test("Habibi admin: keys are write-only and encrypted, tests and activation are audited, customers can't reach it", async ({ browser, page }) => {
  test.setTimeout(180_000);
  // A customer can't read or change provider settings.
  await newCustomer(page, "habibi.outsider@example.com", "Omar Outsider", "Habibi Outsider Co");
  expect((await call(page, "/api/admin/ai", "GET")).status).toBe(403);
  expect((await call(page, "/api/admin/ai", "PUT", { action: "activate", provider: null })).status).toBe(403);
  await page.goto("/admin/ai-integrations");
  await expect(page.getByText("AI_CONFIG_KEY")).toHaveCount(0);

  const admin = await adminPage(browser);
  await expect(admin.getByText("Encryption key needed")).toHaveCount(0); // AI_CONFIG_KEY_1 is set (throwaway)
  // Invalid key: saved, but the connection test fails and says why.
  await configure(admin, "OpenAI", "sk-e2e-invalid-0123456789abcdef", "mock-gpt");
  await panel(admin, "OpenAI").getByRole("button", { name: "Test connection" }).click();
  await expect(panel(admin, "OpenAI").getByText("The provider refused the API key.").first()).toBeVisible();
  // The real (mock) key, then a passing test.
  await configure(admin, "OpenAI", OPENAI_KEY, "mock-gpt");
  await panel(admin, "OpenAI").getByRole("button", { name: "Test connection" }).click();
  await expect(panel(admin, "OpenAI").getByText(/Connected\. Model "mock-gpt" is available\./).first()).toBeVisible();
  await activate(admin, "openai");
  await shot(admin, "admin-desktop", true);
  await axeClean(admin);

  // Never returned: not in the API, not in the page.
  const api = await call(admin, "/api/admin/ai", "GET");
  expect(api.status).toBe(200);
  expect(api.text).not.toContain(OPENAI_KEY);
  expect(api.text).not.toContain("enc");
  await admin.reload();
  expect(await admin.content()).not.toContain(OPENAI_KEY);
  await expect(panel(admin, "OpenAI").getByText(/^Set .* by /)).toBeVisible();

  // Audited, without the key.
  await admin.goto("/admin/audit-logs?action=ai.");
  await expect(admin.getByRole("table").getByText("AI provider key set").first()).toBeVisible();
  await expect(admin.getByRole("table").getByText("AI provider connection tested").first()).toBeVisible();
  await expect(admin.getByRole("table").getByText("AI integration settings changed").first()).toBeVisible();
  expect(await admin.content()).not.toContain(OPENAI_KEY);
  await admin.context().close();
});

test("Habibi on Home: CEOs in Dubai, refinement, chips, unsupported and failing requests, at every size", async ({ page }) => {
  test.setTimeout(240_000);
  await newCustomer(page, "habibi.home@example.com", "Hiba Habibi", "Habibi Home Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app");
  const habibi = page.getByRole("main");
  await expect(habibi.getByRole("heading", { level: 1, name: "Welcome back, Hiba!" })).toBeVisible();
  const suggestions = habibi.getByRole("list", { name: "Suggestions" });
  for (const s of ["Dubai business leads", "Abu Dhabi companies", "UAE decision makers", "Sharjah businesses", "UAE tech companies", "Hospitality & tourism leads"]) await expect(suggestions.getByRole("button", { name: new RegExp(`^${s.replace(/[&]/g, "\\&")}:`) })).toBeVisible();
  await expect(habibi.getByRole("group", { name: "Search type" }).getByRole("button")).toHaveCount(3);
  await shot(page, "home-empty-desktop");
  await axeClean(page);

  // A typed request → filters in the URL → the existing People search runs them.
  const req = page.waitForRequest((r) => r.url().endsWith("/api/app/habibi"));
  await habibi.getByLabel("Message Habibi").fill("Find CEOs in Dubai.");
  await habibi.getByLabel("Message Habibi").press("Enter");
  const workspaceId = (JSON.parse((await req).postData() ?? "{}") as { workspaceId: string }).workspaceId;
  await expect(page).toHaveURL(/\/app\?seniority=c_suite&emirate=AE-DU$/);
  // Customers are never told which AI provider is used (founder, 2026-12-18).
  await expect(habibi.getByText("Habibi turns your messages into search filters.", { exact: false })).toBeVisible();
  expect(await page.content()).not.toMatch(/OpenAI|Google Gemini|gemini-|gpt-/i);
  const results = page.getByRole("region", { name: "Find people" });
  await expect(results.getByRole("heading", { level: 2, name: "Find people" })).toBeVisible();
  const chips = results.getByRole("group", { name: "Active filters" });
  await expect(chips).toContainText("C-suite");
  await expect(chips).toContainText("Dubai");
  // The real count from the existing search (synthetic data), never one from the model.
  await expect(results.locator('p[aria-live="polite"]')).toHaveText(/^(about )?\d[\d,]*\+? (person|people) (exact|approximate) count$/);
  await expect(results.getByRole("link", { name: "Open in full search" })).toHaveAttribute("href", "/app/people?seniority=c_suite&emirate=AE-DU");
  const log = habibi.getByRole("list", { name: "Conversation with Habibi" });
  await expect(log).toContainText("Find CEOs in Dubai.");
  // The explanation comes from the filters actually applied and the real count (C-79).
  await expect(log).toContainText(/Applied 2 filters on people: (about |at least )?\d[\d,]* match/);
  const applied = log.getByLabel("Applied filters").last();
  await expect(applied).toContainText("Seniority:");
  await expect(applied).toContainText("Location:");

  // Refine: earlier filters are kept; include and exclude; several titles and places.
  const input = habibi.getByLabel("Message Habibi");
  await input.fill("also directors, with email, not in Sharjah");
  await input.press("Enter");
  await expect(page).toHaveURL(/seniority=c_suite%2Cdirector&emirate=AE-DU&emirate_not=AE-SH&has=email$/);
  await expect(chips).toContainText("Director");
  await expect(chips).toContainText("Sharjah");
  await input.fill("add Abu Dhabi");
  await input.press("Enter");
  await expect(page).toHaveURL(/emirate=AE-DU%2CAE-AZ/);

  // Chips stay editable: removing one is used by Habibi's next turn.
  await chips.getByRole("button", { name: /Remove.*Director/ }).click();
  await expect(page).toHaveURL(/seniority=c_suite&/);

  // Values the search doesn't have are never applied, and Habibi says so.
  await input.fill("people in martian mining in Dubai");
  await input.press("Enter");
  await expect(log.getByText(/Not applied: .*industry "martian mining"/)).toBeVisible();
  expect(page.url()).not.toContain("martian");

  // Unsupported: explains, suggests, changes nothing.
  const before = page.url();
  await input.fill("tell me a joke");
  await input.press("Enter");
  await expect(log.getByText(/I can only search people, companies and local businesses/)).toBeVisible();
  expect(page.url()).toBe(before);

  // Malformed answers and timeouts: a friendly error, filters unchanged.
  await input.fill("CEOs [garbage]");
  await input.press("Enter");
  await expect(log.getByText(/couldn't understand that one/)).toBeVisible();
  await input.fill("CEOs [timeout]");
  await input.press("Enter");
  await expect(log.getByText(/took too long to answer/)).toBeVisible();
  expect(page.url()).toBe(before);

  // Switching search: companies, then local businesses (no reveal or export there).
  await input.fill("Find insurance companies in Dubai");
  await input.press("Enter");
  await expect(page).toHaveURL(/\/app\?(emirate=AE-DU&industry=insurance|industry=insurance&emirate=AE-DU)/);
  await expect(page.getByRole("region", { name: "Find companies" })).toBeVisible();
  await input.fill("Find restaurants in Sharjah");
  await input.press("Enter");
  const local = page.getByRole("region", { name: "Find local businesses" });
  await expect(local).toBeVisible();
  await expect(local.getByRole("button", { name: /Reveal|Export/ })).toHaveCount(0);

  // The conversation survives moving away and back (this tab only).
  await page.goto("/app/lists");
  await page.goto("/app");
  await expect(log).toContainText("Find restaurants in Sharjah");

  // Habibi never returns records, contact values or keys.
  const raw = await call(page, "/api/app/habibi", "POST", { workspaceId, message: "Find CEOs in Dubai", product: null, params: "", turns: [] });
  expect(raw.status).toBe(200);
  expect(Object.keys(JSON.parse(raw.text)).sort()).toEqual(["action", "apply", "cards", "ignored", "params", "product", "reply"]);
  expect(raw.text).not.toContain(OPENAI_KEY);

  // Responsive and accessible with a conversation and results.
  await habibi.getByRole("button", { name: "New conversation" }).click();
  // A suggested-search tile sends its prompt to Habibi (curated, never "popular").
  const tileReq = page.waitForRequest((r) => r.url().endsWith("/api/app/habibi"));
  await suggestions.getByRole("button", { name: /^UAE decision makers:/ }).click();
  expect(JSON.parse((await tileReq).postData() ?? "{}").message).toBe("Find CEOs, founders and directors in the UAE.");
  await expect(page).toHaveURL(/seniority=c_suite/);
  for (const size of ["desktop", "tablet", "mobile"] as const) {
    await page.setViewportSize(SIZES[size]);
    await page.waitForLoadState("networkidle");
    await noSideScroll(page);
    await axeClean(page);
    await shot(page, `home-results-${size}`, true);
  }

  // Workspace isolation: another customer can't use this workspace.
  const other = await page.context().browser()!.newContext();
  const stranger = await other.newPage();
  await newCustomer(stranger, "habibi.stranger@example.com", "Sami Stranger", "Habibi Stranger Co");
  expect((await call(stranger, "/api/app/habibi", "POST", { workspaceId, message: "Find CEOs" })).status).toBe(403);
  expect((await call(stranger, "/api/app/habibi", "POST", { workspaceId, message: "x".repeat(501) })).status).toBe(400);
  await other.close();
});

test("Habibi Research Assistant: what you sell → audiences, review, real searches, saved research private to its author", async ({ browser, page }) => {
  test.setTimeout(180_000);
  await newCustomer(page, "habibi.audience@example.com", "Rana Research", "Audience Research Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/research");
  await expect(page.getByRole("heading", { level: 1, name: "Find who to sell to in the UAE" })).toBeVisible();
  await shot(page, "research-empty", true);
  // Ambiguous → one question.
  await page.getByLabel("What do you sell?").fill("hello");
  const first = page.waitForRequest((r) => r.url().endsWith("/api/app/habibi/research"));
  await page.getByRole("button", { name: "Research my audience" }).click();
  const ws = (JSON.parse((await first).postData() ?? "{}") as { workspaceId: string }).workspaceId;
  await expect(page.getByText("Habibi asks: What do you sell, and to which kind of business?")).toBeVisible();
  // A commercial scenario → a structured report, labelled as suggestions.
  await page.getByLabel("What do you sell?").fill("I sell POS software. Find the types of businesses I should target in Dubai.");
  await page.getByRole("button", { name: "Research my audience" }).click();
  const report = page.getByRole("article", { name: "Research report" });
  await expect(report.getByRole("heading", { name: "POS software" })).toBeVisible();
  await expect(report.getByText("not verified purchasing requirements")).toBeVisible();
  await expect(report.getByText("Keyword match: bakery")).toBeVisible(); // the model's invented category became keywords
  await expect(report.getByRole("button", { name: "Dubai", pressed: true })).toBeVisible();
  await report.getByText("Why this audience").first().click();
  await expect(report.getByText("Restaurants may use point-of-sale systems")).toBeVisible();
  await axeClean(page);
  await shot(page, "research-report", true);
  // Build → review; nothing runs until a search is opened.
  await report.getByLabel("Cafés").uncheck();
  await page.getByRole("region", { name: "Your target audience" }).getByRole("button", { name: "Build My Target Audience" }).click();
  const review = page.getByRole("region", { name: "Review your target audience" });
  await expect(review.getByText("Cafés")).toHaveCount(0);
  await review.getByRole("textbox").first().fill("bakery shop");
  const runs = review.getByRole("link", { name: "Run search" });
  await expect(runs.first()).toBeVisible();
  const hrefs = await runs.evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(hrefs).toContain("/app/search?q=bakery+shop&emirate=AE-DU");
  for (const h of hrefs) expect(h).toMatch(/^\/app\/(search|companies|people)\?/);
  await axeClean(page);
  await shot(page, "research-review", true);
  // Save as a targeting profile; it reopens with the same choices.
  await review.getByRole("button", { name: "Save as targeting profile" }).click();
  await expect(page.getByText("Targeting profile saved")).toBeVisible();
  const saved = page.getByRole("complementary", { name: "Saved research" });
  await expect(saved.getByText("Targeting profile ·")).toBeVisible();
  await saved.getByRole("link", { name: /POS software/ }).click();
  await expect(page).toHaveURL(/\/app\/research\?id=/);
  await expect(page.getByRole("article", { name: "Research report" }).getByLabel("Cafés")).not.toBeChecked();
  const researchId = new URL(page.url()).searchParams.get("id")!;
  // Opening a run search uses the real search page.
  await page.goto(hrefs[0]!);
  await expect(page).toHaveURL(/\/app\/search\?/);

  // Another customer can't open, change or delete it.
  const other = await (await browser.newContext()).newPage();
  await newCustomer(other, "habibi.audience2@example.com", "Omar Other", "Other Audience Co");
  await other.goto(`/app/research?id=${researchId}`);
  await expect(other.getByRole("article", { name: "Research report" })).toHaveCount(0);
  expect((await call(other, "/api/app/actions", "POST", { action: "research.delete", workspaceId: ws, researchId })).status).toBe(404); // not their workspace
  expect((await call(other, "/api/app/habibi/research", "POST", { workspaceId: ws, message: "I sell POS software" })).status).toBe(403);
  // Input bounds and failures.
  expect((await call(page, "/api/app/habibi/research", "POST", { workspaceId: "x", message: "x".repeat(700) })).status).toBe(400);
});

test("Habibi research assistant: multi-condition, suggestions, comparison, gaps, companies, lists and export preparation", async ({ page }) => {
  test.setTimeout(300_000);
  // A company name from the published synthetic data (read through the normal Companies search).
  await newCustomer(page, "habibi.research@example.com", "Rania Research", "Habibi Research Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app/companies");
  const firstCompany = (await page.getByRole("table").locator("tbody tr").first().getByRole("link").first().textContent())!.trim();
  await page.goto("/app");
  const habibi = page.getByRole("main");
  const input = habibi.getByLabel("Message Habibi");
  const log = habibi.getByRole("list", { name: "Conversation with Habibi" });
  const ask = async (m: string) => {
    const done = page.waitForResponse((r) => r.url().endsWith("/api/app/habibi"));
    await input.fill(m);
    await input.press("Enter");
    expect((await done).status()).toBe(200);
  };
  const last = () => log.locator(":scope > li").last();

  // Multi-condition: job title (OR list), location and the employer's headcount, all applied and explained.
  await ask("Find CFOs in Dubai at companies with 100+ employees");
  await expect(page).toHaveURL(/title=cfo/);
  await expect(page).toHaveURL(/emirate=AE-DU/);
  await expect(page).toHaveURL(/employees=100-/);
  const applied = last().getByLabel("Applied filters");
  await expect(applied).toContainText("Job title:");
  await expect(applied).toContainText("Company headcount:");
  // Suggestions are optional (from the real results; none when there are no results): nothing changes until one is clicked.
  await habibi.getByRole("button", { name: "New conversation" }).click();
  await ask("Find CEOs in Dubai");
  await expect(page).toHaveURL(/seniority=c_suite&emirate=AE-DU/);
  const url = page.url();
  const sugg = last().getByLabel("Suggested filters").getByRole("button").first();
  await expect(sugg).toBeVisible();
  expect(page.url()).toBe(url);
  await sugg.click();
  await expect(log).toContainText("Added:");
  await expect(page).not.toHaveURL(url);
  await shot(page, "research-search", true);

  // Comparison with real counts; different emirates can't overlap.
  await habibi.getByRole("button", { name: "New conversation" }).click();
  await ask("Find CEOs in Dubai");
  // The filters reach the URL just after the answer; the next message must carry them.
  await expect(page).toHaveURL(/seniority=c_suite&emirate=AE-DU/);
  await ask("Compare this with Abu Dhabi");
  const seg = last();
  await expect(seg.getByLabel("Segment A")).toBeVisible();
  await expect(seg.getByLabel("Segment B")).toContainText("Abu Dhabi");
  await expect(seg).toContainText("No overlap");
  await seg.getByRole("button", { name: "Show segment B" }).click();
  await expect(page).toHaveURL(/emirate=AE-AZ/);

  // Data gaps: missing counts and what can't be filtered.
  await ask("What is missing? Can I filter by revenue?");
  await expect(last().getByRole("table", { name: "Fields and whether you can filter by them" })).toBeVisible();
  await expect(last()).toContainText(/Revenue/);

  // Company research and lookalikes: from UAEGTM's own records, explained, never invented.
  await ask(`Research ${firstCompany}`);
  await expect(last().getByRole("link", { name: "Open profile" })).toBeVisible();
  await expect(last()).toContainText("People in UAEGTM");
  await ask(`Find companies similar to ${firstCompany}`);
  await expect(last()).toContainText(`Similar to ${firstCompany}`);
  await expect(last()).toContainText(/not a trained model/);
  await expect(page.getByRole("region", { name: "Find companies" })).toBeVisible();
  await ask("Research Zzyzx Imaginary Holdings");
  await expect(last()).toContainText(/couldn't find a company/);

  await noSideScroll(page);
  await shot(page, "research-companies", true);
});

// A second customer: Habibi allows 12 messages a minute per person, and these are quick.
test("Habibi lists and export preparation: proposed, confirmed, no duplicates, nothing charged", async ({ page }) => {
  test.setTimeout(240_000);
  await newCustomer(page, "habibi.lists@example.com", "Lina Lists", "Habibi Lists Co");
  await page.setViewportSize(SIZES.desktop);
  await page.goto("/app");
  const habibi = page.getByRole("main");
  const input = habibi.getByLabel("Message Habibi");
  const log = habibi.getByRole("list", { name: "Conversation with Habibi" });
  const ask = async (m: string) => {
    const done = page.waitForResponse((r) => r.url().endsWith("/api/app/habibi"));
    await input.fill(m);
    await input.press("Enter");
    expect((await done).status()).toBe(200);
  };
  const last = () => log.locator(":scope > li").last();

  // Lists: proposed, confirmed by the customer, no duplicates; selected records added once.
  await ask("Create a people list called Dubai CFO prospects");
  await expect(last()).toContainText("Confirm below");
  await last().getByRole("button", { name: "Create list" }).click();
  await expect(last()).toContainText('Created "Dubai CFO prospects".');
  await ask("Create a people list called Dubai CFO prospects");
  await expect(last()).toContainText("already have");
  await ask("Find managers");
  await expect(page).toHaveURL(/seniority=manager/);
  const results = page.getByRole("region", { name: "Find people" });
  const boxes = results.getByRole("table").locator("tbody").getByRole("checkbox");
  for (let i = 0; i < 3; i++) await boxes.nth(i).check();
  await ask("Add the selected people to my Dubai CFO list");
  await expect(last()).toContainText("Add 3 selected people");
  await last().getByRole("button", { name: "Add to list" }).click();
  await expect(last()).toContainText("Added to");
  await ask("Add the selected people to my Dubai CFO list");
  await expect(last()).toContainText("already in");
  await ask("Show my lists");
  await expect(last().getByRole("list", { name: "Your lists" })).toContainText("Dubai CFO prospects");
  await ask("Analyze my Dubai CFO prospects list");
  await expect(last()).toContainText("3 records");
  await expect(last().getByRole("table", { name: "Data completeness" })).toBeVisible();
  await ask("Analyze my Zzyzx list");
  await expect(last().getByLabel("Choose a list")).toBeVisible();

  // Export preparation: a plan only; nothing exported, revealed or charged.
  await ask("Export my Dubai CFO prospects list as a CSV");
  await expect(last()).toContainText("Export plan (nothing exported yet)");
  await expect(last().getByRole("link", { name: /Open Dubai CFO prospects/ })).toBeVisible();
  expect(await page.content()).not.toMatch(/[\w.+-]+@[\w-]+\.example\b(?![\w.-]*\/)/);
  await axeClean(page);
  await noSideScroll(page);
  await shot(page, "research-assistant", true);
});

test("Habibi providers: Gemini works, a switched-off provider means Habibi is off (no fallback), daily limits apply", async ({ browser, page }) => {
  test.setTimeout(180_000);
  const admin = await adminPage(browser);
  await configure(admin, "Google Gemini", GEMINI_KEY, "mock-gemini");
  await panel(admin, "Google Gemini").getByRole("button", { name: "Test connection" }).click();
  await expect(panel(admin, "Google Gemini").getByText(/Connected\./).first()).toBeVisible();
  await activate(admin, "gemini");

  await newCustomer(page, "habibi.gemini@example.com", "Gina Gemini", "Habibi Gemini Co");
  await page.goto("/app");
  const habibi = page.getByRole("main");
  await habibi.getByLabel("Message Habibi").fill("Find marketing managers in Abu Dhabi.");
  await habibi.getByLabel("Message Habibi").press("Enter");
  await expect(page).toHaveURL(/seniority=manager&function=marketing&emirate=AE-AZ$/);
  expect(await page.content()).not.toMatch(/OpenAI|Google Gemini|gemini-|gpt-/i);

  // Daily limit per person (admin-set).
  await panel(admin, "Daily message limits").getByLabel("Per person per day").fill("1");
  await panel(admin, "Daily message limits").getByRole("button", { name: "Save limits" }).click();
  await expect(admin.getByText("Limits saved.")).toBeVisible();
  const input = habibi.getByLabel("Message Habibi");
  await input.fill("only directors");
  await input.press("Enter");
  await expect(habibi.getByText(/You've used today's 1 Habibi messages/)).toBeVisible();
  await panel(admin, "Daily message limits").getByLabel("Per person per day").fill("50");
  await panel(admin, "Daily message limits").getByRole("button", { name: "Save limits" }).click();
  await expect(admin.getByText("Limits saved.")).toBeVisible();

  // Gemini switched off: Habibi is off; OpenAI (still configured) is NOT used instead.
  const g = panel(admin, "Google Gemini");
  await g.getByLabel("Google Gemini on").uncheck();
  await g.getByRole("button", { name: "Save", exact: true }).click();
  await expect(g.getByText("Google Gemini settings saved.")).toBeVisible();
  await page.reload();
  await expect(habibi.getByText("Habibi isn't switched on yet")).toBeVisible();
  await expect(habibi.getByLabel("Message Habibi")).toHaveCount(0);
  const ws = await page.evaluate(() => Object.keys(sessionStorage).find((k) => k.startsWith("uaegtm.habibi."))?.slice("uaegtm.habibi.".length));
  const r = await call(page, "/api/app/habibi", "POST", { workspaceId: ws, message: "Find CEOs" });
  expect(r.status).toBe(503);
  expect(JSON.parse(r.text).error).toBe("not_configured");
  await shot(page, "home-off-desktop");

  // Back to OpenAI for anything that runs later.
  await activate(admin, "openai");
  await admin.context().close();
});
