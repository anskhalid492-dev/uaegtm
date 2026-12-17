// Billing switches (Phase 4.1, C-59–C-61). Admin-editable in app_settings, validated on read and
// write, audit-logged, enforced on the server by every billing path.
//
// Hard rules no setting can override:
// - Production billing is not approved (C-61): refused while BILLING_LIVE_APPROVED is false.
// - Test mode only: live provider keys are refused (assertTestKey), orders are mode 'test' (DB CHECK),
//   and every price is a test price (DB CHECK).

import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";

/** Founder approval for live payments. Changing it needs a decision-register entry (C-61 §5). */
export const BILLING_LIVE_APPROVED = false;

export const PROVIDERS = ["stripe", "dodo"] as const;
export type Provider = (typeof PROVIDERS)[number];
export const PROVIDER_NAMES: Record<Provider, string> = { stripe: "Stripe", dodo: "Dodo Payments" };
/**
 * Which providers have a built adapter. Dodo is listed for the provider-independent model but is
 * not integrated (founder, 2026-12-17): it shows as "not connected" and can't be switched on.
 */
export const PROVIDER_CONNECTED: Record<Provider, boolean> = { stripe: true, dodo: false };

export type BillingSettings = {
  /** Master switch for this environment (checkout, processing, reconciliation). */
  enabled: boolean;
  providers: Record<Provider, { enabled: boolean }>;
  /** Provider for NEW purchases (C-12). */
  defaultProvider: Provider;
};

export const DEFAULT_BILLING: BillingSettings = {
  enabled: false,
  providers: { stripe: { enabled: false }, dodo: { enabled: false } },
  defaultProvider: "stripe",
};

const KEY = "billing_settings";

export function validateBilling(v: unknown): BillingSettings | string {
  if (typeof v !== "object" || v === null) return "Invalid settings.";
  const o = v as Record<string, unknown>;
  if (typeof o.enabled !== "boolean") return "Choose whether billing is on.";
  const p = o.providers as Record<string, { enabled?: unknown }> | undefined;
  if (!p || PROVIDERS.some((k) => typeof p[k]?.enabled !== "boolean")) return "Choose which providers are on.";
  if (!PROVIDERS.includes(o.defaultProvider as Provider)) return "Choose a default provider.";
  const providers = Object.fromEntries(PROVIDERS.map((k) => [k, { enabled: p[k].enabled as boolean }])) as BillingSettings["providers"];
  // A provider without an adapter can't be switched on or chosen (Dodo: architecture only, C-64).
  for (const k of PROVIDERS) if (providers[k].enabled && !PROVIDER_CONNECTED[k]) return `${PROVIDER_NAMES[k]} isn't connected yet.`;
  if (!PROVIDER_CONNECTED[o.defaultProvider as Provider]) return `${PROVIDER_NAMES[o.defaultProvider as Provider]} isn't connected yet.`;
  if (o.enabled && !providers[o.defaultProvider as Provider].enabled) return "The default provider must be switched on.";
  return { enabled: o.enabled, providers, defaultProvider: o.defaultProvider as Provider };
}

/** Never throws: an unreadable or invalid stored value means the defaults (billing off). */
export async function getBilling(core: Db): Promise<BillingSettings> {
  try {
    const row = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
    if (!row) return DEFAULT_BILLING;
    const v = validateBilling(JSON.parse(row.value));
    return typeof v === "string" ? DEFAULT_BILLING : v;
  } catch {
    return DEFAULT_BILLING;
  }
}

export async function saveBilling(core: Db, raw: unknown, admin: { email: string; ip?: string | null }): Promise<{ ok: true } | { ok: false; error: string }> {
  const v = validateBilling(raw);
  if (typeof v === "string") return { ok: false, error: v };
  const before = await getBilling(core);
  const at = nowIso();
  await core.batch([
    core
      .prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
      .bind(KEY, JSON.stringify(v), at, admin.email),
    auditStatement(core, { actor: admin.email, action: "billing.settings_changed", targetType: "settings", targetId: KEY, ip: admin.ip, detail: { from: before, to: v } }, at),
  ]);
  return { ok: true };
}

export type BillingGate = { ok: true; environment: "staging" | "development" } | { ok: false; code: "production_locked" | "disabled" | "provider_disabled"; message: string };

/** Whether billing may run here, for this provider. Unknown or missing environments are treated as production. */
/**
 * Environment lock only: billing code runs on staging and development, never production (C-61 §5).
 * Used for money already in motion (incoming events, reconciliation, admin refunds): those must be
 * handled even while new purchases are switched off, so a dispute still blocks spending.
 */
export function environmentGate(appEnv: string | undefined): BillingGate {
  if (appEnv === "staging" || appEnv === "development") return { ok: true, environment: appEnv };
  return { ok: false, code: "production_locked", message: "Billing isn't available here yet." };
}

/** Full gate for NEW purchases: environment lock, the billing switch and the provider switch. */
export function billingGate(s: BillingSettings, appEnv: string | undefined, provider?: Provider): BillingGate {
  const env = environmentGate(appEnv);
  if (!env.ok) return env;
  if (!s.enabled) return { ok: false, code: "disabled", message: "Buying credits is switched off right now." };
  if (provider && !s.providers[provider].enabled) return { ok: false, code: "provider_disabled", message: "This payment provider is switched off." };
  return env;
}

const LIVE_PREFIX = /^(sk_live_|rk_live_|pk_live_|dodo_live_)/;
/** Stripe server keys usable in test mode: secret or restricted test keys. Publishable keys never. */
const STRIPE_TEST_KEY = /^(sk_test_|rk_test_)[A-Za-z0-9]+$/;

/**
 * Refuses live provider credentials (C-61 §5). Even an accidentally pasted live key can't be used:
 * live keys need BILLING_LIVE_APPROVED and production, and production billing isn't approved.
 * For Stripe, anything that isn't a secret or restricted *test* key is refused too (a publishable
 * key, a webhook secret or a typo in the wrong box).
 */
export function assertTestKey(
  secret: string | undefined,
  appEnv: string | undefined,
  provider: Provider = "stripe",
): { ok: true; key: string } | { ok: false; code: "missing_key" | "live_key_refused" | "not_a_test_key" } {
  if (!secret) return { ok: false, code: "missing_key" };
  const key = secret.trim();
  if (LIVE_PREFIX.test(key) && !(BILLING_LIVE_APPROVED && appEnv === "production")) return { ok: false, code: "live_key_refused" };
  if (provider === "stripe" && !STRIPE_TEST_KEY.test(key)) return { ok: false, code: "not_a_test_key" };
  return { ok: true, key };
}
