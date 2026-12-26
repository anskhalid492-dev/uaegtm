// Google Search Console (C-142): an admin-level, read-only connection (scope webmasters.readonly) through the
// project's existing Google OAuth client. Authorization code + PKCE, server side only. The refresh token is
// stored AES-GCM encrypted in app_settings (AI_CONFIG_KEY family, its own associated data); access tokens are
// kept in memory only. Figures are read live from Google's Search Analytics API and labelled as Google's data;
// nothing is stored as our own numbers and nothing is estimated.
import { auditStatement } from "@/lib/audit/log";
import { masterKeys } from "@/lib/ai/settings";
import { nowIso, type Db } from "@/lib/db/types";
import { GOOGLE_AUTH_URL, GOOGLE_REVOKE_URL, GOOGLE_TOKEN_URL, pkceChallenge, randomToken } from "@/lib/integrations/google/oauth";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";

export const GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
export const CALLBACK = "/api/admin/seo/gsc/callback";
const API = "https://www.googleapis.com/webmasters/v3";
const KEY = "seo_gsc";
const AAD = new TextEncoder().encode("seo:gsc");

export type GscEnv = PrivacyKeyEnv & { GOOGLE_SHEETS_CLIENT_ID?: string; GOOGLE_SHEETS_CLIENT_SECRET?: string; KV?: KVNamespace };
export type GscFetch = (url: string, init: RequestInit) => Promise<Response>;
type Stored = { token: { enc: string; version: number } | null; property: string | null; properties: string[]; email: string | null; connectedAt: string | null; connectedBy: string | null; problem: string | null };
const NONE: Stored = { token: null, property: null, properties: [], email: null, connectedAt: null, connectedBy: null, problem: null };

export const credentialsReady = (env: GscEnv) => Boolean(env.GOOGLE_SHEETS_CLIENT_ID && env.GOOGLE_SHEETS_CLIENT_SECRET);

async function read(core: Db): Promise<Stored> {
  const r = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(KEY).first<{ value: string }>();
  if (!r) return NONE;
  try {
    return { ...NONE, ...(JSON.parse(r.value) as Partial<Stored>) };
  } catch {
    return NONE;
  }
}
async function write(core: Db, s: Stored, admin: string) {
  await core.prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by").bind(KEY, JSON.stringify(s), nowIso(), admin).run();
}

/** What the dashboard may show about the connection (never the token). */
export async function status(core: Db, env: GscEnv) {
  const s = await read(core);
  return { credentials: credentialsReady(env), connected: !!s.token, property: s.property, properties: s.properties, email: s.email, connectedAt: s.connectedAt, connectedBy: s.connectedBy, problem: s.problem };
}

/** Step 1: where to send the admin (state + PKCE verifier kept 10 minutes in KV). */
export async function connectUrl(env: GscEnv, origin: string, admin: string): Promise<string | null> {
  if (!credentialsReady(env) || !env.KV) return null;
  const state = randomToken(24), verifier = randomToken(48);
  await env.KV.put(`seo:gsc:state:${state}`, JSON.stringify({ verifier, admin }), { expirationTtl: 600 });
  const u = new URL(GOOGLE_AUTH_URL);
  u.search = new URLSearchParams({ client_id: env.GOOGLE_SHEETS_CLIENT_ID!, redirect_uri: `${origin}${CALLBACK}`, response_type: "code", scope: `${GSC_SCOPE} openid email`, access_type: "offline", prompt: "consent", state, code_challenge: await pkceChallenge(verifier), code_challenge_method: "S256" }).toString();
  return u.toString();
}

/** Step 2: Google sends the admin back; the code becomes a stored (encrypted) refresh token. */
export async function finishConnect(core: Db, env: GscEnv, f: GscFetch, origin: string, admin: string, state: string, code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!env.KV || !credentialsReady(env)) return { ok: false, error: "Google isn't configured for this environment." };
  const raw = await env.KV.get(`seo:gsc:state:${state}`);
  if (!raw) return { ok: false, error: "That sign-in link expired. Start again from the SEO dashboard." };
  await env.KV.delete(`seo:gsc:state:${state}`);
  const st = JSON.parse(raw) as { verifier: string; admin: string };
  if (st.admin !== admin) return { ok: false, error: "Finish the connection as the admin who started it." };
  const res = await f(GOOGLE_TOKEN_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: env.GOOGLE_SHEETS_CLIENT_ID!, client_secret: env.GOOGLE_SHEETS_CLIENT_SECRET!, grant_type: "authorization_code", code, code_verifier: st.verifier, redirect_uri: `${origin}${CALLBACK}` }).toString(), redirect: "error" });
  if (!res.ok) return { ok: false, error: "Google didn't accept the sign-in. Try again." };
  const t = (await res.json()) as { access_token: string; refresh_token?: string; scope?: string; id_token?: string };
  if (!t.refresh_token) return { ok: false, error: "Google didn't return a long-lived token. Remove UAEGTM's access in your Google account and connect again." };
  if (!(t.scope ?? "").includes(GSC_SCOPE)) return { ok: false, error: "Search Console access wasn't granted. Tick the Search Console box when Google asks." };
  const sealed = await seal(env, t.refresh_token);
  if (!sealed) return { ok: false, error: "Set the Worker secret AI_CONFIG_KEY_1 first (it encrypts stored tokens)." };
  let email: string | null = null;
  try { email = (JSON.parse(atob((t.id_token ?? "").split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { email?: string }).email ?? null; } catch { email = null; }
  const properties = await listProperties(f, t.access_token);
  const property = properties.find((p) => /^sc-domain:uaegtm\.com$/i.test(p)) ?? properties.find((p) => /^https:\/\/(www\.)?uaegtm\.com\/?$/i.test(p)) ?? null;
  await write(core, { token: sealed, property, properties, email, connectedAt: nowIso(), connectedBy: admin, problem: property ? null : "no_property" }, admin);
  await auditStatement(core, { actor: admin, action: "seo.gsc_connected", targetType: "seo", detail: { property, properties: properties.length } }).run();
  return { ok: true };
}

async function seal(env: GscEnv, token: string) {
  const k = await masterKeys(env);
  if (!k.ok) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: AAD }, k.keys.keys.get(k.keys.current)!, new TextEncoder().encode(token)));
  const out = new Uint8Array(12 + ct.length);
  out.set(iv);
  out.set(ct, 12);
  return { enc: btoa(String.fromCharCode(...out)), version: k.keys.current };
}
async function unseal(env: GscEnv, s: Stored["token"]) {
  if (!s) return null;
  const k = await masterKeys(env);
  const key = k.ok ? k.keys.keys.get(s.version) : undefined;
  if (!key) return null;
  try {
    const raw = Uint8Array.from(atob(s.enc), (c) => c.charCodeAt(0));
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12), additionalData: AAD }, key, raw.slice(12)));
  } catch {
    return null;
  }
}

let access: { token: string; until: number } | null = null;
async function accessToken(core: Db, env: GscEnv, f: GscFetch): Promise<string | { error: string }> {
  if (access && access.until > Date.now()) return access.token;
  const s = await read(core);
  const refresh = await unseal(env, s.token);
  if (!refresh) return { error: "Search Console isn't connected." };
  const res = await f(GOOGLE_TOKEN_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: env.GOOGLE_SHEETS_CLIENT_ID ?? "", client_secret: env.GOOGLE_SHEETS_CLIENT_SECRET ?? "", grant_type: "refresh_token", refresh_token: refresh }).toString(), redirect: "error" });
  if (!res.ok) {
    if (res.status === 400 || res.status === 401) await write(core, { ...s, problem: "reconnect" }, "system");
    return { error: "Google refused the stored access. Reconnect Search Console." };
  }
  const t = (await res.json()) as { access_token: string; expires_in?: number };
  access = { token: t.access_token, until: Date.now() + Math.max(60, (t.expires_in ?? 3600) - 120) * 1000 };
  return t.access_token;
}

async function listProperties(f: GscFetch, token: string): Promise<string[]> {
  const r = await f(`${API}/sites`, { headers: { authorization: `Bearer ${token}` } });
  if (!r.ok) return [];
  const j = (await r.json()) as { siteEntry?: { siteUrl: string; permissionLevel: string }[] };
  return (j.siteEntry ?? []).filter((x) => x.permissionLevel !== "siteUnverifiedUser").map((x) => x.siteUrl).slice(0, 50);
}

export async function chooseProperty(core: Db, admin: string, property: string) {
  const s = await read(core);
  if (!s.properties.includes(property)) return { ok: false as const, status: 400, error: "Choose one of the properties your Google account can see." };
  await write(core, { ...s, property, problem: null }, admin);
  return { ok: true as const };
}

export async function disconnect(core: Db, env: GscEnv, f: GscFetch, admin: string) {
  const s = await read(core);
  const refresh = await unseal(env, s.token);
  if (refresh) await f(GOOGLE_REVOKE_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: refresh }).toString() }).catch(() => undefined);
  access = null;
  await write(core, NONE, admin);
  await auditStatement(core, { actor: admin, action: "seo.gsc_disconnected", targetType: "seo" }).run();
  return { ok: true as const };
}

export type Row = { keys: string[]; clicks: number; impressions: number; ctr: number; position: number };
export type Query = { start: string; end: string; dimensions: ("date" | "query" | "page" | "country" | "device" | "searchAppearance")[]; rowLimit?: number };
const day = /^\d{4}-\d{2}-\d{2}$/;

/** Search Analytics rows from Google, cached in KV for an hour (the data itself updates about daily). */
export async function searchAnalytics(core: Db, env: GscEnv, f: GscFetch, q: Query): Promise<{ ok: true; rows: Row[]; property: string } | { ok: false; error: string }> {
  if (!day.test(q.start) || !day.test(q.end) || q.start > q.end) return { ok: false, error: "Choose a valid date range." };
  const s = await read(core);
  if (!s.token || !s.property) return { ok: false, error: "Search Console isn't connected." };
  const cacheKey = `seo:gsc:q:${s.property}:${q.start}:${q.end}:${q.dimensions.join(",")}:${q.rowLimit ?? 1000}`;
  const hit = await env.KV?.get(cacheKey);
  if (hit) return { ok: true, rows: JSON.parse(hit) as Row[], property: s.property };
  const token = await accessToken(core, env, f);
  if (typeof token !== "string") return { ok: false, error: token.error };
  const r = await f(`${API}/sites/${encodeURIComponent(s.property)}/searchAnalytics/query`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ startDate: q.start, endDate: q.end, dimensions: q.dimensions, rowLimit: Math.min(q.rowLimit ?? 1000, 5000), dataState: "final" }) });
  if (!r.ok) return { ok: false, error: r.status === 403 ? "This Google account can't read that property." : "Google's Search Console API didn't answer. Try again later." };
  const rows = (((await r.json()) as { rows?: Row[] }).rows ?? []).map((x) => ({ keys: x.keys ?? [], clicks: x.clicks, impressions: x.impressions, ctr: x.ctr, position: x.position }));
  await env.KV?.put(cacheKey, JSON.stringify(rows), { expirationTtl: 3600 });
  return { ok: true, rows, property: s.property };
}

/** Review prompts from Google's figures (never instructions): many impressions but few clicks, near page one, and drops. */
export function opportunities(pages: Row[], queries: Row[], previous: Row[]) {
  const lowCtr = pages.filter((r) => r.impressions >= 200 && r.ctr < 0.01).sort((a, b) => b.impressions - a.impressions).slice(0, 15);
  const near = queries.filter((r) => r.position > 8 && r.position <= 20 && r.impressions >= 50).sort((a, b) => b.impressions - a.impressions).slice(0, 15);
  const prev = new Map(previous.map((r) => [r.keys[0], r]));
  const dropped = pages.map((r) => ({ r, before: prev.get(r.keys[0]) })).filter((x) => x.before && x.before.clicks >= 20 && x.r.clicks < x.before.clicks * 0.6).map((x) => ({ page: x.r.keys[0], clicks: x.r.clicks, before: x.before!.clicks })).slice(0, 15);
  return { lowCtr, near, dropped };
}

/** A date range ending three days ago (Search Console data settles after about two days), and the one before it. */
export function rangeFor(days: number, now = Date.now()) {
  const end = new Date(now - 3 * 86_400_000), start = new Date(end.getTime() - (days - 1) * 86_400_000);
  const prevEnd = new Date(start.getTime() - 86_400_000), prevStart = new Date(prevEnd.getTime() - (days - 1) * 86_400_000);
  return { start, end, prevStart, prevEnd };
}
