// Phase 4.1a on a local copy of the production Worker config (no billing secrets). The e2e server
// runs it with APP_ENV=development (e2e/serve.mjs), so the production lock itself is covered by unit
// tests (billingGate, startCheckout). Here: the webhook route rejects what it must, the admin billing
// API refuses anyone without an admin session or from another origin, and admin test purchases are
// refused outside staging.
import { expect, test } from "@playwright/test";
import { adminSignIn, ORIGIN } from "./helpers";

test("webhook route: wrong method 405, unsigned or unconfigured requests refused, nothing stored", async ({ request }) => {
  const url = "/api/billing/webhooks/stripe";
  expect((await request.get(url)).status()).toBe(405);
  expect((await request.put(url, { data: {} })).status()).toBe(405);
  // No test key in this (production) config: the provider is unavailable, so nothing is accepted.
  const unsigned = await request.post(url, { headers: { "content-type": "application/json" }, data: { id: "evt_x", type: "checkout.session.completed", livemode: false } });
  expect(unsigned.status()).toBe(503);
  const forged = await request.post(url, { headers: { "content-type": "application/json", "stripe-signature": "t=1,v1=00" }, data: { id: "evt_y" } });
  expect(forged.status()).toBe(503);
  // Only the two provider routes exist under the webhook path.
  expect((await request.post("/api/billing/webhooks/other", { headers: { "content-type": "application/json" }, data: {} })).status()).toBe(404);
});

test("admin billing API: no session or another origin is refused", async ({ request, page }) => {
  expect((await request.get("/api/admin/billing")).status()).toBe(403);
  expect((await request.put("/api/admin/billing", { headers: { origin: ORIGIN }, data: { enabled: true } })).status()).toBe(403);
  for (const action of ["test_purchase", "refund", "decide", "retry_event"])
    expect((await request.post("/api/admin/billing", { headers: { origin: ORIGIN }, data: { action } })).status()).toBe(403);
  // Signed in, but the request comes from another site.
  await adminSignIn(page);
  expect((await page.request.post("/api/admin/billing", { headers: { origin: "https://evil.example" }, data: { action: "test_purchase" } })).status()).toBe(403);
});

test("admin billing API: test purchases are refused outside staging, secrets never shown", async ({ page }) => {
  await adminSignIn(page);
  const get = await page.request.get("/api/admin/billing");
  expect(get.status()).toBe(200);
  const state = await get.json();
  expect(state).toMatchObject({ settings: { enabled: false }, environment: "development", secrets: { stripe: { apiKey: "not_set", webhookSecret: "not_set" } } });
  expect(state.secrets.dodo).toMatchObject({ connected: false, status: "not_connected" });
  expect(state.reviews).toEqual([]); // open reviews list: ids and amounts only
  expect(JSON.stringify(state)).not.toMatch(/sk_|whsec_/); // only whether secrets are set, never values
  // Even switched on, admin test purchases run on staging only.
  const put = await page.request.put("/api/admin/billing", { headers: { origin: ORIGIN }, data: { enabled: true, providers: { stripe: { enabled: true }, dodo: { enabled: false } }, defaultProvider: "stripe" } });
  expect(put.status()).toBe(200);
  const buy = await page.request.post("/api/admin/billing", { headers: { origin: ORIGIN }, data: { action: "test_purchase", workspaceId: "ws_any", packId: "pack_100", idempotencyKey: "e2e-test-purchase-0001" } });
  expect(buy.status()).toBe(403);
  expect(await buy.json()).toMatchObject({ code: "staging_only" });
  const decide = await page.request.post("/api/admin/billing", { headers: { origin: ORIGIN }, data: { action: "decide", reviewId: "rev_missing", decision: "approve", reason: "Nothing to decide" } });
  expect(decide.status()).toBe(404);
  // Switch it back off.
  expect((await page.request.put("/api/admin/billing", { headers: { origin: ORIGIN }, data: { enabled: false, providers: { stripe: { enabled: false }, dodo: { enabled: false } }, defaultProvider: "stripe" } })).status()).toBe(200);
});
