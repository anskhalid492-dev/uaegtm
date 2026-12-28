import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Page } from "@playwright/test";

// Shared helpers for customer end-to-end tests in the guarded local test mode:
// emails land in a KV outbox (see e2e/serve.mjs) instead of being sent.
const ROOT = path.resolve(__dirname, "..");
export const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];
export const ORIGIN = "http://localhost:8799";

export function outboxLinkOrNull(email: string, kind: "magic" | "invite" = "magic"): string | null {
  try {
    return outboxLink(email, kind);
  } catch {
    return null;
  }
}

export function outboxLink(email: string, kind: "magic" | "invite" = "magic"): string {
  const key = kind === "magic" ? `e2e-outbox:${email.toLowerCase()}` : `e2e-outbox:${kind}:${email.toLowerCase()}`;
  const out = execFileSync("npx", ["wrangler", "kv", "key", "get", key, "--binding", "KV", "--local", "--persist-to", ".wrangler/e2e-state", "--text"], { cwd: ROOT, encoding: "utf8" });
  const link = out.trim().split("\n").find((l) => l.startsWith("http"));
  if (!link) throw new Error(`no ${kind} link for ${email}`);
  return link;
}

const adminToken = () => (JSON.parse(readFileSync(path.join(__dirname, ".auth.json"), "utf8")) as { token: string }).token;
export async function adminSignIn(page: Page) {
  await page.context().addCookies([{ name: "__Host-uaegtm_admin", value: adminToken(), domain: "localhost", path: "/", secure: true, httpOnly: true, sameSite: "Strict" }]);
}

/** Changes launch controls through the admin page, as an admin would. */
export async function setControls(page: Page, change: (p: Page) => Promise<void>) {
  await adminSignIn(page);
  await page.goto("/admin/launch-controls");
  await change(page);
  await page.getByRole("button", { name: "Save launch controls" }).click();
  await expect(page.getByText("Launch controls saved.")).toBeVisible();
}

let ipCounter = 0;
export async function blockTurnstile(page: Page) {
  // Each visitor arrives from its own address, as real customers do (rate limits are per address).
  await page.setExtraHTTPHeaders({ "cf-connecting-ip": `198.51.100.${(ipCounter = (ipCounter % 250) + 1)}` });
  await page.route("https://challenges.cloudflare.com/**", (r) => r.abort()); // not reachable offline; test mode skips it
}

export async function requestLink(page: Page, email: string, from = "/sign-in") {
  await blockTurnstile(page);
  await page.goto(from);
  await page.getByLabel("Work email").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("Check your email")).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  return outboxLink(email);
}

/** Step 1 asks for the Terms and Privacy Policy when this person hasn't accepted them yet (accounts made outside sign-up). */
export async function acceptTermsIfAsked(page: Page) {
  const box = page.getByRole("checkbox", { name: /I agree to the Terms of Service/ });
  if (await box.count()) await box.check();
}

/** First sign-in: the five-step setup (onboarding v2): profile, create a workspace, All UAE, no preferences, finish. */
export async function onboard(page: Page, name: string, workspace: string) {
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Full name").fill(name);
  await acceptTermsIfAsked(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Set up your workspace" })).toBeVisible();
  await page.getByLabel("Workspace name").fill(workspace);
  await page.getByLabel("Industry").selectOption("Professional services");
  await page.getByLabel("Your role in the company").selectOption("Sales");
  await page.getByRole("button", { name: "Continue" }).click();
  await finishSetupFromMarket(page, name);
}

/** Steps 3–5: All UAE (when this person may set it), no preferences, then Go to Dashboard; lands on Home. */
export async function finishSetupFromMarket(page: Page, name: string) {
  await expect(page.getByRole("heading", { level: 1, name: "Choose your target market" })).toBeVisible();
  const all = page.getByRole("radio", { name: /All UAE/ });
  if (await all.isEnabled()) await all.check();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Your preferences" })).toBeVisible();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "You’re all set!" })).toBeVisible();
  await page.getByRole("button", { name: "Go to Dashboard" }).click();
  await expect(page).toHaveURL(/\/app$/);
  await expect(page.getByRole("heading", { level: 1, name: `Welcome back, ${name.split(" ")[0]}!` })).toBeVisible();
}

/** Setup for someone joining by invitation: name, then join (pending invite) or continue (already joined), then finish. */
export async function setupAsInvited(page: Page, name: string, how: "join" | "joined") {
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Full name").fill(name);
  await acceptTermsIfAsked(page);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Set up your workspace" })).toBeVisible();
  await expect(page.getByLabel("Workspace name")).toHaveCount(0); // never a second workspace
  if (how === "join") await page.getByRole("button", { name: "Join workspace" }).click();
  await expect(page.getByText(/You’re in /)).toBeVisible();
  await page.getByLabel("Your role in the company").selectOption("Sales");
  await page.getByRole("button", { name: "Continue" }).click();
  await finishSetupFromMarket(page, name);
}

/** Signs a new customer in and completes onboarding. */
export async function newCustomer(page: Page, email: string, name: string, workspace: string) {
  await page.goto(await requestLink(page, email));
  await onboard(page, name, workspace);
}
