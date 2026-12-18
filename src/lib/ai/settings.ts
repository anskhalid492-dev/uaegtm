// AI integrations for Habibi (C-70): OpenAI and Google Gemini, configured in Admin → AI integrations.
//
// - Settings live in `app_settings` (key "ai_settings"), validated on every read; anything unreadable
//   means "off".
// - API keys are entered by an admin, encrypted on the server with AES-256-GCM using the Worker secret
//   family AI_CONFIG_KEY_n (highest version current, same pattern as the privacy keys), and stored only
//   as ciphertext. They are decrypted only to call the provider and never returned, shown or logged.
//   Without the secret, keys can't be saved and Habibi stays off (fail closed).
// - One active provider at a time; no automatic switching or fallback.
import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";
import { loadKeyFamily, type PrivacyKeyEnv } from "@/lib/privacy/keys";
import { AI_PROVIDERS, AI_PROVIDER_NAMES, type AiProvider, type AiSettingsView, type ProviderView, type TestResult } from "./types";

export { AI_PROVIDERS, AI_PROVIDER_NAMES, type AiProvider, type AiSettingsView, type ProviderView, type TestResult };
export const AI_KEY_PREFIX = "AI_CONFIG_KEY";

type StoredProvider = { enabled: boolean; model: string; key: { enc: string; version: number; setAt: string; setBy: string } | null; lastTest: TestResult | null; lastSuccessAt: string | null };
export type AiSettings = {
  active: AiProvider | null;
  providers: Record<AiProvider, StoredProvider>;
  limits: { perUserPerDay: number; perWorkspacePerDay: number };
};

export const DEFAULT_LIMITS = { perUserPerDay: 50, perWorkspacePerDay: 200 };
const EMPTY: StoredProvider = { enabled: false, model: "", key: null, lastTest: null, lastSuccessAt: null };
export const DEFAULT_AI: AiSettings = { active: null, providers: { openai: { ...EMPTY }, gemini: { ...EMPTY } }, limits: { ...DEFAULT_LIMITS } };
const KEY = "ai_settings";

const MODEL = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;
const isProvider = (v: unknown): v is AiProvider => (AI_PROVIDERS as readonly unknown[]).includes(v);
const intIn = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;

function readStored(o: unknown): AiSettings {
  if (typeof o !== "object" || o === null) return DEFAULT_AI;
  const r = o as Partial<AiSettings>;
  const providers = {} as AiSettings["providers"];
  for (const p of AI_PROVIDERS) {
    const x = (r.providers?.[p] ?? {}) as Partial<StoredProvider>;
    const key = x.key && typeof x.key.enc === "string" && intIn(x.key.version, 1, 9999) ? x.key : null;
    providers[p] = {
      enabled: x.enabled === true,
      model: typeof x.model === "string" && MODEL.test(x.model) ? x.model : "",
      key,
      lastTest: x.lastTest && typeof x.lastTest.at === "string" ? { at: x.lastTest.at, ok: x.lastTest.ok === true, message: String(x.lastTest.message ?? "").slice(0, 300) } : null,
      lastSuccessAt: typeof x.lastSuccessAt === "string" ? x.lastSuccessAt : null,
    };
  }
  const limits = r.limits && intIn(r.limits.perUserPerDay, 0, 10_000) && intIn(r.limits.perWorkspacePerDay, 0, 100_000) ? { perUserPerDay: r.limits.perUserPerDay, perWorkspacePerDay: r.limits.perWorkspacePerDay } : { ...DEFAULT_LIMITS };
  return { active: isProvider(r.active) ? r.active : null, providers, limits };
}

/** Never throws: unreadable settings mean the defaults (everything off). */
export async function getAiSettings(core: Db): Promise<AiSettings> {
  try {
    const row = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
    return row ? readStored(JSON.parse(row.value)) : DEFAULT_AI;
  } catch {
    return DEFAULT_AI;
  }
}

export function viewOf(s: AiSettings, masterKey: { ok: boolean; reason?: string }): AiSettingsView {
  const providers = {} as AiSettingsView["providers"];
  for (const p of AI_PROVIDERS) {
    const { key, ...rest } = s.providers[p];
    providers[p] = { ...rest, keySet: !!key, keySetAt: key?.setAt ?? null, keySetBy: key?.setBy ?? null };
  }
  return { active: s.active, providers, limits: s.limits, masterKey };
}

// ---------- encryption of the API keys ----------

const enc = new TextEncoder();
const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function masterKeys(env: PrivacyKeyEnv) {
  return loadKeyFamily(env, AI_KEY_PREFIX, { name: "AES-GCM" });
}

export async function encryptKey(env: PrivacyKeyEnv, provider: AiProvider, apiKey: string): Promise<{ enc: string; version: number } | { error: string }> {
  const k = await masterKeys(env);
  if (!k.ok) return { error: `Set the Worker secret ${AI_KEY_PREFIX}_1 first (${k.reason}).` };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  // The provider is associated data: a key stored for one provider can't be decrypted as another's.
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(`ai:${provider}`) }, k.keys.keys.get(k.keys.current)!, enc.encode(apiKey)));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return { enc: toB64(out), version: k.keys.current };
}

/** The provider's API key, or null if it isn't set or can't be decrypted (fail closed). */
export async function decryptKey(env: PrivacyKeyEnv, s: AiSettings, provider: AiProvider): Promise<string | null> {
  const stored = s.providers[provider].key;
  if (!stored) return null;
  const k = await masterKeys(env);
  if (!k.ok) return null;
  const key = k.keys.keys.get(stored.version);
  if (!key) return null;
  try {
    const raw = fromB64(stored.enc);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12), additionalData: enc.encode(`ai:${provider}`) }, key, raw.slice(12));
    return new TextDecoder().decode(pt);
  } catch {
    return null;
  }
}

// ---------- changes (admin only; every change audited, never with the key) ----------

type Admin = { email: string; ip?: string | null };
export type Change =
  | { action: "provider"; provider: AiProvider; enabled: boolean; model: string }
  | { action: "set_key"; provider: AiProvider; apiKey: string }
  | { action: "clear_key"; provider: AiProvider }
  | { action: "activate"; provider: AiProvider | null }
  | { action: "limits"; perUserPerDay: number; perWorkspacePerDay: number };

/** Basic shape checks for a pasted key: no whitespace inside, sensible length. Providers check the rest. */
export function keyLooksValid(provider: AiProvider, k: string): string | null {
  if (k.length < 20 || k.length > 300 || /\s/.test(k)) return "That doesn't look like an API key. Paste the whole key, without spaces.";
  if (provider === "openai" && !k.startsWith("sk-")) return "OpenAI API keys start with sk-.";
  return null;
}

export async function changeAi(core: Db, env: PrivacyKeyEnv, admin: Admin, c: Change): Promise<{ ok: true } | { ok: false; error: string }> {
  const s = await getAiSettings(core);
  const next: AiSettings = structuredClone(s);
  let detail: Record<string, unknown>;
  let action: "ai.settings_changed" | "ai.key_set" | "ai.key_cleared";
  if (c.action === "provider") {
    if (!isProvider(c.provider) || typeof c.enabled !== "boolean") return { ok: false, error: "Invalid settings." };
    if (c.model !== "" && !MODEL.test(c.model)) return { ok: false, error: "Enter a model name like the provider shows it (letters, numbers, dots and dashes)." };
    if (c.enabled && !c.model) return { ok: false, error: "Choose a model before switching the provider on." };
    if (c.enabled && !s.providers[c.provider].key) return { ok: false, error: "Add an API key before switching the provider on." };
    next.providers[c.provider] = { ...s.providers[c.provider], enabled: c.enabled, model: c.model };
    if (!c.enabled && next.active === c.provider) next.active = null;
    action = "ai.settings_changed";
    detail = { provider: c.provider, from: { enabled: s.providers[c.provider].enabled, model: s.providers[c.provider].model }, to: { enabled: c.enabled, model: c.model }, active: next.active };
  } else if (c.action === "set_key") {
    if (!isProvider(c.provider) || typeof c.apiKey !== "string") return { ok: false, error: "Invalid request." };
    const apiKey = c.apiKey.trim();
    const bad = keyLooksValid(c.provider, apiKey);
    if (bad) return { ok: false, error: bad };
    const e = await encryptKey(env, c.provider, apiKey);
    if ("error" in e) return { ok: false, error: e.error };
    const at = nowIso();
    next.providers[c.provider] = { ...s.providers[c.provider], key: { ...e, setAt: at, setBy: admin.email }, lastTest: null, lastSuccessAt: null };
    action = "ai.key_set";
    detail = { provider: c.provider, keyVersion: e.version, replaced: !!s.providers[c.provider].key };
  } else if (c.action === "clear_key") {
    if (!isProvider(c.provider)) return { ok: false, error: "Invalid request." };
    next.providers[c.provider] = { ...s.providers[c.provider], key: null, enabled: false, lastTest: null };
    if (next.active === c.provider) next.active = null;
    action = "ai.key_cleared";
    detail = { provider: c.provider };
  } else if (c.action === "activate") {
    if (c.provider !== null && !isProvider(c.provider)) return { ok: false, error: "Invalid request." };
    if (c.provider && (!s.providers[c.provider].enabled || !s.providers[c.provider].key || !s.providers[c.provider].model)) return { ok: false, error: `Switch ${AI_PROVIDER_NAMES[c.provider]} on, with a key and a model, first.` };
    next.active = c.provider;
    action = "ai.settings_changed";
    detail = { active: { from: s.active, to: c.provider } };
  } else if (c.action === "limits") {
    if (!intIn(c.perUserPerDay, 0, 10_000) || !intIn(c.perWorkspacePerDay, 0, 100_000)) return { ok: false, error: "Use whole numbers: up to 10,000 per person and 100,000 per workspace a day." };
    next.limits = { perUserPerDay: c.perUserPerDay, perWorkspacePerDay: c.perWorkspacePerDay };
    action = "ai.settings_changed";
    detail = { limits: { from: s.limits, to: next.limits } };
  } else return { ok: false, error: "Unknown action." };
  await save(core, next, admin, action, detail);
  return { ok: true };
}

async function save(core: Db, s: AiSettings, admin: Admin, action: "ai.settings_changed" | "ai.key_set" | "ai.key_cleared" | "ai.tested", detail: Record<string, unknown>) {
  const at = nowIso();
  await core.batch([
    core
      .prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
      .bind(KEY, JSON.stringify(s), at, admin.email),
    auditStatement(core, { actor: admin.email, action, targetType: "settings", targetId: KEY, ip: admin.ip, detail }, at),
  ]);
}

/** Stores a connection test's outcome (message is ours, never the key). */
export async function recordTest(core: Db, admin: Admin, provider: AiProvider, r: TestResult) {
  const s = await getAiSettings(core);
  s.providers[provider] = { ...s.providers[provider], lastTest: r, lastSuccessAt: r.ok ? r.at : s.providers[provider].lastSuccessAt };
  await save(core, s, admin, "ai.tested", { provider, ok: r.ok, message: r.message });
}

/** Whether Habibi can answer: a provider is active, switched on, has a key and a model. Customers learn only this, never which provider (C-73). */
export const habibiEnabled = (ai: AiSettings): boolean => Boolean(ai.active && ai.providers[ai.active].enabled && ai.providers[ai.active].key && ai.providers[ai.active].model);
