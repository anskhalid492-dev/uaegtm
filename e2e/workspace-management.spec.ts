// Admin → Workspaces management (core/0032): directory filters, the four tabs, restriction (server-side
// blocks for reveals, exports, purchases and invitations; everything else keeps working), member and
// ownership actions with reasons, the monthly limit, and the activity timeline. Synthetic accounts only.
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { adminSignIn, blockTurnstile, newCustomer, ORIGIN, requestLink, setupAsInvited, WCAG } from "./helpers";

const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const act = (page: Page, data: Record<string, unknown>) => page.request.post("/api/app/actions", { headers: { origin: ORIGIN, "content-type": "application/json" }, data });
const shot = async (page: Page, name: string) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/${name}.png`, fullPage: true });
};
const WHY = "Chargeback review, ticket 5521";

async function reasoned(page: Page, open: string, confirm: string, setup?: (d: ReturnType<Page["getByRole"]>) => Promise<void>) {
  await page.getByRole("button", { name: open, exact: true }).click();
  const d = page.getByRole("dialog");
  if (setup) await setup(d);
  await expect(d.getByRole("button", { name: confirm })).toBeDisabled(); // a reason is required
  await d.getByLabel("Reason (internal)").fill(WHY);
  await d.getByRole("button", { name: confirm }).click();
  await expect(d).toHaveCount(0);
}

test("Workspace management: directory, restriction, members, ownership, limit and activity", async ({ browser }) => {
  test.setTimeout(300_000);
  // A customer workspace with an invited member and one pending invitation.
  const owner = await (await browser.newContext()).newPage();
  await blockTurnstile(owner);
  await newCustomer(owner, "wanda.owner@managed.example", "Wanda Owner", "Managed Co");
  await owner.goto("/app/settings/team");
  for (const email of ["milo.member@managed.example", "pending.person@managed.example"]) {
    await owner.getByLabel("Email").fill(email);
    await owner.getByLabel("Role").selectOption("member");
    await owner.getByRole("button", { name: "Send invitation" }).click();
    await expect(owner.getByText(`Invitation sent to ${email}.`)).toBeVisible();
  }
  const member = await (await browser.newContext()).newPage();
  await blockTurnstile(member);
  await member.goto(await requestLink(member, "milo.member@managed.example"));
  await setupAsInvited(member, "Milo Member", "join");

  // ---------- directory ----------
  const admin = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  await adminSignIn(admin);
  await admin.goto("/admin/workspaces?q=Managed%20Co");
  const table = admin.getByRole("table", { name: "Customer workspaces" });
  const row = table.getByRole("row", { name: /Managed Co/ });
  await expect(row).toContainText("wanda.owner@managed.example");
  await expect(row).toContainText("Active");
  await expect(row).toContainText("None"); // no monthly limit
  await axeClean(admin);
  await admin.getByLabel("Status").selectOption("restricted");
  await admin.getByRole("button", { name: "Apply filters" }).click();
  await expect(admin.getByText("No workspaces match")).toBeVisible();
  await admin.goto("/admin/workspaces?q=Managed%20Co");
  await row.getByRole("link", { name: "Managed Co" }).click();
  await expect(admin.getByRole("heading", { level: 1, name: "Managed Co" })).toBeVisible();
  const id = admin.url().split("/").pop()!.split("?")[0];
  await expect(admin.getByRole("navigation", { name: "Workspace sections" }).getByRole("link")).toHaveCount(4);
  await axeClean(admin);

  // ---------- restriction ----------
  await reasoned(admin, "Restrict workspace", "Restrict workspace");
  await expect(admin.getByText(/Reveals, exports and downloads, credit purchases and new invitations are blocked/)).toBeVisible();
  await shot(admin, "admin-workspace-overview");
  // The customer is told, can still use the app, and every blocked action is refused by the server.
  await owner.goto("/app");
  await expect(owner.getByText("This workspace is restricted")).toBeVisible();
  await owner.goto("/app/lists");
  await expect(owner.getByRole("heading", { level: 1 })).toBeVisible();
  const refused = async (body: Record<string, unknown>) => {
    const r = await act(owner, { workspaceId: id, ...body });
    expect(r.status(), JSON.stringify(body)).toBe(403);
    expect(((await r.json()) as { error: string }).error).toMatch(/restricted/);
  };
  await refused({ action: "reveal.preview", refs: ["b2b:ct_000000000000000000000001"], fields: ["email"] });
  await refused({ action: "export.preview", kind: "people", refs: ["b2b:ct_000000000000000000000001"], fields: ["email"] });
  await refused({ action: "billing.checkout", packId: "pack_starter", idempotencyKey: "e2e-restricted-checkout-1" });
  await refused({ action: "invite", email: "late@managed.example", role: "member" });
  await admin.goto("/admin/workspaces?status=restricted&q=Managed");
  await expect(admin.getByRole("row", { name: /Managed Co/ })).toContainText("Restricted");

  // ---------- members & permissions ----------
  await admin.goto(`/admin/workspaces/${id}?tab=members`);
  await admin.getByRole("button", { name: "Change role of Milo Member" }).click();
  let d = admin.getByRole("dialog");
  await d.getByLabel("New role").selectOption("admin");
  await d.getByLabel("Reason (internal)").fill(WHY);
  await d.getByRole("button", { name: "Change role" }).click();
  await expect(admin.getByRole("row", { name: /Milo Member/ })).toContainText("Admin");
  await admin.getByRole("button", { name: "Revoke the invitation to pending.person@managed.example" }).click();
  d = admin.getByRole("dialog");
  await d.getByLabel("Reason (internal)").fill(WHY);
  await d.getByRole("button", { name: "Revoke invitation" }).click();
  await expect(admin.getByRole("row", { name: /pending.person@managed.example/ })).toContainText("Revoked");
  await admin.getByRole("button", { name: "Transfer ownership from Wanda Owner" }).click();
  d = admin.getByRole("dialog");
  await expect(d.getByRole("button", { name: "Transfer ownership" })).toBeDisabled();
  await d.getByLabel("New owner").selectOption({ label: "Milo Member (Admin)" });
  await d.getByLabel("Reason (internal)").fill(WHY);
  await d.getByRole("button", { name: "Transfer ownership" }).click();
  await expect(admin.getByRole("row", { name: /Milo Member/ })).toContainText("Owner");
  await expect(admin.getByRole("row", { name: /Wanda Owner/ })).toContainText("Admin");
  await axeClean(admin);
  await shot(admin, "admin-workspace-members");

  // ---------- credits & spending ----------
  await admin.goto(`/admin/workspaces/${id}?tab=credits`);
  await reasoned(admin, "Change monthly limit", "Save limit", async (dlg) => {
    await dlg.getByLabel("Credits per month").fill("250");
  });
  const capPanel = admin.locator("section", { has: admin.getByRole("heading", { name: "Workspace monthly limit" }) });
  await expect(capPanel).toContainText("250");
  await expect(capPanel).toContainText(/Used in \d{4}-\d{2}/);
  await axeClean(admin);
  await shot(admin, "admin-workspace-credits");

  // ---------- activity ----------
  await admin.goto(`/admin/workspaces/${id}?tab=activity`);
  const tl = admin.getByRole("list").filter({ hasText: "Workspace restricted" });
  for (const t of ["Workspace restricted", "Role changed (admin)", "Invitation revoked (admin)", "Ownership transferred (admin)", "Workspace monthly limit changed", "Workspace created"]) await expect(tl.getByText(t).first()).toBeVisible();
  await expect(tl).toContainText(`reason: ${WHY}`);
  await axeClean(admin);
  await shot(admin, "admin-workspace-activity");

  // ---------- lift the restriction ----------
  await admin.goto(`/admin/workspaces/${id}`);
  await reasoned(admin, "Lift restriction", "Lift restriction");
  await owner.goto("/app");
  await expect(owner.getByText("This workspace is restricted")).toHaveCount(0);
  const inv = await act(owner, { workspaceId: id, action: "invite", email: "after.lift@managed.example", role: "member" });
  expect(inv.status()).toBe(200);

  // Phone: directory and workspace page don't scroll sideways.
  await admin.setViewportSize({ width: 390, height: 844 });
  for (const url of ["/admin/workspaces", `/admin/workspaces/${id}?tab=members`]) {
    await admin.goto(url);
    expect(await admin.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), url).toBe(true);
  }

  // Customers can't reach any of it.
  expect((await owner.request.post(`/api/admin/workspaces/${id}/manage`, { headers: { origin: ORIGIN, "content-type": "application/json" }, data: { op: "lift_restriction", reason: WHY } })).status()).toBeGreaterThanOrEqual(401);
});
