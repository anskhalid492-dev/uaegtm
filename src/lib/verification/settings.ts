// Email verification settings (C-80), in Admin → Email verification.
// - Stored in app_settings (key "email_verification"), validated on every read; unreadable = off.
// - The API key is encrypted with AES-256-GCM under the same Worker secret family as the AI keys
//   (AI_CONFIG_KEY_n), with its own associated data, and stored only as ciphertext. It is decrypted
//   only to call the provider; never returned, shown or logged. No secret = can't save = off.
// - Every change is audited, never with the key.
import { AI_KEY_PREFIX, masterKeys } from "@/lib/ai/settings";
import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import { endpointProblem, nameOk, pathOk, type ProviderConfig } from "./adapter";
import { EV_STATUSES, type EvAuth, type EvMapping, type EvMethod, type EvSettingsView, type EvStatus } from "./types";

type StoredKey = { enc: string; version: number; setAt: string; setBy: string };
export type EvSettings = Omit<EvSettingsView, "keySet" | "keySetAt" | "keySetBy" | "masterKey"> & { key: StoredKey | null };

const KEY = "email_verification";
export const EMPTY_MAPPING: EvMapping = { emailParam: "email", statusPath: "status", values: [], disposablePath: "", categoryPath: "", costPath: "" };
export const DEFAULT_EV: EvSettings = {
  enabled: false,
  providerName: "",
  endpoint: "",
  method: "GET",
  auth: "header",
  authName: "Authorization",
  authTemplate: "Bearer {key}",
  mapping: EMPTY_MAPPING,
  // Defaults (P-21): only a confirmed valid result passes; results are reused for 30 days.
  allowCatchAll: false,
  validityDays: 30,
  timeoutMs: 8000,
  key: null,
  lastTest: null,
  lastSuccessAt: null,
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const intIn = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;

function readMapping(o: unknown): EvMapping {
  if (typeof o !== "object" || o === null) return EMPTY_MAPPING;
  const m = o as Partial<EvMapping>;
  const values = Array.isArray(m.values)
    ? m.values.filter((v): v is { provider: string; status: EvStatus } => typeof v?.provider === "string" && v.provider.trim().length > 0 && v.provider.length <= 60 && EV_STATUSES.includes(v.status)).slice(0, 40)
    : [];
  const path = (v: unknown) => (typeof v === "string" && pathOk(v) ? v : "");
  return {
    emailParam: typeof m.emailParam === "string" && nameOk(m.emailParam) ? m.emailParam : "email",
    statusPath: path(m.statusPath) || "status",
    values,
    disposablePath: path(m.disposablePath),
    categoryPath: path(m.categoryPath),
    costPath: path(m.costPath),
  };
}

function readStored(o: unknown): EvSettings {
  if (typeof o !== "object" || o === null) return DEFAULT_EV;
  const r = o as Partial<EvSettings>;
  const key = r.key && typeof r.key.enc === "string" && intIn(r.key.version, 1, 9999) && typeof r.key.setAt === "string" ? r.key : null;
  return {
    enabled: r.enabled === true,
    providerName: str(r.providerName, 60),
    endpoint: typeof r.endpoint === "string" && !endpointProblem(r.endpoint) ? r.endpoint : "",
    method: r.method === "POST" ? "POST" : "GET",
    auth: r.auth === "query" ? "query" : "header",
    authName: typeof r.authName === "string" && nameOk(r.authName) ? r.authName : "Authorization",
    authTemplate: typeof r.authTemplate === "string" && r.authTemplate.includes("{key}") && r.authTemplate.length <= 80 ? r.authTemplate : "{key}",
    mapping: readMapping(r.mapping),
    allowCatchAll: r.allowCatchAll === true,
    validityDays: intIn(r.validityDays, 1, 180) ? r.validityDays! : 30,
    timeoutMs: intIn(r.timeoutMs, 2000, 15000) ? r.timeoutMs! : 8000,
    key,
    lastTest: r.lastTest && typeof r.lastTest.at === "string" ? { at: r.lastTest.at, ok: r.lastTest.ok === true, message: String(r.lastTest.message ?? "").slice(0, 300) } : null,
    lastSuccessAt: typeof r.lastSuccessAt === "string" ? r.lastSuccessAt : null,
  };
}

/** Never throws: unreadable settings mean "off". */
export async function getEvSettings(core: Db): Promise<EvSettings> {
  try {
    const row = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
    return row ? readStored(JSON.parse(row.value)) : DEFAULT_EV;
  } catch {
    return DEFAULT_EV;
  }
}

/** Configured enough to call a provider (key, endpoint and at least one value mapped). */
export const evReady = (s: EvSettings) => Boolean(s.key && s.endpoint && s.mapping.values.length > 0);
/** Verification runs on reveals only when switched on; then it must succeed for an email to be revealed. */
export const evActive = (s: EvSettings) => s.enabled;

export function evView(s: EvSettings, masterKey: { ok: boolean; reason?: string }): EvSettingsView {
  const { key, ...rest } = s;
  return { ...rest, keySet: !!key, keySetAt: key?.setAt ?? null, keySetBy: key?.setBy ?? null, masterKey };
}

export const providerConfig = (s: EvSettings): ProviderConfig => ({ endpoint: s.endpoint, method: s.method, auth: s.auth, authName: s.authName, authTemplate: s.authTemplate, mapping: s.mapping, timeoutMs: s.timeoutMs });

// ---------- the key ----------

const enc = new TextEncoder();
const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const AD = enc.encode("email-verification");

async function encryptKey(env: PrivacyKeyEnv, apiKey: string): Promise<{ enc: string; version: number } | { error: string }> {
  const k = await masterKeys(env);
  if (!k.ok) return { error: `Set the Worker secret ${AI_KEY_PREFIX}_1 first (${k.reason}).` };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: AD }, k.keys.keys.get(k.keys.current)!, enc.encode(apiKey)));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return { enc: toB64(out), version: k.keys.current };
}

/** The decrypted key, or null (not set or can't be decrypted: fail closed). */
export async function decryptEvKey(env: PrivacyKeyEnv, s: EvSettings): Promise<string | null> {
  if (!s.key) return null;
  const k = await masterKeys(env);
  if (!k.ok) return null;
  const key = k.keys.keys.get(s.key.version);
  if (!key) return null;
  try {
    const raw = fromB64(s.key.enc);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12), additionalData: AD }, key, raw.slice(12)));
  } catch {
    return null;
  }
}

// ---------- changes (admin only, audited) ----------

type Admin = { email: string; ip?: string | null };
export type EvChange =
  | { action: "config"; providerName: string; endpoint: string; method: EvMethod; auth: EvAuth; authName: string; authTemplate: string; mapping: EvMapping }
  | { action: "policy"; enabled: boolean; allowCatchAll: boolean; validityDays: number; timeoutMs: number }
  | { action: "set_key"; apiKey: string }
  | { action: "clear_key" };

export async function changeEv(core: Db, env: PrivacyKeyEnv, admin: Admin, c: EvChange): Promise<{ ok: true } | { ok: false; error: string }> {
  const s = await getEvSettings(core);
  const next: EvSettings = structuredClone(s);
  let action: "verification.settings_changed" | "verification.key_set" | "verification.key_cleared";
  let detail: Record<string, unknown>;
  if (c.action === "config") {
    const bad = endpointProblem(String(c.endpoint ?? ""));
    if (bad) return { ok: false, error: bad };
    if (!str(c.providerName, 60)) return { ok: false, error: "Name the provider." };
    if (c.method !== "GET" && c.method !== "POST") return { ok: false, error: "Choose GET or POST." };
    if (c.auth !== "header" && c.auth !== "query") return { ok: false, error: "Choose how the key is sent." };
    if (!nameOk(String(c.authName ?? ""))) return { ok: false, error: "Enter the header or parameter name the provider documents (letters, numbers, - _ .)." };
    if (c.auth === "header" && !(typeof c.authTemplate === "string" && c.authTemplate.includes("{key}") && c.authTemplate.length <= 80)) return { ok: false, error: 'The header value must contain {key}, e.g. "Bearer {key}" or just "{key}".' };
    const m = readMapping(c.mapping);
    if (!nameOk(String(c.mapping?.emailParam ?? ""))) return { ok: false, error: "Enter the name of the email parameter." };
    if (!pathOk(String(c.mapping?.statusPath ?? ""))) return { ok: false, error: "Enter where the status is in the response, e.g. result or data.status." };
    for (const k of ["disposablePath", "categoryPath", "costPath"] as const) if (c.mapping?.[k] && !pathOk(c.mapping[k])) return { ok: false, error: "Response paths use names separated by dots, e.g. data.sub_status." };
    if (!m.values.length) return { ok: false, error: "Map at least one provider value (for example deliverable → Valid)." };
    if (!m.values.some((v) => v.status === "valid")) return { ok: false, error: "Map the provider value that means the address is valid." };
    const seen = new Set<string>();
    for (const v of m.values) {
      const k = v.provider.trim().toLowerCase();
      if (seen.has(k)) return { ok: false, error: `"${v.provider}" is mapped twice.` };
      seen.add(k);
    }
    Object.assign(next, { providerName: str(c.providerName, 60), endpoint: c.endpoint, method: c.method, auth: c.auth, authName: c.authName, authTemplate: c.auth === "header" ? c.authTemplate : "{key}", mapping: m, lastTest: null });
    action = "verification.settings_changed";
    detail = { provider: next.providerName, host: new URL(c.endpoint).host, method: c.method, auth: c.auth, mappedValues: m.values.length };
  } else if (c.action === "policy") {
    if (typeof c.enabled !== "boolean" || typeof c.allowCatchAll !== "boolean" || !intIn(c.validityDays, 1, 180) || !intIn(c.timeoutMs, 2000, 15000)) return { ok: false, error: "Use 1–180 days and a timeout of 2,000–15,000 ms." };
    if (c.enabled && !evReady(s)) return { ok: false, error: "Add the provider settings, its value mapping and an API key before switching verification on." };
    Object.assign(next, { enabled: c.enabled, allowCatchAll: c.allowCatchAll, validityDays: c.validityDays, timeoutMs: c.timeoutMs });
    action = "verification.settings_changed";
    detail = { from: { enabled: s.enabled, allowCatchAll: s.allowCatchAll, validityDays: s.validityDays, timeoutMs: s.timeoutMs }, to: { enabled: c.enabled, allowCatchAll: c.allowCatchAll, validityDays: c.validityDays, timeoutMs: c.timeoutMs } };
  } else if (c.action === "set_key") {
    const k = typeof c.apiKey === "string" ? c.apiKey.trim() : "";
    if (k.length < 8 || k.length > 300 || /\s/.test(k)) return { ok: false, error: "Paste the whole API key, without spaces." };
    const e = await encryptKey(env, k);
    if ("error" in e) return { ok: false, error: e.error };
    next.key = { ...e, setAt: nowIso(), setBy: admin.email };
    next.lastTest = null;
    action = "verification.key_set";
    detail = { keyVersion: e.version, replaced: !!s.key };
  } else if (c.action === "clear_key") {
    next.key = null;
    next.enabled = false;
    next.lastTest = null;
    action = "verification.key_cleared";
    detail = { verificationSwitchedOff: s.enabled };
  } else return { ok: false, error: "Unknown action." };
  await save(core, next, admin, action, detail);
  return { ok: true };
}

async function save(core: Db, s: EvSettings, admin: Admin, action: "verification.settings_changed" | "verification.key_set" | "verification.key_cleared" | "verification.tested", detail: Record<string, unknown>) {
  const at = nowIso();
  await core.batch([
    core.prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by").bind(KEY, JSON.stringify(s), at, admin.email),
    auditStatement(core, { actor: admin.email, action, targetType: "settings", targetId: KEY, ip: admin.ip, detail }, at),
  ]);
}

export async function recordEvTest(core: Db, admin: Admin, r: { at: string; ok: boolean; message: string }) {
  const s = await getEvSettings(core);
  s.lastTest = r;
  if (r.ok) s.lastSuccessAt = r.at;
  await save(core, s, admin, "verification.tested", { ok: r.ok, message: r.message });
}

/** Records the time of the last successful provider answer (not audited: it's operational). */
export async function noteSuccess(core: Db, at: string) {
  await core
    .prepare("UPDATE app_settings SET value = json_set(value, '$.lastSuccessAt', ?) WHERE key = ?")
    .bind(at, KEY)
    .run()
    .catch(() => undefined);
}
