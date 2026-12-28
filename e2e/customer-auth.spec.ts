import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { acceptTermsIfAsked, blockTurnstile, onboard, outboxLink, outboxLinkOrNull, requestLink, setControls, WCAG } from "./helpers";

// Customer sign-in (C-38) and launch controls (C-39) in the guarded local test mode.
test.describe.configure({ mode: "serial" });

test("signed-out visitors are sent to sign-in; the page is accessible and validates email", async ({ page }) => {
  await blockTurnstile(page);
  await page.goto("/app");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { name: "Log in", exact: true })).toBeVisible();
  const axe = await new AxeBuilder({ page }).withTags(WCAG).exclude(".cf-turnstile").analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("Enter your work email, like name@company.ae.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0); // no Google credentials locally
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/sign-in.png" });
});

test("sign up (C-103): accessible, linked from log in, and its email link creates the account", async ({ page }) => {
  await blockTurnstile(page);
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/sign-up$/);
  await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const axe = await new AxeBuilder({ page }).withTags(WCAG).exclude(".cf-turnstile").analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/sign-up.png" });
  await expect(page.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/sign-in");
  await page.getByLabel("Work email").fill("new.signup@example.com");
  await page.getByRole("checkbox", { name: /I agree to the Terms of Service/ }).check();
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page.getByText("We sent your sign-up link to")).toBeVisible();
  await page.goto(outboxLink("new.signup@example.com"));
  await expect(page).toHaveURL(/\/onboarding\?terms=/);
  await expect(page.getByText("Signed in as new.signup@example.com.")).toBeVisible();
});

test("a magic link signs in once, and a customer session never opens the admin panel", async ({ page, browser }) => {
  const link = await requestLink(page, "First.Customer@Example.com");
  await page.goto(link);
  await expect(page).toHaveURL(/\/onboarding$/);
  await expect(page.getByText("Signed in as first.customer@example.com.")).toBeVisible();
  await onboard(page, "First Customer", "First Trading");

  const cookies = await page.context().cookies();
  const session = cookies.find((c) => c.name.endsWith("uaegtm.session_token"))!;
  expect(session).toMatchObject({ httpOnly: true, sameSite: "Lax" });

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login$/);

  // A used link doesn't work again, e.g. for someone who later finds the email.
  const stranger = await browser.newContext();
  const strangerPage = await stranger.newPage();
  await blockTurnstile(strangerPage);
  await strangerPage.goto(link);
  await expect(strangerPage).toHaveURL(/\/sign-in\?error=/);
  await expect(strangerPage.getByText("That sign-in link has expired or was already used.")).toBeVisible();
  await strangerPage.goto("/app");
  await expect(strangerPage).toHaveURL(/\/sign-in$/);
  await stranger.close();
});

test("account page lists devices; signing out other devices and everywhere works", async ({ page, browser }) => {
  const email = "devices@example.com";
  await page.goto(await requestLink(page, email));
  await onboard(page, "Device Tester", "Devices LLC");

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto(await requestLink(otherPage, email));
  await expect(otherPage).toHaveURL(/\/app$/);

  await page.goto("/app/settings/security");
  await expect(page.getByRole("heading", { name: "Login & security", level: 1 })).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await expect(page.locator("tbody").getByText("This device", { exact: true })).toHaveCount(1);
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/account.png", fullPage: true });

  await page.getByRole("button", { name: "Sign out other devices" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out other devices" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await otherPage.goto("/app");
  await expect(otherPage).toHaveURL(/\/sign-in$/);
  await other.close();

  await page.getByRole("button", { name: "Sign out everywhere" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Sign out everywhere" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto("/app");
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("works on a phone: sign-in, home and account fit the screen and stay accessible", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const noSideScroll = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  await blockTurnstile(page);
  await page.goto("/sign-in");
  expect(await noSideScroll()).toBe(true);
  await page.goto(await requestLink(page, "mobile@example.com"));
  await expect(page).toHaveURL(/\/onboarding$/);
  expect(await noSideScroll()).toBe(true);
  await onboard(page, "Mobile User", "Mobile Co");
  expect(await noSideScroll()).toBe(true);
  // Account and sign-out are reachable on a phone, not only on desktop.
  // The account menu sits on the avatar in the top bar at every size (sidebar footer removed, 2026-12-19).
  await page.getByRole("banner").getByRole("button", { name: /account menu$/ }).click();
  await page.getByRole("menuitem", { name: "My account" }).click();
  await expect(page).toHaveURL(/\/app\/settings\/profile$/);
  expect(await noSideScroll()).toBe(true);
  await page.getByRole("banner").getByRole("button", { name: /account menu$/ }).click();
  await expect(page.getByRole("menuitem", { name: "Sign out" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  const axe = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/mobile-account.png", fullPage: true });
  await ctx.close();
});

test("launch controls: closing sign-in is enforced on the server, including direct API calls and open sessions", async ({ page, browser }) => {
  // A customer who is signed in before sign-in closes.
  const customer = await browser.newContext();
  const cpage = await customer.newPage();
  await cpage.goto(await requestLink(cpage, "before-close@example.com"));
  await expect(cpage).toHaveURL(/\/onboarding$/);

  await setControls(page, async (p) => {
    const axe = await new AxeBuilder({ page: p }).withTags(WCAG).analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    await p.getByRole("checkbox", { name: "Customer sign-in", exact: true }).uncheck();
  });

  // Direct API requests, skipping the page entirely.
  const api = page.request;
  const json = { "content-type": "application/json", origin: "http://localhost:8799" };
  expect((await api.post("/api/auth/sign-in/magic-link", { headers: json, data: { email: "bypass@example.com", callbackURL: "/app" } })).status()).toBe(403);
  expect((await api.post("/api/auth/sign-in/social", { headers: json, data: { provider: "google", callbackURL: "/app" } })).status()).toBe(403);
  const verify = await api.get("/api/auth/magic-link/verify?token=anything&callbackURL=/app", { maxRedirects: 0 });
  expect(verify.status()).toBe(303);
  expect(verify.headers()["location"]).toContain("/sign-in?error=closed");
  expect(outboxLinkOrNull("bypass@example.com")).toBeNull();

  // The open session stops working; the sign-in page says it's closed.
  await cpage.goto("/app");
  await expect(cpage).toHaveURL(/\/sign-in$/);
  await expect(cpage.getByText("Sign-in isn't open yet")).toBeVisible();
  // Sign up follows the same switches: closed means no form, just the notice.
  await cpage.goto("/sign-up");
  await expect(cpage.getByText("Sign-ups open soon")).toBeVisible();
  await expect(cpage.getByRole("button", { name: "Create account", exact: true })).toHaveCount(0);
  await cpage.goto("/sign-in");
  await customer.close();

  // Admin is unaffected by customer launch controls.
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: /Dashboard|Overview/ }).first()).toBeVisible();
});

test("launch controls: invitation-only registration sends links only to addresses on the access list", async ({ page, browser }) => {
  await setControls(page, async (p) => {
    await p.getByRole("checkbox", { name: "Customer sign-in", exact: true }).check();
    await p.getByLabel("Customer registration").selectOption("invite_only");
  });

  const visitor = await browser.newContext();
  const vpage = await visitor.newPage();
  await blockTurnstile(vpage);
  await vpage.goto("/sign-in");
  await vpage.getByLabel("Work email").fill("not-invited@example.com");
  await vpage.getByRole("button", { name: "Email me a link" }).click();
  await expect(vpage.getByText("If this address has access")).toBeVisible(); // same answer, no promise
  expect(outboxLinkOrNull("not-invited@example.com")).toBeNull();

  await page.getByLabel("Email", { exact: true }).fill("Invited@Example.com");
  await page.getByRole("button", { name: "Add address" }).click();
  await expect(page.getByRole("cell", { name: "invited@example.com" })).toBeVisible();

  await vpage.goto(await requestLink(vpage, "invited@example.com"));
  await expect(vpage).toHaveURL(/\/onboarding$/);
  // On the access list, so they may create their own workspace during invitation-only.
  await vpage.getByLabel("Full name").fill("Vera Invited");
  await acceptTermsIfAsked(vpage);
  await vpage.getByRole("button", { name: "Continue" }).click();
  await expect(vpage.getByLabel("Workspace name")).toBeVisible();
  await visitor.close();

  // Back to the environment default for any later tests.
  await setControls(page, async (p) => {
    await p.getByRole("radio", { name: "Public", exact: true }).click(); // re-applies the preset
  });
  await page.goto("/admin/audit-logs");
  await expect(page.getByRole("table").getByText("Launch controls changed").first()).toBeVisible();
  await expect(page.getByRole("table").getByText("Customer access granted")).toBeVisible();
});
