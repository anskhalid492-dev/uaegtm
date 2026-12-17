// Builds billing dependencies from the Worker environment. Secrets come only from Worker secrets
// (B9); live keys are refused (assertTestKey). A missing secret means that provider is unavailable.
import type { Db } from "@/lib/db/types";
import type { BillingDeps } from "./core";
import type { Limiter } from "./orders";
import type { BillingProvider } from "./provider";
import { assertTestKey, type Provider } from "./settings";
import { stripeProvider } from "./stripe";

export type BillingEnv = {
  DB: Db;
  APP_ENV?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  /** Previous webhook secret, kept during a rotation only. */
  STRIPE_WEBHOOK_SECRET_PREVIOUS?: string;
  BILLING_WEBHOOK_LIMIT?: Limiter;
  BILLING_CHECKOUT_LIMIT?: Limiter;
  JOBS?: { send(m: unknown): Promise<void> };
  /** The app's configured public address; Stripe's return links use it, never a request header. */
  PUBLIC_APP_URL?: string;
};

/** Where Stripe sends the buyer back: the configured app URL, else this request's own origin. */
export function returnOrigin(env: BillingEnv, request: Request): string {
  try {
    if (env.PUBLIC_APP_URL) return new URL(env.PUBLIC_APP_URL).origin;
  } catch {
    // Misconfigured value: fall back to the request's origin (Cloudflare only routes our hostnames).
  }
  return new URL(request.url).origin;
}

export function billingDeps(env: BillingEnv): BillingDeps & { checkoutLimiter?: Limiter } {
  const providers: Partial<Record<Provider, BillingProvider>> = {};
  const stripe = assertTestKey(env.STRIPE_SECRET_KEY, env.APP_ENV);
  if (stripe.ok) providers.stripe = stripeProvider(stripe.key);
  return { core: env.DB, appEnv: env.APP_ENV, providers, checkoutLimiter: env.BILLING_CHECKOUT_LIMIT };
}

/** Webhook signing secrets for a provider: current first, then the previous one during rotation. */
export function webhookSecrets(env: BillingEnv, provider: Provider): string[] {
  if (provider === "stripe") return [env.STRIPE_WEBHOOK_SECRET, env.STRIPE_WEBHOOK_SECRET_PREVIOUS].filter((s): s is string => typeof s === "string" && s.startsWith("whsec_"));
  return [];
}

/** Which secrets are set (never their values), for Admin → System health and the billing admin. */
export function billingSecretStatus(env: BillingEnv) {
  const key = assertTestKey(env.STRIPE_SECRET_KEY, env.APP_ENV);
  return {
    stripe: {
      connected: true,
      apiKey: key.ok ? "set" : key.code === "live_key_refused" ? "refused_live_key" : key.code === "not_a_test_key" ? "not_a_test_key" : "not_set",
      webhookSecret: env.STRIPE_WEBHOOK_SECRET ? "set" : "not_set",
      previousWebhookSecret: env.STRIPE_WEBHOOK_SECRET_PREVIOUS ? "set" : "not_set",
    },
    // Dodo: architecture only (C-64). No adapter, no secrets read, never usable.
    dodo: { connected: false, status: "not_connected", apiKey: "not_set", webhookSecret: "not_set" },
  };
}
