import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Customer sign-in (C-38) in the guarded local test mode: links land in a KV outbox (see e2e/serve.mjs).
const ROOT = path.resolve(__dirname, "..");
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

function outboxLinkOrNull(email: string): string | null {
  try {
    return outboxLink(email);
  } catch {
    return null;
  }
}

function outboxLink(email: string): string {
  const out = execFileSync("npx", ["wrangler", "kv", "key", "get", `e2e-outbox:${email.toLowerCase()}`, "--binding", "KV", "--local", "--persist-to", ".wrangler/e2e-state", "--text"], { cwd: ROOT, encoding: "utf8" });
  const link = out.trim().split("\n").find((l) => l.startsWith("http"));
  if (!link) throw new Error(`no sign-in link for ${email}`);
  return link;
}

const adminToken = () => (JSON.parse(readFileSync(path.join(__dirname, ".auth.json"), "utf8")) as { token: string }).token;
async function adminSignIn(page: Page) {
  await page.context().addCookies([{ name: "__Host-uaegtm_admin", value: adminToken(), domain: "localhost", path: "/", secure: true, httpOnly: true, sameSite: "Strict" }]);
}

/** Changes launch controls through the admin page, as an admin would. */
async function setControls(page: Page, change: (p: Page) => Promise<void>) {
  await adminSignIn(page);
  await page.goto("/admin/launch-controls");
  await change(page);
  await page.getByRole("button", { name: "Save launch controls" }).click();
  await expect(page.getByText("Launch controls saved.")).toBeVisible();
}

let ipCounter = 0;
async function blockTurnstile(page: Page) {
  // Each visitor arrives from its own address, as real customers do (rate limits are per address).
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": `198.51.100.${(ipCounter = (ipCounter % 250) + 1)}` });
  await page.route("https://challenges.cloudflare.com/**", (r) => r.abort()); // not reachable offline; test mode skips it
}

async function requestLink(page: Page, email: string) {
  await blockTurnstile(page);
  await page.goto("/sign-in");
  await page.getByLabel("Work email").fill(email);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByText("Check your email")).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/check-email.png" });
  return outboxLink(email);
}

test.describe.configure({ mode: "serial" });

test("signed-out visitors are sent to sign-in; the page is accessible and validates email", async ({ page }) => {
  await blockTurnstile(page);
  await page.goto("/app");
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole("heading", { name: "Sign in to UAEGTM" })).toBeVisible();
  const axe = await new AxeBuilder({ page }).withTags(WCAG).exclude(".cf-turnstile").analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
  await page.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(page.getByText("Enter your work email, like name@company.ae.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0); // no Google credentials locally
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/sign-in.png" });
});

test("a magic link signs in once, and a customer session never opens the admin panel", async ({ page, browser }) => {
  const link = await requestLink(page, "First.Customer@Example.com");
  await page.goto(link);
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { name: "Welcome to UAEGTM" })).toBeVisible();
  await expect(page.getByText("Signed in as first.customer@example.com.")).toBeVisible();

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
  await expect(page).toHaveURL(/\/app$/);

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto(await requestLink(otherPage, email));
  await expect(otherPage).toHaveURL(/\/app$/);

  await page.goto("/app/account");
  await expect(page.getByRole("heading", { name: "Account", level: 1 })).toBeVisible();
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
  await expect(page.getByRole("heading", { name: "Welcome to UAEGTM" })).toBeVisible();
  expect(await noSideScroll()).toBe(true);
  // Account and sign-out are reachable on a phone, not only on desktop.
  await page.getByRole("link", { name: "Account" }).first().click();
  await expect(page).toHaveURL(/\/app\/account$/);
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
  expect(await noSideScroll()).toBe(true);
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
  await expect(cpage).toHaveURL(/\/app$/);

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
  await vpage.getByRole("button", { name: "Email me a sign-in link" }).click();
  await expect(vpage.getByText("If this address has access")).toBeVisible(); // same answer, no promise
  expect(outboxLinkOrNull("not-invited@example.com")).toBeNull();

  await page.getByLabel("Email", { exact: true }).fill("Invited@Example.com");
  await page.getByRole("button", { name: "Add address" }).click();
  await expect(page.getByRole("cell", { name: "invited@example.com" })).toBeVisible();

  await vpage.goto(await requestLink(vpage, "invited@example.com"));
  await expect(vpage).toHaveURL(/\/app$/);
  await visitor.close();

  // Back to the environment default for any later tests.
  await setControls(page, async (p) => {
    await p.getByRole("radio", { name: "Public", exact: true }).click(); // re-applies the preset
  });
  await page.goto("/admin/audit-logs");
  await expect(page.getByText("Launch controls changed").first()).toBeVisible();
  await expect(page.getByText("Customer access granted")).toBeVisible();
});
