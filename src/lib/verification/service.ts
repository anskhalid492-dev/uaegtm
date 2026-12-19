// Email verification service (C-80): the cache, one-at-a-time provider calls, and the monitoring log.
//
// - The cache key is an HMAC of the normalised address (current PRIVACY_HASH_KEY_n). It is computed
//   from the address being revealed, on the server, so a cached result can never authorise another
//   address. Expired rows never count.
// - Only one request verifies an address at a time (a lease row); others wait for its result.
// - Provider errors are returned as errors: never stored as results, never "valid".
// - Search never calls this. Only the reveal flow (and an admin's connection test) does.
import type { Db } from "@/lib/db/types";
import { hmacHex, type PrivacyKeys } from "@/lib/privacy/keys";
import { normalizeIdentifier } from "@/lib/privacy/suppression";
import { callProvider, type Fetcher } from "./adapter";
import { decryptEvKey, noteSuccess, providerConfig, type EvSettings } from "./settings";
import type { EvError, EvStats, EvStatus } from "./types";

export type VerifyDeps = {
  core: Db;
  keys: PrivacyKeys;
  settings: EvSettings;
  /** The decrypted API key (null = can't verify: fail closed). */
  apiKey: () => Promise<string | null>;
  fetcher?: Fetcher;
  now?: () => Date;
  /** How long a second request waits for a verification already in progress (ms). */
  waitMs?: number;
};
export type Verdict = { status: EvStatus; passes: boolean; cached: boolean };
export type VerifyResult = { ok: true; verdicts: Map<string, Verdict> } | { ok: false; error: EvError | "busy" };

export const passes = (status: EvStatus, s: Pick<EvSettings, "allowCatchAll">) => status === "valid" || (status === "catch_all" && s.allowCatchAll);

export async function fingerprint(keys: PrivacyKeys, email: string): Promise<{ fp: string; version: number }> {
  const norm = normalizeIdentifier("email", email) ?? email.trim().toLowerCase();
  return { fp: await hmacHex(keys.keys.get(keys.current)!, `ev:${norm}`), version: keys.current };
}

const iso = (d: Date) => d.toISOString();
const id = () => `ev_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;

async function event(core: Db, e: { workspaceId: string | null; fp: string | null; outcome: string; cacheHit?: boolean; latencyMs?: number | null; httpStatus?: number | null; provider?: string | null; cost?: number | null }, at: string) {
  await core
    .prepare("INSERT INTO email_verification_events (id, at, workspace_id, fingerprint, outcome, cache_hit, latency_ms, http_status, provider, cost_units) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id(), at, e.workspaceId, e.fp, e.outcome, e.cacheHit ? 1 : 0, e.latencyMs ?? null, e.httpStatus ?? null, e.provider ?? null, e.cost ?? null)
    .run();
}

type Row = { status: EvStatus | null; expires_at: string | null; lease_id: string | null; lease_until: string | null };
const fresh = (r: Row | null, now: Date): r is Row & { status: EvStatus } => !!r && r.status !== null && !!r.expires_at && r.expires_at > iso(now);

/** Cached, unexpired statuses for these addresses (no provider call). Used for display and previews. */
export async function cachedStatuses(core: Db, keys: PrivacyKeys, emails: string[], now = new Date()): Promise<Map<string, EvStatus>> {
  const fps = await Promise.all(emails.map((e) => fingerprint(keys, e)));
  if (!fps.length) return new Map();
  const { results } = await core
    .prepare("SELECT fingerprint, status FROM email_verifications WHERE fingerprint IN (SELECT value FROM json_each(?)) AND status IS NOT NULL AND expires_at > ?")
    .bind(JSON.stringify(fps.map((f) => f.fp)), iso(now))
    .all<{ fingerprint: string; status: EvStatus }>();
  const byFp = new Map(results.map((r) => [r.fingerprint, r.status]));
  const out = new Map<string, EvStatus>();
  emails.forEach((e, i) => {
    const s = byFp.get(fps[i].fp);
    if (s) out.set(e, s);
  });
  return out;
}

async function verifyOne(d: VerifyDeps, workspaceId: string | null, email: string): Promise<{ ok: true; verdict: Verdict } | { ok: false; error: EvError | "busy" }> {
  const now = d.now ?? (() => new Date());
  const { fp, version } = await fingerprint(d.keys, email);
  const read = () => d.core.prepare("SELECT status, expires_at, lease_id, lease_until FROM email_verifications WHERE fingerprint = ?").bind(fp).first<Row>();
  const cached = await read();
  if (fresh(cached, now())) {
    await event(d.core, { workspaceId, fp, outcome: cached.status, cacheHit: true, provider: d.settings.providerName }, iso(now()));
    return { ok: true, verdict: { status: cached.status, passes: passes(cached.status, d.settings), cached: true } };
  }
  // Take the lease (or find someone else holding it). An expired result keeps its row until replaced.
  const lease = id();
  const until = iso(new Date(now().getTime() + d.settings.timeoutMs + 5000));
  const at = iso(now());
  await d.core
    .prepare(
      `INSERT INTO email_verifications (fingerprint, key_version, lease_id, lease_until, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (fingerprint) DO UPDATE SET lease_id = excluded.lease_id, lease_until = excluded.lease_until, updated_at = excluded.updated_at
       WHERE email_verifications.lease_until IS NULL OR email_verifications.lease_until < excluded.updated_at`,
    )
    .bind(fp, version, lease, until, at)
    .run();
  const mine = await read();
  if (mine?.lease_id !== lease) {
    // Another request is verifying this address: wait for its result, briefly.
    const deadline = Date.now() + (d.waitMs ?? d.settings.timeoutMs + 2000);
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 250));
      const r = await read();
      if (fresh(r, now())) return { ok: true, verdict: { status: r.status, passes: passes(r.status, d.settings), cached: true } };
      if (!r?.lease_id) break;
    }
    await event(d.core, { workspaceId, fp, outcome: "busy", provider: d.settings.providerName }, iso(now()));
    return { ok: false, error: "busy" };
  }
  const release = () => d.core.prepare("UPDATE email_verifications SET lease_id = NULL, lease_until = NULL WHERE fingerprint = ? AND lease_id = ?").bind(fp, lease).run();
  const key = await d.apiKey();
  if (!key) {
    await release();
    await event(d.core, { workspaceId, fp, outcome: "not_configured", provider: d.settings.providerName }, iso(now()));
    return { ok: false, error: "not_configured" };
  }
  const started = Date.now();
  let a = await callProvider(providerConfig(d.settings), key, email, d.fetcher);
  // One retry, only for a timeout or a server error (never for a bad key, a rate limit or a bad answer).
  if (!a.ok && (a.error === "timeout" || (a.error === "provider_error" && (a.httpStatus === null || a.httpStatus >= 500)))) {
    await new Promise((r) => setTimeout(r, 300 + Math.floor(Math.random() * 300)));
    a = await callProvider(providerConfig(d.settings), key, email, d.fetcher);
  }
  const latency = Date.now() - started;
  const done = iso(now());
  if (!a.ok) {
    await release();
    await event(d.core, { workspaceId, fp, outcome: a.error, latencyMs: latency, httpStatus: a.httpStatus, provider: d.settings.providerName }, done);
    return { ok: false, error: a.error };
  }
  const expires = iso(new Date(now().getTime() + d.settings.validityDays * 86_400_000));
  await d.core.batch([
    d.core
      .prepare("UPDATE email_verifications SET key_version = ?, status = ?, provider = ?, provider_category = ?, verified_at = ?, expires_at = ?, cost_units = ?, lease_id = NULL, lease_until = NULL, updated_at = ? WHERE fingerprint = ? AND lease_id = ?")
      .bind(version, a.status, d.settings.providerName.slice(0, 60), a.category, done, expires, a.cost, done, fp, lease),
    d.core
      .prepare("INSERT INTO email_verification_events (id, at, workspace_id, fingerprint, outcome, cache_hit, latency_ms, http_status, provider, cost_units) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?)")
      .bind(id(), done, workspaceId, fp, a.status, latency, a.httpStatus, d.settings.providerName, a.cost),
  ]);
  await noteSuccess(d.core, done);
  return { ok: true, verdict: { status: a.status, passes: passes(a.status, d.settings), cached: false } };
}

/**
 * Verifies addresses (5 at a time). All or nothing: if any address can't be verified because of the
 * provider, the whole request reports that error, so the caller reveals and charges nothing.
 */
export async function verifyEmails(d: VerifyDeps, workspaceId: string | null, emails: string[]): Promise<VerifyResult> {
  const unique = [...new Set(emails)];
  const verdicts = new Map<string, Verdict>();
  for (let i = 0; i < unique.length; i += 5) {
    const part = unique.slice(i, i + 5);
    const rs = await Promise.all(part.map((e) => verifyOne(d, workspaceId, e)));
    for (let k = 0; k < part.length; k++) {
      const r = rs[k];
      if (!r.ok) return { ok: false, error: r.error };
      verdicts.set(part[k], r.verdict);
    }
  }
  return { ok: true, verdicts };
}

/** Monitoring for Admin → Email verification (last 30 days). Costs only when the provider reported them. */
export async function evStats(core: Db, now = new Date()): Promise<EvStats> {
  const since = iso(new Date(now.getTime() - 30 * 86_400_000));
  const { results } = await core.prepare("SELECT outcome, cache_hit, COUNT(*) AS n, SUM(cost_units) AS cost, COUNT(cost_units) AS costed FROM email_verification_events WHERE at >= ? GROUP BY outcome, cache_hit").bind(since).all<{ outcome: string; cache_hit: number; n: number; cost: number | null; costed: number }>();
  const last = await core.prepare("SELECT MAX(at) AS at FROM email_verification_events WHERE cache_hit = 0 AND outcome IN ('valid', 'invalid', 'disposable', 'catch_all', 'unknown')").first<{ at: string | null }>();
  const byOutcome: Record<string, number> = {};
  let requests = 0, cacheHits = 0, cost = 0, costed = 0;
  for (const r of results) {
    requests += r.n;
    if (r.cache_hit) cacheHits += r.n;
    byOutcome[r.outcome] = (byOutcome[r.outcome] ?? 0) + r.n;
    if (r.costed) {
      cost += r.cost ?? 0;
      costed += r.costed;
    }
  }
  return { since, requests, cacheHits, byOutcome, costUnits: costed ? cost : null, lastSuccessAt: last?.at ?? null };
}

/** The verifier the reveal flow uses, or null when verification is switched off. */
export function verifierFrom(core: Db, keys: PrivacyKeys, settings: EvSettings, env: Parameters<typeof decryptEvKey>[0], fetcher?: Fetcher): VerifyDeps | null {
  if (!settings.enabled) return null;
  return { core, keys, settings, apiKey: () => decryptEvKey(env, settings), fetcher };
}

