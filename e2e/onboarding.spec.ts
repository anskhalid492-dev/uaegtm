// Onboarding v2 (founder brief and approval, 2026-12-20): five steps, saved as you go, resume after
// refresh and a new sign-in, Back keeps answers, Skip (owners after the workspace step, invited people
// from step 1), "Finish setting up" on Home and Settings, and the free trial granted exactly once
// through the backend when an admin has switched trials on. Trials are switched off again at the end.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { acceptTermsIfAsked, adminSignIn, blockTurnstile, ORIGIN, outboxLink, requestLink, WCAG } from "./helpers";

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const act = (page: Page, data: Record<string, unknown>) => page.request.post("/api/app/actions", { headers: { origin: ORIGIN, "content-type": "application/json" }, data });
const shot = async (page: Page, name: string) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/${name}.png`, fullPage: true });
};

async function setTrials(page: Page, on: boolean) {
  await adminSignIn(page);
  await page.goto("/admin/credits/trials");
  const box = page.getByLabel("Give free trials automatically");
  if ((await box.isChecked()) === on) return;
  await box.setChecked(on);
  await page.getByRole("button", { name: "Save trial settings" }).click();
  const d = page.getByRole("dialog");
  await d.getByLabel("Reason").fill(on ? "E2E onboarding trial check" : "Back off after E2E");
  await d.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Trial settings saved.")).toBeVisible();
}

test("Onboarding: five steps, trial once, resume, Back, skip and finish later", async ({ browser }) => {
  test.setTimeout(300_000);
  const admin = await (await browser.newContext()).newPage();
  await setTrials(admin, true);
  try {
    // ---------- a new owner ----------
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await blockTurnstile(page);
    await page.goto(await requestLink(page, "nora.new@beige.example"));
    await expect(page).toHaveURL(/\/onboarding$/);
    const progress = page.getByRole("navigation", { name: "Setup progress" });
    await expect(progress.getByRole("listitem")).toHaveCount(5);
    await expect(progress.locator('[aria-current="step"]')).toContainText("Profile");
    // Owners can't skip before their workspace exists.
    await expect(page.getByRole("button", { name: "Skip onboarding" })).toHaveCount(0);
    await page.getByLabel("Full name").fill("Nora New");
    await page.getByLabel("Job title").fill("Founder");
    await page.getByLabel("Phone number").fill("12");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText(/Enter a phone number like/)).toBeVisible();
    // An account made outside the sign-up form accepts the Terms and Privacy Policy here, before anything is saved.
    await expect(page.getByText("Accept the Terms of Service and Privacy Policy to continue.")).toBeVisible();
    await page.getByLabel("Phone number").fill("050 123 4567");
    await expect(page.getByRole("link", { name: "Terms of Service" })).toHaveAttribute("href", /\/terms$/);
    await page.getByRole("checkbox", { name: /I agree to the Terms of Service/ }).check();
    await axeClean(page);
    await shot(page, "onboarding-1-profile");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Set up your workspace" })).toBeVisible();
    await page.getByLabel("Workspace name").fill("Beige Leads");
    await page.getByLabel("Company website").fill("https://beigeleads.example");
    await page.getByLabel("Industry").selectOption("Marketing and advertising");
    await page.getByLabel("Company size").selectOption("11–50");
    await page.getByLabel("Your role in the company").selectOption("Founder or owner");
    await axeClean(page);
    await shot(page, "onboarding-2-workspace");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Choose your target market" })).toBeVisible();
    await expect(progress.getByRole("button", { name: /Profile/ })).toBeVisible(); // done steps can be revisited
    await page.getByRole("radio", { name: /Select emirates/ }).check();
    await page.getByRole("checkbox", { name: "Dubai" }).check();
    await page.getByRole("checkbox", { name: "Sharjah" }).check();
    await axeClean(page);
    await shot(page, "onboarding-3-market");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Your preferences" })).toBeVisible();
    const types = page.getByRole("group", { name: /Business types/ });
    await types.getByRole("checkbox", { name: "Real estate" }).check();
    await types.getByRole("checkbox", { name: "Healthcare" }).check();
    const levels = page.getByRole("group", { name: /Contact levels/ });
    await levels.getByRole("checkbox", { name: "Founder" }).check();
    await levels.getByRole("checkbox", { name: "C-suite" }).check();
    await expect(types).toContainText("2 selected");
    const kw = page.locator("#ob-keywords");
    await kw.fill("real estate");
    await kw.press("Enter");
    await kw.fill("e-commerce,");
    await expect(page.getByRole("list", { name: "Keywords" }).getByRole("listitem")).toHaveCount(2);
    await axeClean(page);
    await shot(page, "onboarding-4-preferences");
    // Back keeps answers; Continue again.
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByRole("checkbox", { name: "Sharjah" })).toBeChecked();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("group", { name: /Business types/ })).toContainText("2 selected");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "You’re all set!" })).toBeVisible();
    const summary = page.getByRole("list", { name: "Setup summary" });
    await expect(summary).toContainText("Account configured");
    await expect(summary).toContainText("Workspace ready: Beige Leads");
    await expect(summary).toContainText("Dubai, Sharjah");
    await expect(summary).toContainText("2 business types, 2 contact levels, 2 keywords");
    await expect(summary).toContainText("25 free introductory credits added");
    await expect(summary).toContainText(/Free trial started, ends \d{1,2} \w{3} \d{4}/);
    await axeClean(page);
    await shot(page, "onboarding-5-finish");

    // A refresh on Finish, or replaying the workspace step, never grants a second trial or workspace.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "You’re all set!" })).toBeVisible();
    const replay = await act(page, { action: "onboarding.workspace", companyRole: "Sales", workspace: { name: "Second Try", industry: "Healthcare" } });
    expect(await replay.json()).toMatchObject({ ok: true, created: false });
    await page.getByRole("button", { name: "Go to Dashboard" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Welcome back, Nora!" })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Setup" })).toHaveCount(0);
    await page.goto("/app/credits");
    await expect(page.getByText(/25 of 25 trial credits left, 7 days left/)).toBeVisible();
    await expect(page.getByRole("region", { name: "Balance by source" })).toContainText("Trial");
    // Workspace targeting shows in Settings → Preferences.
    await page.goto("/app/settings/preferences");
    await expect(page.getByRole("checkbox", { name: "Dubai" })).toBeChecked();
    await expect(page.getByRole("list", { name: "Keywords" })).toContainText("e-commerce");
    // Phone view of setup is covered by the skip flow below; no horizontal scroll here either.
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await ctx.close();

    // ---------- an owner who skips after the workspace step, signs in again, finishes later ----------
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p2 = await c2.newPage();
    await blockTurnstile(p2);
    await p2.goto(await requestLink(p2, "sam.skip@later.example"));
    await p2.getByLabel("Full name").fill("Sam Skip");
    await acceptTermsIfAsked(p2);
    await shot(p2, "onboarding-1-profile-phone");
    expect(await p2.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await p2.getByRole("button", { name: "Continue" }).click();
    await p2.getByLabel("Workspace name").fill("Later Co");
    await p2.getByLabel("Industry").selectOption("Real estate");
    await p2.getByLabel("Your role in the company").selectOption("Sales");
    await p2.getByRole("button", { name: "Continue" }).click();
    await expect(p2.getByRole("heading", { level: 1, name: "Choose your target market" })).toBeVisible();
    await shot(p2, "onboarding-3-market-phone");
    await p2.getByRole("button", { name: "Skip onboarding" }).click();
    await expect(p2).toHaveURL(/\/app$/);
    const banner = p2.getByRole("complementary", { name: "Setup" });
    await expect(banner).toContainText("You stopped at step 3 of 5");
    await p2.goto("/app/settings/profile");
    await expect(p2.getByRole("link", { name: "Finish setting up" })).toBeVisible();
    await c2.close();

    // A new sign-in: the app opens (skipped), and setup resumes at step 3 from the link.
    const c3 = await browser.newContext();
    const p3 = await c3.newPage();
    await blockTurnstile(p3);
    await p3.goto(await requestLink(p3, "sam.skip@later.example"));
    await expect(p3).toHaveURL(/\/app/);
    await p3.getByRole("link", { name: "Finish setting up" }).first().click();
    await expect(p3.getByRole("heading", { level: 1, name: "Choose your target market" })).toBeVisible();
    await p3.getByRole("radio", { name: /All UAE/ }).check();
    await p3.getByRole("button", { name: "Continue" }).click();
    await p3.getByRole("button", { name: "Continue" }).click();
    await expect(p3.getByRole("list", { name: "Setup summary" })).toContainText("25 free introductory credits added");
    await p3.getByRole("button", { name: "Go to Dashboard" }).click();
    await expect(p3.getByRole("complementary", { name: "Setup" })).toHaveCount(0);
    await p3.goto("/app/credits");
    await expect(p3.getByText(/25 of 25 trial credits left/)).toBeVisible(); // still one trial
    await c3.close();
  } finally {
    await setTrials(admin, false);
  }
});

test("Onboarding: invited people join, can skip from step 1, and get no trial", async ({ browser }) => {
  test.setTimeout(240_000);
  const admin = await (await browser.newContext()).newPage();
  await setTrials(admin, true);
  try {
    const owner = await (await browser.newContext()).newPage();
    await blockTurnstile(owner);
    await owner.goto(await requestLink(owner, "olga.owner@crew.example"));
    await owner.getByLabel("Full name").fill("Olga Owner");
    await acceptTermsIfAsked(owner);
    await owner.getByRole("button", { name: "Continue" }).click();
    await owner.getByLabel("Workspace name").fill("Crew Co");
    await owner.getByLabel("Industry").selectOption("Healthcare");
    await owner.getByLabel("Your role in the company").selectOption("Founder or owner");
    await owner.getByRole("button", { name: "Continue" }).click();
    await owner.getByRole("button", { name: "Skip onboarding" }).click();
    await expect(owner).toHaveURL(/\/app$/);
    await owner.goto("/app/settings/team");
    await owner.getByLabel("Email").fill("ivan.invited@crew.example");
    await owner.getByLabel("Role").selectOption("member");
    await owner.getByRole("button", { name: "Send invitation" }).click();
    await expect(owner.getByText("Invitation sent to ivan.invited@crew.example.")).toBeVisible();

    const member = await (await browser.newContext()).newPage();
    await blockTurnstile(member);
    await member.goto(await requestLink(member, "ivan.invited@crew.example"));
    await expect(member).toHaveURL(/\/onboarding$/);
    await member.getByLabel("Full name").fill("Ivan Invited");
    await acceptTermsIfAsked(member);
    await member.getByRole("button", { name: "Continue" }).click();
    await member.getByRole("button", { name: "Join workspace" }).click();
    // Joined: a member sees the workspace, can't edit its details or targeting, and may skip.
    await expect(member.getByText("You’re in Crew Co")).toBeVisible();
    await expect(member.getByLabel("Workspace name")).toHaveCount(0);
    await member.getByRole("button", { name: "Back" }).click();
    await expect(member.getByRole("button", { name: "Skip onboarding" })).toBeVisible();
    await member.getByRole("button", { name: "Skip onboarding" }).click();
    await expect(member).toHaveURL(/\/app$/);
    await member.goto("/onboarding");
    await expect(member.getByRole("heading", { level: 1, name: "Set up your workspace" })).toBeVisible(); // resumes where they stopped
    await member.getByLabel("Your role in the company").selectOption("Sales");
    await member.getByRole("button", { name: "Continue" }).click();
    await expect(member.getByText(/Your workspace owner or an admin sets these/)).toBeVisible();
    await expect(member.getByRole("radio", { name: /All UAE/ })).toBeDisabled();
    await member.getByRole("button", { name: "Continue" }).click();
    await member.getByRole("button", { name: "Continue" }).click();
    const s = member.getByRole("list", { name: "Setup summary" });
    await expect(s).toContainText("Workspace ready: Crew Co");
    await expect(s).not.toContainText("credits"); // invited people get no trial of their own
    await member.getByRole("button", { name: "Go to Dashboard" }).click();
    await expect(member.getByRole("heading", { level: 1, name: "Welcome back, Ivan!" })).toBeVisible();
    // Only the owner's creation granted credits; the member's setup added nothing.
    await owner.goto("/app/credits");
    await expect(owner.getByText(/25 of 25 trial credits left/)).toBeVisible();
  } finally {
    await setTrials(admin, false);
  }
});

test("Sign up: the Terms and Privacy Policy checkbox is required, and the acceptance carries into setup", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await blockTurnstile(page);
  await page.goto("/sign-up");
  await page.getByLabel("Work email").fill("terms.first@beige.example");
  const create = page.locator("form").getByRole("button").first();
  await create.click();
  await expect(page.getByText("Accept the Terms of Service and Privacy Policy to create your account.")).toBeVisible();
  await expect(page.getByText("Check your email")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", /\/privacy-policy$/);
  await page.getByRole("checkbox", { name: /I agree to the Terms of Service/ }).check();
  await shot(page, "sign-up-form");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, "sign-up-form-phone");
  await page.setViewportSize({ width: 1440, height: 900 });
  await create.click();
  await expect(page.getByText("Check your email")).toBeVisible();
  await axeClean(page);
  await page.goto(outboxLink("terms.first@beige.example"));
  await expect(page).toHaveURL(/\/onboarding\?terms=/);
  // Accepted on the sign-up form, so setup doesn't ask again.
  await expect(page.getByRole("heading", { level: 1, name: "Your profile" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /I agree to the Terms of Service/ })).toHaveCount(0);
  await page.getByLabel("Full name").fill("Tariq First");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Set up your workspace" })).toBeVisible();
  await ctx.close();
});
