import { BUILD_INFO } from "@/generated/build-info";
import { getAppEnv, type AppEnv } from "./app-env";

export type BuildInfo = { target: string; branch: string | null; commit: string | null };
const build: BuildInfo = BUILD_INFO;

export type Check = { ok: boolean; detail?: string };

// Minimal structural types so this module is testable without Cloudflare runtime types.
type D1Like = { prepare(q: string): { first<T>(): Promise<T | null> } };
type KVLike = {
  get(k: string): Promise<string | null>;
  put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void>;
};
type R2Like = {
  put(k: string, v: string): Promise<unknown>;
  get(k: string): Promise<unknown | null>;
  delete(k: string): Promise<void>;
};
type QueueLike = { send(m: unknown): Promise<void> };

export type HealthEnv = {
  APP_ENV?: string;
  DB: D1Like;
  KV: KVLike;
  FILES: R2Like;
  JOBS: QueueLike;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  RESEND_API_KEY?: string;
  EMAIL_SEND_IN_NONPROD?: string;
  HEALTH_CHECK_TOKEN?: string;
};

const errText = (e: unknown) => (e instanceof Error ? e.message : "error");

/** Public check: read-only, no writes, no infrastructure details. */
export async function shallowHealth(env: HealthEnv): Promise<{ ok: boolean; env: AppEnv; build: BuildInfo }> {
  let ok = true;
  try {
    await env.DB.prepare("SELECT 1 AS one").first<{ one: number }>();
  } catch {
    ok = false;
  }
  return { ok, env: getAppEnv(env), build };
}

/** Detailed check: round-trips every binding. Only for authorized callers. */
export async function deepHealth(
  env: HealthEnv,
  now = new Date(),
): Promise<{ ok: boolean; env: AppEnv; build: BuildInfo; checks: Record<string, Check> }> {
  const checks: Record<string, Check> = {};
  const stamp = now.toISOString();

  try {
    const row = await env.DB.prepare(
      "SELECT count(*) AS tables FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\'",
    ).first<{ tables: number }>();
    checks.d1 = { ok: true, detail: `${row?.tables ?? 0} tables` };
  } catch (e) {
    checks.d1 = { ok: false, detail: errText(e) };
  }

  try {
    await env.KV.put("health:deep_check", stamp, { expirationTtl: 3600 });
    const v = await env.KV.get("health:deep_check");
    checks.kv = { ok: v !== null, detail: v !== null ? "read/write ok" : "read failed" };
  } catch (e) {
    checks.kv = { ok: false, detail: errText(e) };
  }

  try {
    const key = "health/deep_check.txt";
    await env.FILES.put(key, stamp);
    const obj = await env.FILES.get(key);
    await env.FILES.delete(key);
    checks.r2 = { ok: obj !== null, detail: obj !== null ? "write/read/delete ok" : "read failed" };
  } catch (e) {
    checks.r2 = { ok: false, detail: errText(e) };
  }

  try {
    await env.JOBS.send({ type: "health.ping", sentAt: stamp });
    const last = await env.KV.get("health:last_job");
    checks.queues = { ok: true, detail: last ? `sent; last processed ${last}` : "sent; none processed yet" };
  } catch (e) {
    checks.queues = { ok: false, detail: errText(e) };
  }

  checks.turnstile = {
    ok: Boolean(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY),
    detail: env.TURNSTILE_SECRET_KEY ? "site key + secret set" : "secret TURNSTILE_SECRET_KEY not set",
  };
  // Outside production, email is skipped unless explicitly enabled (see email.ts),
  // so a missing Resend key is only a failure where email is actually sent.
  const emailRequired = getAppEnv(env) === "production" || env.EMAIL_SEND_IN_NONPROD === "true";
  checks.resend = env.RESEND_API_KEY
    ? { ok: true, detail: "api key set" }
    : emailRequired
      ? { ok: false, detail: "secret RESEND_API_KEY not set" }
      : { ok: true, detail: "not required: email sending is disabled in this environment" };

  return { ok: Object.values(checks).every((c) => c.ok), env: getAppEnv(env), build, checks };
}

/** Constant-time string comparison (avoids leaking the token via timing). */
export function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  const len = Math.max(x.length, y.length);
  for (let i = 0; i < len; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

/**
 * Who may run the deep check:
 *  - production: only with `Authorization: Bearer <HEALTH_CHECK_TOKEN>`; disabled if no token is configured.
 *  - staging/development: open (no customer data there), so builds can be verified.
 */
export function deepHealthAllowed(env: HealthEnv, authorization: string | null): boolean {
  if (getAppEnv(env) !== "production") return true;
  const token = env.HEALTH_CHECK_TOKEN;
  if (!token || !authorization?.startsWith("Bearer ")) return false;
  return safeEqual(authorization.slice("Bearer ".length), token);
}
