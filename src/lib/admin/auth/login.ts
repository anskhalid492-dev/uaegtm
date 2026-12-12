// Password + authenticator sign-in, with attempt limits.
//
// Limits (KV counters, 15-minute window that restarts on each failure):
//   - 5 failed attempts from one IP address → that IP is locked out
//   - 50 failed attempts in total          → all sign-ins paused
// The total limit stops slow guessing spread over many IPs. The trade-off: an
// attacker could pause sign-in for 15 minutes. The password + 6-digit code
// can't realistically be guessed within these limits.
//
// KV counters are approximate (eventually consistent across locations); Turnstile
// on the form and the code requirement are the other layers.

import type { PasswordConfig } from "./config";
import { verifyPassword } from "./password";
import { credentialVersion, SESSION_TTL_SECONDS, signSession } from "./session";
import { verifyTotp } from "./totp";

export type KVLike = {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
};

export const LOGIN_LIMITS = { perIp: 5, total: 50, windowSeconds: 15 * 60 };

const ipKey = (ip: string) => `admin:login:fail:ip:${ip}`;
const TOTAL_KEY = "admin:login:fail:total";
const TOTP_LAST_KEY = "admin:login:totp:last";

export type LoginInput = { email: string; password: string; code: string; ip: string };
export type LoginResult = { ok: true; token: string } | { ok: false; reason: "locked" | "invalid" };

const count = async (kv: KVLike, key: string) => Number((await kv.get(key)) ?? 0) || 0;

async function bump(kv: KVLike, key: string) {
  try {
    await kv.put(key, String((await count(kv, key)) + 1), { expirationTtl: LOGIN_LIMITS.windowSeconds });
  } catch {
    // KV write limits: the attempt has already failed; a missed count is acceptable.
  }
}

export async function isLockedOut(kv: KVLike, ip: string): Promise<boolean> {
  const [byIp, total] = await Promise.all([count(kv, ipKey(ip)), count(kv, TOTAL_KEY)]);
  return byIp >= LOGIN_LIMITS.perIp || total >= LOGIN_LIMITS.total;
}

export async function attemptLogin(
  input: LoginInput,
  deps: { config: PasswordConfig; kv: KVLike; nowMs: number },
): Promise<LoginResult> {
  const { config, kv, nowMs } = deps;
  if (await isLockedOut(kv, input.ip)) return { ok: false, reason: "locked" };

  const lastRaw = await kv.get(TOTP_LAST_KEY);
  const last = lastRaw === null ? null : Number(lastRaw);

  // Always run every check, so the response time doesn't reveal which part was wrong.
  const emailOk = input.email.trim().toLowerCase() === config.email;
  const [passwordOk, totp] = await Promise.all([
    verifyPassword(input.password, config.passwordHash),
    verifyTotp(config.totpSecret, input.code, nowMs, Number.isFinite(last) ? last : null),
  ]);

  if (!emailOk || !passwordOk || !totp.ok) {
    await Promise.all([bump(kv, ipKey(input.ip)), bump(kv, TOTAL_KEY)]);
    return { ok: false, reason: "invalid" };
  }

  // Remember the code's time step so the same code can't be used twice.
  await kv.put(TOTP_LAST_KEY, String(totp.counter), { expirationTtl: 600 });
  await kv.delete(ipKey(input.ip));

  const now = Math.floor(nowMs / 1000);
  const token = await signSession(
    { sub: config.email, iat: now, exp: now + SESSION_TTL_SECONDS, cv: await credentialVersion(config.passwordHash, config.totpSecret) },
    config.sessionSecret,
  );
  return { ok: true, token };
}
