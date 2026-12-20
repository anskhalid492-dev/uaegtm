// MCP server (C-90) against the local Worker, with the official MCP client SDK: discovery, client
// registration, OAuth 2.1 + PKCE through the consent page, tools, workspace isolation, paid reveals with
// confirmation and no double charge, exports by reference, limits, revocation, restriction and the
// master switch. Synthetic data only (published by b2b.spec.ts). No external AI client is involved.
import { createHash, randomBytes } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { expect, test, type APIRequestContext, type Page } from "@playwright/test";
import { adminSignIn, blockTurnstile, newCustomer, ORIGIN, WCAG } from "./helpers";

const REDIRECT = "https://assistant.example/oauth/callback";
const RESOURCE = `${ORIGIN}/mcp`;
const b64url = (b: Buffer) => b.toString("base64url");
const axeClean = async (page: Page) => {
  const r = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
};
const shot = async (page: Page, name: string) => {
  if (process.env.E2E_SCREENSHOTS) await page.screenshot({ path: `test-results/${name}.png`, fullPage: true });
};

type Json = Record<string, unknown>;

async function adminSettings(admin: Page, change: (p: Page) => Promise<void>, reason: string) {
  await admin.goto("/admin/mcp");
  await admin.getByRole("tab", { name: "Configuration" }).click();
  await change(admin);
  await admin.getByLabel("Reason for this change").fill(reason);
  await admin.getByRole("button", { name: "Save settings" }).click();
  await expect(admin.getByText("Settings saved.")).toBeVisible();
}

async function register(req: APIRequestContext, name: string) {
  const r = await req.post("/oauth/register", { data: { client_name: name, redirect_uris: [REDIRECT], token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] }, headers: { "cf-connecting-ip": "203.0.113.7" } });
  return r;
}

/** The full browser authorization: consent page as the signed-in customer, then the token exchange. */
async function authorize(page: Page, clientId: string, opts: { scopes?: string[]; check?: string[]; onConsent?: () => Promise<void> } = {}) {
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const state = b64url(randomBytes(8));
  const q = new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: REDIRECT, code_challenge: challenge, code_challenge_method: "S256", state, scope: (opts.scopes ?? ["uaegtm.read", "uaegtm.lists", "uaegtm.reveal", "uaegtm.export"]).join(" "), resource: RESOURCE });
  // The 302 back to the assistant: Playwright doesn't route a redirect's follow-up, so read the request
  // and stop it there (the made-up host isn't reachable anyway).
  await page.route("https://assistant.example/**", (r) => r.abort());
  await page.goto(`/oauth/authorize?${q}`);
  await expect(page.getByRole("heading", { level: 1, name: /^Connect E2E Assistant/ })).toBeVisible();
  for (const label of opts.check ?? []) await page.getByLabel(label).check();
  if (opts.onConsent) await opts.onConsent();
  const [cb] = await Promise.all([page.waitForRequest((r) => r.url().startsWith("https://assistant.example/")), page.getByRole("button", { name: "Allow and connect" }).click()]);
  await page.unroute("https://assistant.example/**");
  const back = new URL(cb.url());
  expect(back.searchParams.get("code")).toBeTruthy();
  expect(back.searchParams.get("state")).toBe(state);
  expect(back.searchParams.get("iss")).toBe(ORIGIN); // RFC 9207 (ChatGPT requires it)
  const t = await page.request.post("/oauth/token", { form: { grant_type: "authorization_code", code: back.searchParams.get("code")!, redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier, resource: RESOURCE } });
  expect(t.status()).toBe(200);
  return (await t.json()) as { access_token: string; refresh_token: string; scope: string; expires_in: number };
}

async function connect(token: string) {
  const client = new Client({ name: "uaegtm-e2e", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(RESOURCE), { authProvider: { token: async () => token } }));
  return client;
}

async function call(client: Client, name: string, args: Json = {}) {
  const r = (await client.callTool({ name, arguments: args })) as { isError?: boolean; structuredContent?: Json; content: { type: string; text: string }[] };
  let data: Json;
  try {
    data = (r.structuredContent ?? JSON.parse(r.content[0].text)) as Json;
  } catch {
    // The SDK checks arguments against the published schema first and answers in plain text.
    data = { error: { code: /validation/i.test(r.content[0]?.text ?? "") ? "invalid_arguments" : "unknown", message: r.content[0]?.text ?? "" } };
  }
  return { error: r.isError ? ((data.error as { code: string; message: string }) ?? { code: "unknown", message: "" }) : null, data };
}

test("MCP: OAuth + PKCE, tools, isolation, paid reveal and export with confirmation, limits, revocation", async ({ browser }) => {
  test.setTimeout(600_000);
  const admin = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  await adminSignIn(admin);

  // ---------- off by default: nothing works ----------
  await admin.goto("/admin/mcp");
  await expect(admin.getByRole("heading", { level: 1, name: "MCP" })).toBeVisible();
  await expect(admin.getByText("No new connections can be made and every tool call is refused.")).toBeVisible();
  await axeClean(admin);
  expect((await register(admin.request, "E2E Assistant")).status()).toBe(403); // registration refused while off

  // Discovery and an unauthenticated call (works while off: only metadata).
  const prm = await admin.request.get("/.well-known/oauth-protected-resource/mcp");
  expect(prm.status()).toBe(200);
  const prmJson = (await prm.json()) as { resource: string; authorization_servers: string[]; scopes_supported: string[] };
  expect(prmJson.resource).toBe(RESOURCE);
  expect(prmJson.authorization_servers).toEqual([ORIGIN]);
  const asm = (await (await admin.request.get("/.well-known/oauth-authorization-server")).json()) as Json;
  expect(asm).toMatchObject({ issuer: ORIGIN, authorization_endpoint: `${ORIGIN}/oauth/authorize`, token_endpoint: `${ORIGIN}/oauth/token`, registration_endpoint: `${ORIGIN}/oauth/register`, code_challenge_methods_supported: ["S256"], client_id_metadata_document_supported: true });
  const anon = await admin.request.post("/mcp", { data: { jsonrpc: "2.0", id: 1, method: "tools/list" }, headers: { accept: "application/json, text/event-stream" } });
  expect(anon.status()).toBe(401);
  expect(anon.headers()["www-authenticate"]).toContain("resource_metadata=");
  const bogus = await admin.request.post("/mcp", { data: { jsonrpc: "2.0", id: 1, method: "tools/list" }, headers: { authorization: "Bearer not-a-real-token", accept: "application/json, text/event-stream" } });
  expect(bogus.status()).toBe(401);
  // The internal route can't be reached from outside, with or without a forged hand-off header.
  for (const h of [{}, { "x-uaegtm-mcp-handoff": "00000000-0000-4000-8000-000000000000" }] as Record<string, string>[]) expect((await admin.request.post("/api/mcp-internal", { data: {}, headers: h })).status()).toBe(404);

  // ---------- an admin switches it on (reason required, audited) ----------
  await adminSettings(admin, (p) => p.getByLabel("MCP on").check(), "E2E: enable MCP for the protocol test");
  await admin.goto("/admin/mcp");
  await expect(admin.getByText("Customers can connect assistants and tools work for connected workspaces.")).toBeVisible();
  await shot(admin, "admin-mcp-overview");

  // Credits, reveals and exports for the customer (test prices, as in b2b.spec.ts).
  const owner = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await blockTurnstile(owner);
  await newCustomer(owner, "ava.mcp@mcp.example", "Ava Assistant", "MCP Test Co");
  const other = await (await browser.newContext()).newPage();
  await blockTurnstile(other);
  await newCustomer(other, "omar.other@mcp.example", "Omar Other", "MCP Other Co");
  const grant = async (ws: string, credits: string) => {
    await admin.goto(`/admin/credits?q=${encodeURIComponent(ws)}`);
    await admin.getByRole("link", { name: ws, exact: true }).click();
    await admin.getByLabel("Credits", { exact: true }).fill(credits);
    await admin.getByRole("button", { name: "Grant credits" }).click();
    const d = admin.getByRole("dialog");
    await d.getByLabel("Reason").fill("E2E MCP credits (test)");
    await d.getByRole("button", { name: "Grant credits" }).click();
    await expect(d).toHaveCount(0);
  };
  await grant("MCP Test Co", "20");
  // Synthetic people have work emails (no direct phones): use a test email price, put back at the end.
  const setEmailPrice = async (enabled: boolean) => {
    await admin.goto("/admin/credits/pricing");
    const row = admin.getByRole("row", { name: /Business email reveal/ });
    await row.getByRole("button", { name: "Change" }).click();
    const d = admin.getByRole("dialog");
    await d.getByLabel(/Credits per field/).fill("1");
    const on = d.getByLabel(/Enabled|Price is on/);
    if ((await on.count()) && (await on.isChecked()) !== enabled) await on.click();
    await d.getByLabel("Reason").fill(`E2E MCP email price ${enabled ? "on" : "off"} (test value)`);
    await d.getByRole("button", { name: "Save new version" }).click();
    await expect(d).toHaveCount(0);
  };
  await setEmailPrice(true);
  await admin.goto("/admin/data-access");
  // Remember the switches so the end of the test puts them back exactly (other specs rely on them).
  const before = { reveals: await admin.getByLabel("Reveals on").isChecked(), exports: await admin.getByLabel("Exports on").isChecked() };
  await admin.getByLabel("Reveals on").check();
  await admin.getByLabel("Exports on").check();
  await admin.getByRole("button", { name: "Save settings" }).click();
  await expect(admin.getByText("Saved. Changes apply to the next request.")).toBeVisible();

  // ---------- registration (DCR) with validation and abuse limits ----------
  const bad = await admin.request.post("/oauth/register", { data: { client_name: "x".repeat(200), redirect_uris: [REDIRECT] }, headers: { "cf-connecting-ip": "203.0.113.8" } });
  expect(bad.status()).toBe(400);
  const badUri = await admin.request.post("/oauth/register", { data: { client_name: "Bad URI", redirect_uris: ["javascript:alert(1)"] }, headers: { "cf-connecting-ip": "203.0.113.8" } });
  expect(badUri.status()).toBe(400);
  const reg = await register(admin.request, "E2E Assistant");
  expect(reg.status()).toBe(201);
  const clientId = ((await reg.json()) as { client_id: string }).client_id;

  // Settings → Integrations before connecting: instructions and the real URL, no connections.
  await owner.goto("/app/settings/integrations");
  await expect(owner.getByText(RESOURCE)).toBeVisible();
  await expect(owner.getByText("No assistants connected.")).toBeVisible();
  await axeClean(owner);

  // ---------- consent page ----------
  // Not signed in: sent to sign-in (the resume path is the only place it returns to).
  const stranger = await (await browser.newContext()).newPage();
  const verifier0 = b64url(randomBytes(32));
  await stranger.goto(`/oauth/authorize?${new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: REDIRECT, code_challenge: b64url(createHash("sha256").update(verifier0).digest()), code_challenge_method: "S256", state: "s", scope: "uaegtm.read", resource: RESOURCE })}`);
  await expect(stranger).toHaveURL(/\/sign-in\?next=%2Foauth%2Fcontinue%2F[a-f0-9]{32}$/);
  // A redirect URI that wasn't registered is refused on our page (never redirected to).
  await owner.goto(`/oauth/authorize?${new URLSearchParams({ response_type: "code", client_id: clientId, redirect_uri: "https://evil.example/cb", code_challenge: b64url(createHash("sha256").update(verifier0).digest()), code_challenge_method: "S256", state: "s" })}`);
  await expect(owner.getByRole("heading", { level: 1, name: "Can't connect" })).toBeVisible();
  // Cross-site POST to the consent page is refused.
  expect((await owner.request.post("/oauth/authorize", { form: { decision: "approve" }, headers: { origin: "https://evil.example" } })).status()).toBe(403);

  // The real consent: the page names the app as unverified and asks for one workspace.
  const tokens = await authorize(owner, clientId, {
    check: ["Reveal emails and phone numbers for credits, only after you confirm the cost of each one", "Prepare exports (charged only after you confirm; you download them in UAEGTM)"],
    onConsent: async () => {
      await expect(owner.getByText("This app registered itself, so its name isn't verified.")).toBeVisible();
      await expect(owner.getByText("assistant.example", { exact: true })).toBeVisible();
      await expect(owner.getByRole("combobox", { name: "Workspace" })).toContainText("MCP Test Co");
      await expect(owner.getByRole("combobox", { name: "Workspace" })).not.toContainText("MCP Other Co");
      await axeClean(owner);
      await shot(owner, "mcp-consent");
    },
  });
  expect(tokens.scope.split(" ").sort()).toEqual(["uaegtm.export", "uaegtm.lists", "uaegtm.read", "uaegtm.reveal"]);
  expect(tokens.expires_in).toBe(3600);

  // ---------- tools ----------
  const mcp = await connect(tokens.access_token);
  const tools = (await mcp.listTools()).tools.map((t) => t.name).sort();
  expect(tools).toHaveLength(16);
  expect(tools).toContain("reveal_person_phone");

  const people = await call(mcp, "search_people", { has: ["email"], limit: 5, include_filter_values: true });
  expect(people.error).toBeNull();
  const items = people.data.items as { person_id: string; contact_on_file: Json; paid_reveal_available: string[] }[];
  expect(items.length).toBeGreaterThan(0);
  expect(JSON.stringify(people.data.items)).not.toMatch(/@|\+971/); // no contact values in search results
  const person = items[0];
  expect(person.paid_reveal_available).toContain("email");
  // Paging: the cursor gives the next page.
  if (people.data.next_cursor) expect((await call(mcp, "search_people", { has: ["email"], limit: 5, cursor: people.data.next_cursor as string })).error).toBeNull();
  // Unknown filter values and malformed arguments are clear errors, never guesses.
  expect((await call(mcp, "search_people", { emirates: ["Atlantis"] })).error?.code).toBe("unknown_filter_value");
  expect((await call(mcp, "get_person_profile", { person_id: "not-an-id" })).error?.code).toBe("invalid_arguments");
  expect((await call(mcp, "search_companies", { limit: 3 })).error).toBeNull();
  expect((await call(mcp, "search_local_businesses", { limit: 3 })).error).toBeNull();

  const profile = await call(mcp, "get_person_profile", { person_id: person.person_id });
  expect(profile.error).toBeNull();
  expect(JSON.stringify(profile.data.contact)).not.toMatch(/\+971|@/); // locked: no values
  expect((profile.data.contact as Record<string, { status: string }>).email.status).toBe("locked");

  // Lists, in this workspace only.
  const list = await call(mcp, "create_list", { name: "MCP shortlist", kind: "people" });
  const listId = list.data.list_id as string;
  expect(listId).toBeTruthy();
  expect((await call(mcp, "add_records_to_list", { list_id: listId, record_ids: items.map((i) => i.person_id) })).data.added).toBe(items.length);
  const recs = await call(mcp, "get_list_records", { list_id: listId });
  expect((recs.data.records as unknown[]).length).toBe(items.length);
  const stats = await call(mcp, "analyze_list", { list_id: listId });
  expect(stats.data.with_email_on_file).toBe(items.length);
  expect(((await call(mcp, "list_saved_lists", {})).data.lists as { name: string }[]).map((l) => l.name)).toContain("MCP shortlist");
  // Another workspace's list is not found (isolation).
  const otherWs = await wsId(admin, "MCP Other Co");
  const otherList = await other.request.post("/api/app/actions", { headers: { origin: ORIGIN, "content-type": "application/json" }, data: { workspaceId: otherWs, action: "list.create", name: "Other private list", kind: "people", visibility: "workspace" } });
  const otherListId = ((await otherList.json()) as { list: { id: string } }).list.id;
  expect((await call(mcp, "get_list_records", { list_id: otherListId })).error?.code).toBe("not_found");
  expect((await call(mcp, "add_records_to_list", { list_id: otherListId, record_ids: [person.person_id] })).error).not.toBeNull();

  // Credits.
  const bal = await call(mcp, "get_credit_balance");
  expect(bal.error).toBeNull();
  expect(JSON.stringify(bal.data)).toContain("20");

  // ---------- paid reveal: preview charges nothing; confirm charges once ----------
  const q = await call(mcp, "reveal_person_email", { person_id: person.person_id });
  expect(q.data.status).toBe("confirmation_required");
  const cost = q.data.cost_credits as number;
  expect(cost).toBe(1);
  expect(q.data).toMatchObject({ balance: 20, balance_after: 19, enough_credits: true });
  expect((await call(mcp, "get_credit_balance")).data.reveal_prices).toMatchObject({ email: { credits_per_field: 1, available: true } });
  expect((await call(mcp, "reveal_person_email", { person_id: person.person_id, confirm: true })).error?.code).toBe("confirmation_token_required");
  expect((await call(mcp, "reveal_person_email", { person_id: person.person_id, confirm: true, confirmation_token: "forged-token-value" })).error).not.toBeNull();
  const done = await call(mcp, "reveal_person_email", { person_id: person.person_id, confirm: true, confirmation_token: q.data.confirmation_token as string });
  expect(done.error).toBeNull();
  expect(done.data).toMatchObject({ status: "revealed", charged_credits: 1, duplicate_request: false });
  expect(done.data.value).toBeUndefined(); // returning values is off (L3): the value never leaves UAEGTM
  expect(JSON.stringify(done.data)).not.toContain("@");
  // The same confirmation again (a retry): no second charge.
  const again = await call(mcp, "reveal_person_email", { person_id: person.person_id, confirm: true, confirmation_token: q.data.confirmation_token as string });
  expect(again.data.duplicate_request).toBe(true);
  // Now already unlocked: free, no new quote; the profile says unlocked without the value.
  expect((await call(mcp, "reveal_person_email", { person_id: person.person_id })).data.status).toBe("already_unlocked");
  const unlocked = await call(mcp, "get_person_profile", { person_id: person.person_id });
  expect((unlocked.data.contact as Record<string, { status: string; value?: string }>).email).toMatchObject({ status: "unlocked" });
  expect(JSON.stringify(unlocked.data.contact)).not.toContain("@");
  // Charged exactly once, as the customer sees it in UAEGTM.
  await owner.goto("/app");
  await expect(owner.getByRole("link", { name: /^19 credits? available/ })).toBeVisible();

  // ---------- export by reference ----------
  const eq = await call(mcp, "prepare_export", { list_id: listId, kind: "people", fields: ["email"] });
  expect(eq.data.status).toBe("confirmation_required");
  expect(eq.data.cost_credits).toBe(items.length - 1); // the already unlocked email is free
  const ed = await call(mcp, "prepare_export", { list_id: listId, kind: "people", fields: ["email"], confirm: true, confirmation_token: eq.data.confirmation_token as string });
  expect(ed.error).toBeNull();
  expect(ed.data.status).toBe("export_ready");
  expect(ed.data.download_in_uaegtm).toBe(`${ORIGIN}/app/exports`);
  expect(JSON.stringify(ed.data)).not.toContain("@"); // no CSV content through MCP
  await owner.goto("/app/exports");
  await expect(owner.locator("tbody tr").first()).toContainText(`${items.length} ${items.length === 1 ? "person" : "people"}`);

  // ---------- limits and switches (server-side) ----------
  await adminSettings(admin, (p) => p.getByLabel("Search local businesses").uncheck(), "E2E: tool switch check");
  expect((await call(mcp, "search_local_businesses", { limit: 1 })).error?.code).toBe("tool_disabled");
  await adminSettings(admin, async (p) => {
    await p.getByLabel("Search local businesses").check();
    await p.getByLabel("Tool calls per connection per minute").fill("2");
  }, "E2E: rate limit check");
  const burst = [];
  for (let i = 0; i < 4; i++) burst.push((await call(mcp, "get_credit_balance")).error?.code ?? "ok");
  expect(burst).toContain("rate_limited");
  await adminSettings(admin, (p) => p.getByLabel("Tool calls per connection per minute").fill("60"), "E2E: rate limit back to normal");

  // A second app with narrower access: without the reveal or export scope those tools are refused.
  const reg2 = await register(admin.request, "E2E Assistant Two");
  expect(reg2.status()).toBe(201);
  const clientId2 = ((await reg2.json()) as { client_id: string }).client_id;
  const readOnly = await authorize(owner, clientId2, { scopes: ["uaegtm.read"] });
  // The customer decides on the page; reveals and exports stay off unless ticked.
  expect(readOnly.scope.split(" ")).not.toContain("uaegtm.reveal");
  expect(readOnly.scope.split(" ")).not.toContain("uaegtm.export");
  const ro = await connect(readOnly.access_token);
  expect((await call(ro, "reveal_person_email", { person_id: person.person_id })).error?.code).toBe("insufficient_scope");
  expect((await call(ro, "prepare_export", { list_id: listId, kind: "people", fields: ["email"] })).error?.code).toBe("insufficient_scope");

  // Restricted workspace: reveals and exports refused; reading still works.
  await admin.goto("/admin/workspaces?q=MCP%20Test%20Co");
  await admin.getByRole("table", { name: "Customer workspaces" }).getByRole("link", { name: "MCP Test Co" }).click();
  const restrict = async (open: string) => {
    await admin.getByRole("button", { name: open, exact: true }).click();
    const d = admin.getByRole("dialog");
    await d.getByLabel("Reason (internal)").fill("E2E MCP restriction check");
    await d.getByRole("button", { name: open }).click();
    await expect(d).toHaveCount(0);
  };
  await restrict("Restrict workspace");
  const rq = await call(mcp, "reveal_person_email", { person_id: items[1].person_id });
  expect(rq.error?.message ?? "").toMatch(/restricted/);
  expect((await call(mcp, "prepare_export", { list_id: listId, kind: "people", fields: ["email"] })).error?.message).toMatch(/restricted/);
  expect((await call(mcp, "get_credit_balance")).data.workspace_restricted).toBe(true);
  await restrict("Lift restriction");

  // ---------- admin views ----------
  await admin.goto("/admin/mcp");
  await admin.getByRole("tab", { name: "Connections" }).click();
  const connRows = admin.getByRole("table", { name: "MCP connections" }).getByRole("row", { name: /E2E Assistant/ });
  await expect(connRows.first()).toContainText("ava.mcp@mcp.example");
  await expect(connRows.first()).toContainText("MCP Test Co");
  await axeClean(admin);
  await admin.getByRole("tab", { name: "Usage" }).click();
  await expect(admin.getByRole("table", { name: "MCP usage by tool" })).toContainText("reveal_person_email");
  await axeClean(admin);
  await shot(admin, "admin-mcp-usage");
  const page = await admin.content();
  expect(page).not.toContain(tokens.access_token);
  expect(page).not.toMatch(/person\d+@example\.com/);

  // ---------- revocation ----------
  // The customer disconnects the read-only connection in Settings → Integrations: refused at once.
  await owner.goto("/app/settings/integrations");
  await expect(owner.getByText("2 connected")).toBeVisible();
  await shot(owner, "settings-integrations-mcp");
  await owner.getByRole("listitem").filter({ hasText: "E2E Assistant Two" }).getByRole("button", { name: "Disconnect" }).click();
  await owner.getByRole("dialog").getByRole("button", { name: "Disconnect" }).click();
  await expect(owner.getByText("1 connected")).toBeVisible();
  const afterRevoke = await call(ro, "get_credit_balance").catch((e: Error) => ({ error: { code: String(e.message) }, data: {} }));
  expect(afterRevoke.error?.code ?? "").toMatch(/connection_revoked|401|nauthorized|invalid_token/);
  // Someone in another workspace can't disconnect it (not found for them).
  const foreign = await other.request.post("/api/app/mcp-connections", { headers: { origin: ORIGIN, "content-type": "application/json" }, data: { workspaceId: otherWs, connectionId: "mcpc_00000000-0000-4000-8000-000000000000" } });
  expect(foreign.status()).toBe(404);
  // Refresh tokens of a revoked connection don't work.
  const refreshed = await owner.request.post("/oauth/token", { form: { grant_type: "refresh_token", refresh_token: readOnly.refresh_token, client_id: clientId2 } });
  expect(refreshed.status()).toBe(400);
  // A live refresh token works and rotates.
  const rotated = await owner.request.post("/oauth/token", { form: { grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: clientId } });
  expect(rotated.status()).toBe(200);

  // An admin revokes the main connection (reason required).
  await admin.goto("/admin/mcp");
  await admin.getByRole("tab", { name: "Connections" }).click();
  await admin.getByRole("table", { name: "MCP connections" }).getByRole("button", { name: "Revoke" }).first().click();
  const rd = admin.getByRole("dialog");
  await expect(rd.getByRole("button", { name: "Revoke connection" })).toBeDisabled();
  await rd.getByLabel("Reason").fill("E2E: admin revocation check");
  await rd.getByRole("button", { name: "Revoke connection" }).click();
  await expect(admin.getByText("Connection revoked.")).toBeVisible();
  const dead = await call(mcp, "get_credit_balance").catch((e: Error) => ({ error: { code: String(e.message) }, data: {} }));
  expect(dead.error?.code ?? "").toMatch(/connection_revoked|401|nauthorized|invalid_token/);
  await admin.goto("/admin/audit-logs");
  await expect(admin.getByText("E2E: admin revocation check").first()).toBeVisible();

  // ---------- switched off: every call refused and no new consent ----------
  await adminSettings(admin, (p) => p.getByLabel("MCP on").uncheck(), "E2E: MCP back off after the protocol test");
  const late = await authorize(owner, clientId).catch(() => null);
  expect(late).toBeNull();
  await expect(owner.getByText("UAEGTM's MCP access is switched off right now.")).toBeVisible();

  // Back to the state the other tests expect.
  await setEmailPrice(false);
  await admin.goto("/admin/data-access");
  await admin.getByLabel("Reveals on").setChecked(before.reveals);
  await admin.getByLabel("Exports on").setChecked(before.exports);
  if (!(before.reveals && before.exports)) {
    await admin.getByRole("button", { name: "Save settings" }).click();
    await expect(admin.getByText("Saved. Changes apply to the next request.")).toBeVisible();
  }
});

/** A workspace's id, from the admin directory link. */
async function wsId(admin: Page, name: string): Promise<string> {
  await admin.goto(`/admin/workspaces?q=${encodeURIComponent(name)}`);
  const href = await admin.getByRole("table", { name: "Customer workspaces" }).getByRole("link", { name, exact: true }).getAttribute("href");
  return href!.split("/").pop()!.split("?")[0];
}
