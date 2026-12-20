// Google connections (C-91 C): one per member per workspace, used only for that member's own exports.
// Never shared with or used for another member. The refresh token is stored only AES-GCM encrypted
// (AI_CONFIG_KEY_n family) with the connection's workspace, member and id as associated data, so a
// stored token can't be moved to another row. Nothing here returns, shows or logs a token.

import type { Db } from "@/lib/db/types";
import { nowIso } from "@/lib/db/types";
import { masterKeys } from "@/lib/ai/settings";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";
import { eventStatement } from "@/lib/workspaces/service";
import { accessToken, revoke, type GoogleError, type OAuthClient } from "./oauth";

const enc = new TextEncoder();
const toB64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const aad = (r: { id: string; workspace_id: string; user_id: string }) => enc.encode(`google:${r.workspace_id}:${r.user_id}:${r.id}`);

export type ConnectionRow = {
  id: string;
  workspace_id: string;
  user_id: string;
  google_sub: string;
  google_email: string | null;
  scopes: string;
  refresh_token_enc: string | null;
  key_version: number | null;
  status: "active" | "invalid" | "disconnected";
  created_at: string;
  updated_at: string;
  last_ok_at: string | null;
  last_error: string | null;
};

/** What the member sees: the account, never a token. */
export type ConnectionView = { connected: boolean; email: string | null; since: string | null; problem: "reconnect" | null };

export async function activeConnection(core: Db, ws: string, userId: string): Promise<ConnectionRow | null> {
  return core.prepare("SELECT * FROM google_connections WHERE workspace_id = ? AND user_id = ? AND status = 'active'").bind(ws, userId).first<ConnectionRow>();
}

export async function connectionView(core: Db, ws: string, userId: string): Promise<ConnectionView> {
  const r = await core
    .prepare("SELECT status, google_email, created_at FROM google_connections WHERE workspace_id = ? AND user_id = ? ORDER BY (status = 'active') DESC, updated_at DESC LIMIT 1")
    .bind(ws, userId)
    .first<{ status: string; google_email: string | null; created_at: string }>();
  if (!r || r.status === "disconnected") return { connected: false, email: null, since: null, problem: null };
  if (r.status === "invalid") return { connected: false, email: r.google_email, since: null, problem: "reconnect" };
  return { connected: true, email: r.google_email, since: r.created_at, problem: null };
}

async function encrypt(env: PrivacyKeyEnv, row: { id: string; workspace_id: string; user_id: string }, token: string) {
  const k = await masterKeys(env);
  if (!k.ok) return null;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: aad(row) }, k.keys.keys.get(k.keys.current)!, enc.encode(token)));
  const out = new Uint8Array(iv.length + ct.length);
  out.set(iv);
  out.set(ct, iv.length);
  return { enc: toB64(out), version: k.keys.current };
}

async function decrypt(env: PrivacyKeyEnv, row: ConnectionRow): Promise<string | null> {
  if (!row.refresh_token_enc || !row.key_version) return null;
  const k = await masterKeys(env);
  const key = k.ok ? k.keys.keys.get(row.key_version) : undefined;
  if (!key) return null;
  try {
    const raw = fromB64(row.refresh_token_enc);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: raw.slice(0, 12), additionalData: aad(row) }, key, raw.slice(12)));
  } catch {
    return null;
  }
}

/** Another active connection (any workspace or member) uses the same Google account? Then its grant must stay. */
async function sharedGrant(core: Db, sub: string, exceptId: string) {
  return !!(await core.prepare("SELECT 1 AS x FROM google_connections WHERE google_sub = ? AND status = 'active' AND id <> ? LIMIT 1").bind(sub, exceptId).first());
}

/**
 * Saves a new connection for this member in this workspace, replacing their previous one. Google
 * keeps one grant per account for this app, so the old token is revoked only when it belonged to a
 * different Google account that no other active connection still uses.
 */
export async function saveConnection(
  core: Db,
  env: PrivacyKeyEnv,
  client: OAuthClient,
  ws: string,
  userId: string,
  g: { refreshToken: string; sub: string; email: string | null; scopes: string[] },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const id = `gc_${crypto.randomUUID().replace(/-/g, "")}`;
  const sealed = await encrypt(env, { id, workspace_id: ws, user_id: userId }, g.refreshToken);
  if (!sealed) {
    await revoke(client, g.refreshToken);
    return { ok: false, error: "Google Sheets isn't available right now. Try again later." };
  }
  const old = await activeConnection(core, ws, userId);
  const at = nowIso();
  await core.batch([
    ...(old ? [core.prepare("UPDATE google_connections SET status = 'disconnected', refresh_token_enc = NULL, key_version = NULL, ended_at = ?, ended_by = ?, updated_at = ? WHERE id = ? AND status = 'active'").bind(at, `customer:${userId}`, at, old.id)] : []),
    core
      .prepare("INSERT INTO google_connections (id, workspace_id, user_id, google_sub, google_email, scopes, refresh_token_enc, key_version, status, created_at, updated_at, last_ok_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)")
      .bind(id, ws, userId, g.sub, g.email, JSON.stringify(g.scopes), sealed.enc, sealed.version, at, at, at),
    eventStatement(core, ws, userId, "integration.google_sheets_connected", null, { connection: id, replaced: old?.id ?? null }, at),
  ]);
  if (old && old.google_sub !== g.sub && !(await sharedGrant(core, old.google_sub, old.id))) {
    const t = await decrypt(env, old);
    if (t) await revoke(client, t);
  }
  return { ok: true };
}

/** Disconnects (customer or admin). Revokes at Google unless the same account is still used elsewhere. */
export async function disconnect(core: Db, env: PrivacyKeyEnv, client: OAuthClient | null, ws: string, userId: string, by: string): Promise<{ ok: true; revoked: boolean }> {
  const row = await activeConnection(core, ws, userId);
  if (!row) return { ok: true, revoked: false };
  const token = await decrypt(env, row);
  const at = nowIso();
  await core.batch([
    core.prepare("UPDATE google_connections SET status = 'disconnected', refresh_token_enc = NULL, key_version = NULL, ended_at = ?, ended_by = ?, updated_at = ? WHERE id = ? AND status = 'active'").bind(at, by, at, row.id),
    eventStatement(core, ws, by.startsWith("customer:") ? userId : null, "integration.google_sheets_disconnected", null, { connection: row.id, by: by.split(":")[0] }, at),
  ]);
  let revoked = false;
  if (client && token && !(await sharedGrant(core, row.google_sub, row.id))) revoked = await revoke(client, token);
  return { ok: true, revoked };
}

/** Marks a connection unusable (Google said the grant is gone). The member is asked to reconnect. */
export async function markInvalid(core: Db, connectionId: string, detail: string) {
  const at = nowIso();
  await core.prepare("UPDATE google_connections SET status = 'invalid', refresh_token_enc = NULL, key_version = NULL, last_error = ?, ended_at = ?, ended_by = 'system:revoked', updated_at = ? WHERE id = ? AND status = 'active'").bind(detail.slice(0, 60), at, at, connectionId).run();
}

/** A fresh access token for this connection (in memory only), or why not. */
export async function tokenFor(core: Db, env: PrivacyKeyEnv, client: OAuthClient, row: ConnectionRow): Promise<{ ok: true; token: string } | GoogleError> {
  if (row.status !== "active") return { ok: false, code: "reconnect", detail: "not_connected" };
  const refresh = await decrypt(env, row);
  if (!refresh) return { ok: false, code: "retry", detail: "key_unavailable" };
  const r = await accessToken(client, refresh);
  if (!r.ok) {
    if (r.code === "reconnect") await markInvalid(core, row.id, r.detail);
    else await core.prepare("UPDATE google_connections SET last_error = ?, updated_at = ? WHERE id = ?").bind(r.detail.slice(0, 60), nowIso(), row.id).run();
    return r;
  }
  await core.prepare("UPDATE google_connections SET last_ok_at = ?, last_error = NULL WHERE id = ?").bind(nowIso(), row.id).run();
  return r;
}
