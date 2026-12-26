import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { checkStripeKey, clearStripeCredential, credentialProblem, getStripeCredentials, setStripeCredential, stripeCredentialView, withStoredStripe } from "./credentials";
import { billingSecretStatus, type BillingEnv } from "./env";

const b64 = (n: number) => btoa(String.fromCharCode(...new Uint8Array(32).fill(n)));
const admin = { email: "admin@example.com", ip: "203.0.113.1" };
const SK = "sk_test_51Abcdefghijklmnopqrstuvwxyz0123456789";
const WH = "whsec_abcdefghijklmnopqrstuvwxyz012345";

describe("Stripe keys entered in the admin (C-147)", () => {
  it("refuses live, publishable and malformed keys, and needs the encryption secret", async () => {
    expect(credentialProblem("secret", "sk_live_123abc", "staging")).toMatch(/Live keys aren't accepted/);
    expect(credentialProblem("secret", "sk_live_123abc", "production")).toMatch(/Live keys aren't accepted/);
    expect(credentialProblem("secret", "pk_test_123abc", "staging")).toMatch(/sk_test_/);
    expect(credentialProblem("webhook", "sk_test_123", "staging")).toMatch(/whsec_/);
    expect(credentialProblem("secret", SK, "staging")).toBeNull();
    const db = createTestDb();
    expect(await setStripeCredential(db, { APP_ENV: "staging" }, admin, "secret", SK)).toMatchObject({ ok: false, error: expect.stringContaining("AI_CONFIG_KEY_1") });
  });

  it("stores keys only encrypted, never in the view or the audit log, and they replace the Worker secrets", async () => {
    const db = createTestDb();
    const env = { DB: db, APP_ENV: "staging", AI_CONFIG_KEY_1: b64(3), STRIPE_SECRET_KEY: "sk_test_workerkey123", STRIPE_WEBHOOK_SECRET: "whsec_worker123" };
    expect(await setStripeCredential(db, env, admin, "secret", SK)).toEqual({ ok: true });
    expect(await setStripeCredential(db, env, admin, "webhook", WH)).toEqual({ ok: true });
    const raw = JSON.stringify(db.raw.prepare("SELECT value FROM app_settings WHERE key = 'stripe_credentials'").get());
    expect(raw).not.toContain(SK.slice(8));
    expect(raw).not.toContain(WH.slice(6));
    const audit = JSON.stringify(db.raw.prepare("SELECT detail FROM admin_audit_log WHERE action LIKE 'billing.stripe_key%'").all());
    expect(audit).not.toContain("sk_test");
    expect(audit).toContain('field');
    const view = await stripeCredentialView(db, env);
    expect(JSON.stringify(view)).not.toContain("sk_test");
    expect(view).toMatchObject({ encryptionReady: true, secret: { source: "admin", setBy: admin.email }, webhook: { source: "admin" } });
    const e: BillingEnv = await withStoredStripe(env as BillingEnv & typeof env, db);
    expect(e.STRIPE_SECRET_KEY).toBe(SK);
    expect(e.STRIPE_WEBHOOK_SECRET).toBe(WH);
    expect(e.STRIPE_WEBHOOK_SECRET_PREVIOUS).toBe("whsec_worker123"); // still accepted while switching over
    expect(billingSecretStatus(e).stripe.apiKey).toBe("set");
    // A different encryption secret can't read them: billing falls back to the Worker secret (fail closed).
    expect((await withStoredStripe({ ...env, AI_CONFIG_KEY_1: b64(4) }, db)).STRIPE_SECRET_KEY).toBe("sk_test_workerkey123");
    // Removing the admin key falls back to the Worker secret.
    await clearStripeCredential(db, admin, "secret");
    expect((await withStoredStripe(env, db)).STRIPE_SECRET_KEY).toBe("sk_test_workerkey123");
    expect((await getStripeCredentials(db)).secret).toBeNull();
  });

  it("checks the key with Stripe and records only the outcome", async () => {
    const db = createTestDb();
    const env = { DB: db, APP_ENV: "staging", AI_CONFIG_KEY_1: b64(3) };
    await setStripeCredential(db, env, admin, "secret", SK);
    const calls: string[] = [];
    const ok = await checkStripeKey(db, env, admin, (async (url: string, init: RequestInit) => {
      calls.push(`${url} ${(init.headers as Record<string, string>).Authorization === `Bearer ${SK}`}`);
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch);
    expect(ok.ok).toBe(true);
    expect(calls).toEqual(["https://api.stripe.com/v1/account true"]);
    const bad = await checkStripeKey(db, env, admin, (async () => new Response("{}", { status: 401 })) as unknown as typeof fetch);
    expect(bad).toMatchObject({ ok: false, message: expect.stringContaining("rejected") });
    expect((await getStripeCredentials(db)).lastCheck?.ok).toBe(false);
  });
});
