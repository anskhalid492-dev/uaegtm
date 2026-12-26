// Stripe keys entered in Admin → Billing (C-147, founder 2026-12-26: "add Stripe integration in admin, I will
// add the API myself later"). The secret key and webhook signing secret are encrypted on the server with
// AES-256-GCM using the Worker secret family AI_CONFIG_KEY_n (the same family as the AI keys, with its own
// associated data so a key stored for one use can't be decrypted as another), kept only as ciphertext in
// `app_settings`, decrypted only to call Stripe, and never returned, shown or logged. A key entered here
// wins over the Worker secret of the same name; clearing it falls back to the Worker secret.
// The test-mode rule is unchanged: live keys are refused until BILLING_LIVE_APPROVED (assertTestKey).
import { auditStatement } from "@/lib/audit/log";
import { masterKeys } from "@/lib/ai/settings";
import { nowIso, type Db } from "@/lib/db/types";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import type { BillingEnv } from "./env";
import { assertTestKey } from "./settings";

const KEY = "stripe_credentials";
export type StripeField = "secret" | "webhook";
type Stored = { enc: string; version: number; setAt: string; setBy: string };
export type StripeCheck = { at: string; ok: boolean; message: string };
export type StripeCredentials = { secret: Stored | null; webhook: Stored | null; lastCheck: StripeCheck | null };
const EMPTY: StripeCredentials = { secret: null, webhook: null, lastCheck: null };

const enc = new TextEncoder();
const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const aad = (f: StripeField) => enc.encode(`billing:stripe:${f}`);

const storedOf = (x: unknown): Stored | null => {
  const o = x as Partial<Stored> | null;
  return o && typeof o.enc === "string" && Number.isInteger(o.version) && typeof o.setAt === "string" && typeof o.setBy === "string" ? (o as Stored) : null;
};

/** Never throws: unreadable settings mean nothing is stored (the Worker secrets, if any, apply). */
export async function getStripeCredentials(core: Db): Promise<StripeCredentials> {
  try {
    const row = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
    if (!row) return EMPTY;
    const v = JSON.parse(row.value) as Record<string, unknown>;
    const c = v.lastCheck as StripeCheck | undefined;
    return { secret: storedOf(v.secret), webhook: storedOf(v.webhook), lastCheck: c && typeof c.at === "string" ? { at: c.at, ok: c.ok === true, message: String(c.message ?? "").slice(0, 200) } : null };
  } catch {
    return EMPTY;
  }
}

async function encrypt(env: PrivacyKeyEnv, field: StripeField, value: string): Promise<{ enc: string; version: number } | { error: string }> {
  const k = await masterKeys(env);
  if (!k.ok) return { error: "Set the Worker secret AI_CONFIG_KEY_1 first. It encrypts keys entered in the admin (Admin → System health can generate one)." };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad(field) }, k.keys.keys.get(k.keys.current)!, enc.encode(value)));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return { enc: toB64(out), version: k.keys.current };
}

async function decrypt(env: PrivacyKeyEnv, field: StripeField, s: Stored | null): Promise<string | null> {
  if (!s) return null;
  const k = await masterKeys(env);
  if (!k.ok) return null;
  const key = k.keys.keys.get(s.version);
  if (!key) return null;
  try {
    const raw = fromB64(s.enc);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12), additionalData: aad(field) }, key, raw.slice(12)));
  } catch {
    return null;
  }
}

/** The billing environment with admin-entered Stripe keys in place of the Worker secrets, where set. */
export async function withStoredStripe<E extends BillingEnv>(env: E, core: Db = env.DB): Promise<E & { STRIPE_KEY_SOURCE?: "admin" | "worker" }> {
  const c = await getStripeCredentials(core);
  const [secret, webhook] = await Promise.all([decrypt(env as unknown as PrivacyKeyEnv, "secret", c.secret), decrypt(env as unknown as PrivacyKeyEnv, "webhook", c.webhook)]);
  return {
    ...env,
    ...(secret ? { STRIPE_SECRET_KEY: secret } : {}),
    // The Worker's current webhook secret stays accepted as the "previous" one while switching over.
    ...(webhook ? { STRIPE_WEBHOOK_SECRET: webhook, STRIPE_WEBHOOK_SECRET_PREVIOUS: env.STRIPE_WEBHOOK_SECRET ?? env.STRIPE_WEBHOOK_SECRET_PREVIOUS } : {}),
    STRIPE_KEY_SOURCE: secret ? "admin" : env.STRIPE_SECRET_KEY ? "worker" : undefined,
  };
}

/** Shape checks before anything is stored. Live keys are refused by the same rule checkout uses. */
export function credentialProblem(field: StripeField, value: string, appEnv: string | undefined): string | null {
  const v = value.trim();
  if (!v || /\s/.test(v) || v.length > 300) return "Paste the whole key, without spaces.";
  if (field === "webhook") return /^whsec_[A-Za-z0-9]+$/.test(v) ? null : "Webhook signing secrets start with whsec_. Copy it from the webhook endpoint in Stripe.";
  const t = assertTestKey(v, appEnv);
  if (t.ok) return null;
  if (t.code === "live_key_refused") return "Live keys aren't accepted yet: payments stay in test mode until live billing is approved. Use a test key (sk_test_ or rk_test_).";
  return "That isn't a Stripe secret or restricted test key. It should start with sk_test_ or rk_test_ (not pk_, the publishable key).";
}

type Admin = { email: string; ip?: string | null };

async function write(core: Db, admin: Admin, next: StripeCredentials, action: "billing.stripe_key_set" | "billing.stripe_key_cleared" | "billing.stripe_key_checked", detail: Record<string, unknown>) {
  const at = nowIso();
  await core.batch([
    core
      .prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
      .bind(KEY, JSON.stringify(next), at, admin.email),
    // Never the key: only which field changed.
    auditStatement(core, { actor: admin.email, action, targetType: "billing_provider", targetId: "stripe", detail, ip: admin.ip ?? null }, at),
  ]);
}

export async function setStripeCredential(core: Db, env: PrivacyKeyEnv & { APP_ENV?: string }, admin: Admin, field: StripeField, value: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (field !== "secret" && field !== "webhook") return { ok: false, error: "Unknown key." };
  const problem = credentialProblem(field, value, env.APP_ENV);
  if (problem) return { ok: false, error: problem };
  const e = await encrypt(env, field, value.trim());
  if ("error" in e) return { ok: false, error: e.error };
  const cur = await getStripeCredentials(core);
  const next: StripeCredentials = { ...cur, [field]: { ...e, setAt: nowIso(), setBy: admin.email }, ...(field === "secret" ? { lastCheck: null } : {}) };
  await write(core, admin, next, "billing.stripe_key_set", { field });
  return { ok: true };
}

export async function clearStripeCredential(core: Db, admin: Admin, field: StripeField): Promise<{ ok: true } | { ok: false; error: string }> {
  if (field !== "secret" && field !== "webhook") return { ok: false, error: "Unknown key." };
  const cur = await getStripeCredentials(core);
  if (!cur[field]) return { ok: true };
  await write(core, admin, { ...cur, [field]: null, ...(field === "secret" ? { lastCheck: null } : {}) }, "billing.stripe_key_cleared", { field });
  return { ok: true };
}

/** Asks Stripe whether the current secret key works (GET /v1/account). Records only ok/failed and a short reason. */
export async function checkStripeKey(core: Db, env: BillingEnv & PrivacyKeyEnv, admin: Admin, fetcher: typeof fetch = fetch): Promise<StripeCheck> {
  const e = await withStoredStripe(env, core);
  const key = assertTestKey(e.STRIPE_SECRET_KEY, e.APP_ENV);
  let result: StripeCheck;
  if (!key.ok) result = { at: nowIso(), ok: false, message: key.code === "missing_key" ? "No secret key is set." : "The secret key isn't a usable test key." };
  else {
    try {
      const r = await fetcher("https://api.stripe.com/v1/account", { headers: { Authorization: `Bearer ${key.key}` }, signal: AbortSignal.timeout(10_000) });
      result = r.ok ? { at: nowIso(), ok: true, message: "Stripe accepted the key (test mode)." } : { at: nowIso(), ok: false, message: r.status === 401 ? "Stripe rejected the key. Check you copied the whole secret key." : r.status === 403 ? "The key works but can't read the account. A restricted key needs read access to Account." : `Stripe answered ${r.status}.` };
    } catch {
      result = { at: nowIso(), ok: false, message: "Couldn't reach Stripe. Try again in a minute." };
    }
  }
  const cur = await getStripeCredentials(core);
  await write(core, admin, { ...cur, lastCheck: result }, "billing.stripe_key_checked", { ok: result.ok });
  return result;
}

/** What the admin may see: where each key comes from and when it was set, never any part of it. */
export async function stripeCredentialView(core: Db, env: BillingEnv & PrivacyKeyEnv) {
  const [c, k] = await Promise.all([getStripeCredentials(core), masterKeys(env)]);
  const source = (f: StripeField, worker: string | undefined): "admin" | "worker" | "none" => (c[f] ? "admin" : worker ? "worker" : "none");
  return {
    encryptionReady: k.ok,
    secret: { source: source("secret", env.STRIPE_SECRET_KEY), setAt: c.secret?.setAt ?? null, setBy: c.secret?.setBy ?? null },
    webhook: { source: source("webhook", env.STRIPE_WEBHOOK_SECRET), setAt: c.webhook?.setAt ?? null, setBy: c.webhook?.setBy ?? null },
    lastCheck: c.lastCheck,
  };
}
