import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { acceptTermsIfAsked, adminSignIn, blockTurnstile, newCustomer, ORIGIN, outboxLink, requestLink, WCAG, setupAsInvited } from "./helpers";

/** The sidebar workspace switcher names the active workspace (the Home page no longer repeats it). */
async function expectActiveWorkspace(page: Page, name: string) {
  await expect(page.locator("button[aria-expanded][aria-controls]").getByText(name, { exact: true }).first()).toBeVisible();
}


// Workspaces and roles (C-41): onboarding, invitations, team management, switching, isolation and suspension.
test.describe.configure({ mode: "serial" });

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).exclude(".cf-turnstile").analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const act = (page: Page, data: Record<string, unknown>) => page.request.post("/api/app/actions", { headers: { origin: ORIGIN, "content-type": "application/json" }, data });
const workspaceIdOf = async (page: Page, name: string) => {
  await adminSignIn(page);
  await page.goto(`/admin/workspaces?q=${encodeURIComponent(name)}`);
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/workspaces\/[\w-]+$/);
  return page.url().split("/").pop()!;
};

test("onboarding, invitation by email, and accepting it with the invited address only", async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  await blockTurnstile(owner);
  await owner.goto(await requestLink(owner, "owner@acme.example"));
  await expect(owner).toHaveURL(/\/onboarding$/);
  await axeClean(owner);
  // Five steps (onboarding v2); required fields are explained, optional ones never block.
  await expect(owner.getByText("Signed in as owner@acme.example.")).toBeVisible();
  await owner.getByRole("button", { name: "Continue" }).click();
  await expect(owner.getByText("Enter your full name.")).toBeVisible();
  await owner.getByLabel("Full name").fill("Omar Owner");
  await acceptTermsIfAsked(owner);
  await owner.getByLabel("Job title").fill("Managing Director");
  await owner.getByRole("button", { name: "Continue" }).click();
  await owner.getByRole("button", { name: "Continue" }).click();
  await expect(owner.getByText("Enter a workspace name of 2 to 80 characters.")).toBeVisible();
  await expect(owner.getByText("Choose an industry.")).toBeVisible();
  await expect(owner.getByText("Choose your role in the company.")).toBeVisible();
  await owner.getByLabel("Workspace name").fill("Acme Trading");
  await owner.getByLabel("Company website").fill("acme.ae");
  await owner.getByLabel("Industry").selectOption("Logistics and supply chain");
  await owner.getByLabel("Your role in the company").selectOption("Founder or owner");
  await owner.getByRole("button", { name: "Continue" }).click();
  // Leaving and coming back resumes at the first unfinished step, with saved answers kept.
  await owner.reload();
  await expect(owner.getByRole("heading", { level: 1, name: "Choose your target market" })).toBeVisible();
  await owner.getByRole("button", { name: "Continue" }).click();
  await expect(owner.getByText("Choose All UAE or at least one emirate.")).toBeVisible();
  await owner.getByRole("radio", { name: /Select emirates/ }).check();
  await owner.getByRole("checkbox", { name: "Dubai" }).check();
  await owner.getByRole("radio", { name: /All UAE/ }).check();
  await expect(owner.getByRole("checkbox", { name: "Dubai" })).toHaveCount(0);
  await owner.getByRole("radio", { name: /Select emirates/ }).check();
  await owner.getByRole("checkbox", { name: "Abu Dhabi" }).check();
  await owner.getByRole("button", { name: "Continue" }).click();
  await expect(owner.getByRole("heading", { level: 1, name: "Your preferences" })).toBeVisible();
  await owner.getByRole("button", { name: "Back" }).click();
  await expect(owner.getByRole("checkbox", { name: "Abu Dhabi" })).toBeChecked(); // kept when going back
  await owner.getByRole("button", { name: "Continue" }).click();
  await owner.getByRole("button", { name: "Continue" }).click();
  await expect(owner.getByRole("heading", { level: 1, name: "You’re all set!" })).toBeVisible();
  await expect(owner.getByText("Account configured")).toBeVisible();
  await expect(owner.getByText(/free introductory credits/)).toHaveCount(0); // trials are off: nothing claimed
  await axeClean(owner);
  if (process.env.E2E_SCREENSHOTS) await owner.screenshot({ path: "test-results/onboarding.png", fullPage: true });
  await owner.getByRole("button", { name: "Go to Dashboard" }).click();
  await expect(owner.getByRole("heading", { name: "Welcome back, Omar!" })).toBeVisible();
  await expect(owner.getByRole("button", { name: /Acme Trading/ })).toBeVisible(); // switcher

  await owner.getByRole("link", { name: "Team" }).click();
  await expect(owner.getByRole("heading", { name: "Team", level: 1 })).toBeVisible();
  await owner.getByLabel("Email").fill("Colleague@Acme.example");
  await owner.getByLabel("Role").selectOption("admin");
  await owner.getByRole("button", { name: "Send invitation" }).click();
  await expect(owner.getByText("Invitation sent to Colleague@Acme.example.")).toBeVisible();
  await expect(owner.getByRole("cell", { name: "colleague@acme.example" })).toBeVisible();
  await axeClean(owner);
  const invite = outboxLink("colleague@acme.example", "invite");
  expect(invite).toMatch(/\/invite\/[\w-]{40,}$/);

  // Someone else signed in can't use it.
  const other = await (await browser.newContext()).newPage();
  await newCustomer(other, "someone.else@example.com", "Sam Else", "Else Co");
  await other.goto(invite);
  await expect(other.getByText("You're signed in with a different address")).toBeVisible();
  const token = invite.split("/").pop()!;
  expect((await act(other, { action: "accept_invitation", token })).status()).toBe(403);

  // The invited colleague: signed out → sign in → back to the invitation → accept → name → workspace.
  const colleague = await (await browser.newContext()).newPage();
  await blockTurnstile(colleague);
  await colleague.goto(invite);
  await expect(colleague.getByText("invited colleague@acme.example to join Acme Trading as admin")).toBeVisible();
  await colleague.getByRole("link", { name: "Sign in to accept" }).click();
  await expect(colleague).toHaveURL(/\/sign-in\?next=/);
  const link = await requestLink(colleague, "colleague@acme.example", colleague.url());
  await colleague.goto(link);
  await expect(colleague).toHaveURL(new RegExp(`/invite/${token}$`));
  await colleague.getByRole("button", { name: "Accept invitation" }).click();
  // Invited people join the workspace; setup never offers them a second one.
  await setupAsInvited(colleague, "Cara Colleague", "joined");
  await expectActiveWorkspace(colleague, "Acme Trading");

  // Single use.
  await colleague.goto(invite);
  await expect(colleague.getByText("This invitation has already been used")).toBeVisible();
  await owner.reload();
  await expect(owner.getByText("No pending invitations")).toBeVisible();
  await expect(owner.getByRole("cell", { name: /^Cara Colleague/ })).toBeVisible();
  if (process.env.E2E_SCREENSHOTS) await owner.screenshot({ path: "test-results/team.png", fullPage: true });
});

test("roles, removal and cross-workspace isolation are enforced on the server", async ({ browser }) => {
  const owner = await (await browser.newContext()).newPage();
  await newCustomer(owner, "boss@gulf.example", "Bilal Boss", "Gulf Realty");
  const outsider = await (await browser.newContext()).newPage();
  await newCustomer(outsider, "outsider@else.example", "Olga Outsider", "Outside Co");
  const gulf = await workspaceIdOf(await (await browser.newContext()).newPage(), "Gulf Realty");

  // Someone from another workspace can't read, change, invite into, switch to or delete it.
  for (const data of [
    { action: "switch_workspace", workspaceId: gulf },
    { action: "update_workspace", workspaceId: gulf, workspace: { name: "Hijacked" } },
    { action: "invite", workspaceId: gulf, email: "evil@else.example", role: "admin" },
    { action: "delete_workspace", workspaceId: gulf, confirmName: "Gulf Realty" },
    { action: "leave_workspace", workspaceId: gulf },
  ]) {
    expect((await act(outsider, data)).status(), data.action).toBe(404);
  }
  // Same-origin only; signed-out requests are refused.
  expect((await outsider.request.post("/api/app/actions", { headers: { origin: "https://evil.example", "content-type": "application/json" }, data: { action: "switch_workspace", workspaceId: gulf } })).status()).toBe(403);
  const anon = await browser.newContext();
  expect((await anon.request.post("/api/app/actions", { headers: { origin: ORIGIN, "content-type": "application/json" }, data: { action: "switch_workspace", workspaceId: gulf } })).status()).toBe(401);
  await owner.reload();
  await expectActiveWorkspace(owner, "Gulf Realty");

  // Invite a member; a member can't invite or manage people.
  await owner.goto("/app/settings/team");
  await owner.getByLabel("Email").fill("member@gulf.example");
  await owner.getByRole("button", { name: "Send invitation" }).click();
  await expect(owner.getByText("Invitation sent to member@gulf.example.")).toBeVisible();
  const member = await (await browser.newContext()).newPage();
  await blockTurnstile(member);
  await member.goto(await requestLink(member, "member@gulf.example"));
  await setupAsInvited(member, "Mia Member", "join"); // pending invitation shown at onboarding
  await expectActiveWorkspace(member, "Gulf Realty");
  await member.goto("/app/settings/team");
  await expect(member.getByRole("button", { name: "Send invitation" })).toHaveCount(0);
  expect((await act(member, { action: "invite", workspaceId: gulf, email: "x@gulf.example", role: "member" })).status()).toBe(403);
  await member.goto("/app/settings");
  await expect(member.getByRole("button", { name: "Save changes" })).toHaveCount(0);
  expect((await act(member, { action: "update_workspace", workspaceId: gulf, workspace: { name: "Renamed" } })).status()).toBe(403);

  // The last owner can't leave.
  expect((await act(owner, { action: "leave_workspace", workspaceId: gulf })).status()).toBe(409);

  // Role change, then removal: access ends at once.
  await owner.goto("/app/settings/team");
  await owner.getByLabel("Role for Mia Member").selectOption("admin");
  await expect(owner.getByText("Mia Member is now admin.")).toBeVisible();
  await owner.getByRole("row", { name: /Mia Member/ }).getByRole("button", { name: "Remove" }).click();
  await owner.getByRole("dialog").getByRole("button", { name: "Remove member" }).click();
  await expect(owner.getByText("Mia Member no longer has access.")).toBeVisible();
  await member.goto("/app");
  await expect(member).toHaveURL(/\/onboarding$/);
  expect((await act(member, { action: "switch_workspace", workspaceId: gulf })).status()).toBe(404);
});

test("several workspaces: create, switch, and settings", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await newCustomer(page, "multi@example.com", "Maya Multi", "First Workspace");
  await page.getByRole("button", { name: /First Workspace/ }).click();
  await page.getByRole("link", { name: "Create workspace" }).click();
  await expect(page.getByRole("heading", { name: "Create a workspace" })).toBeVisible();
  await page.getByLabel("Workspace name").fill("Second Workspace");
  await page.getByLabel("Website").fill("second.ae");
  await page.getByRole("radio", { name: "Market research" }).check();
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expectActiveWorkspace(page, "Second Workspace");

  await page.getByRole("button", { name: /Second Workspace/ }).click();
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/switcher.png", fullPage: false });
  await page.getByRole("button", { name: "First Workspace" }).click();
  await expectActiveWorkspace(page, "First Workspace");

  await page.goto("/app/settings");
  await axeClean(page);
  await page.getByLabel("Workspace name").fill("First Workspace Renamed");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Workspace details saved.")).toBeVisible();
  await expect(page.getByRole("button", { name: /First Workspace Renamed/ })).toBeVisible();

  // Deleting needs the exact name typed.
  await page.getByRole("button", { name: "Delete workspace" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Delete workspace" })).toBeDisabled();
  await dialog.getByLabel("Type First Workspace Renamed to confirm").fill("First Workspace Renamed");
  await dialog.getByRole("button", { name: "Delete workspace" }).click();
  await expectActiveWorkspace(page, "Second Workspace");
  await page.getByRole("button", { name: /Second Workspace/ }).click();
  await expect(page.getByRole("button", { name: "First Workspace Renamed" })).toHaveCount(0);
});

test("admin: customers and workspaces, notes, suspension enforced everywhere, audit log", async ({ browser, page }) => {
  const customer = await (await browser.newContext()).newPage();
  await newCustomer(customer, "suspend.me@example.com", "Sara Suspend", "Suspend Test Co");

  await adminSignIn(page);
  await page.goto("/admin/customers?q=suspend.me");
  await axeClean(page);
  await page.getByRole("link", { name: "Sara Suspend" }).click();
  await expect(page.getByRole("heading", { name: "Sara Suspend" })).toBeVisible();
  await expect(page.getByText("Email link")).toBeVisible();
  await page.getByLabel("Add a note").fill("Pilot customer from the Dubai roadshow");
  await page.getByRole("button", { name: "Add note" }).click();
  await expect(page.getByText("Pilot customer from the Dubai roadshow")).toBeVisible();
  await axeClean(page);

  await page.getByRole("link", { name: "Suspend Test Co" }).click();
  await expect(page.getByRole("heading", { name: "Suspend Test Co" })).toBeVisible();
  await page.getByRole("button", { name: "Suspend workspace" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Suspend workspace" })).toBeDisabled();
  await dialog.getByLabel("Reason (internal)").fill("Testing suspension");
  await dialog.getByRole("button", { name: "Suspend workspace" }).click();
  await expect(page.getByText("Reason: Testing suspension")).toBeVisible();
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/admin-workspace.png", fullPage: true });
  const id = page.url().split("/").pop()!;

  // The customer is blocked on pages and on the API, and never sees the internal reason.
  await customer.goto("/app/settings/team");
  await expect(customer.getByText("Suspend Test Co is suspended")).toBeVisible();
  await expect(customer.getByText("Testing suspension")).toHaveCount(0);
  if (process.env.E2E_SCREENSHOTS) await customer.screenshot({ path: "test-results/suspended.png", fullPage: false });
  expect((await act(customer, { action: "invite", workspaceId: id, email: "x@example.com", role: "member" })).status()).toBe(403);

  await page.getByRole("button", { name: "Reactivate workspace" }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: "Reactivate workspace" })).toBeDisabled(); // a reason is required
  await page.getByRole("dialog").getByLabel("Reason (internal)").fill("Customer confirmed, all clear");
  await page.getByRole("dialog").getByRole("button", { name: "Reactivate workspace" }).click();
  await expect(page.getByRole("button", { name: "Suspend workspace" })).toBeVisible();
  await customer.goto("/app");
  await expectActiveWorkspace(customer, "Suspend Test Co");

  await page.goto("/admin/audit-logs");
  await expect(page.getByRole("table").getByText("Workspace suspended").first()).toBeVisible();
  await expect(page.getByRole("table").getByText("Workspace reactivated").first()).toBeVisible();
  await expect(page.getByRole("table").getByText("Internal note added").first()).toBeVisible();
  await expect(page.getByText("Pilot customer from the Dubai roadshow")).toHaveCount(0);
});

test("team page works on a phone", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await newCustomer(page, "phone.owner@example.com", "Pat Phone", "Phone Co");
  await page.goto("/app/settings/team");
  await expect(page.getByRole("button", { name: "Send invitation" })).toBeVisible();
  await axeClean(page);
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: "test-results/team-mobile.png", fullPage: true });
  await ctx.close();
});
