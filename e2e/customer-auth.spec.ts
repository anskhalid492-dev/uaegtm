import { execFileSync } from "node:child_process";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Customer sign-in (C-38) in the guarded local test mode: links land in a KV outbox (see e2e/serve.mjs).
const ROOT = path.resolve(__dirname, "..");
const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

function outboxLink(email: string): string {
  const out = execFileSync("npx", ["wrangler", "kv", "key", "get", `e2e-outbox:${email.toLowerCase()}`, "--binding", "KV", "--local", "--persist-to", ".wrangler/e2e-state", "--text"], { cwd: ROOT, encoding: "utf8" });
  const link = out.trim().split("\n").find((l) => l.startsWith("http"));
  if (!link) throw new Error(`no sign-in link for ${email}`);
  return link;
}

async function blockTurnstile(page: Page) {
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
