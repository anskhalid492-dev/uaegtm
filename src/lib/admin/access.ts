// Admin authentication: Cloudflare Access in front, verified again here.
//
// Cloudflare Access sits at the edge and only lets approved people through.
// We do NOT trust that alone: every admin page and API verifies the signed
// Access JWT (header `Cf-Access-Jwt-Assertion`) against the team's public keys,
// checks the audience (which Access application issued it) and checks the
// email against our own allow-list. Anything missing or wrong = denied (fail closed).
//
// https://developers.cloudflare.com/cloudflare-one/identity/authorization-cookie/validating-json/

import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

export type AccessConfig = {
  /** e.g. "uaegtm.cloudflareaccess.com" */
  teamDomain: string | undefined;
  /** Allowed Access application audience tags (comma-separated in config). */
  audiences: string[];
  /** Allowed admin emails, lower-cased. */
  adminEmails: string[];
};

export type AdminIdentity = { email: string };

export type AccessDenial =
  | "not_configured"
  | "missing_token"
  | "invalid_token"
  | "email_not_allowed"
  /** Password mode: no valid session cookie → send to /admin/login. */
  | "signed_out"
  /** Password mode: secrets not set yet → /admin/setup explains what to add. */
  | "setup_required";

export type AccessResult =
  | { ok: true; admin: AdminIdentity }
  | {
      ok: false;
      reason: AccessDenial;
      /** Verified email, only for email_not_allowed (shown to that same signed-in person). */
      email?: string;
      /** setup_required only: names (never values) of secrets that are missing or malformed. */
      missing?: string[];
    };

export type AccessEnv = {
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ADMIN_EMAILS?: string;
};

const list = (v: string | undefined) =>
  (v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

export function accessConfigFromEnv(env: AccessEnv): AccessConfig {
  return {
    teamDomain: env.ACCESS_TEAM_DOMAIN?.trim() || undefined,
    audiences: list(env.ACCESS_AUD),
    adminEmails: list(env.ADMIN_EMAILS).map((e) => e.toLowerCase()),
  };
}

export function isAccessConfigured(c: AccessConfig): boolean {
  return Boolean(c.teamDomain && c.audiences.length > 0 && c.adminEmails.length > 0);
}

// One JWKS fetcher per team domain per isolate (jose caches keys internally).
const jwksCache = new Map<string, JWTVerifyGetKey>();
function defaultKeys(teamDomain: string): JWTVerifyGetKey {
  let k = jwksCache.get(teamDomain);
  if (!k) {
    k = createRemoteJWKSet(new URL(`https://${teamDomain}/cdn-cgi/access/certs`));
    jwksCache.set(teamDomain, k);
  }
  return k;
}

/**
 * Verify an Access JWT and the admin allow-list.
 * `getKey` is injectable for tests; production uses the team's JWKS endpoint.
 */
export async function verifyAdminAccess(
  token: string | null | undefined,
  config: AccessConfig,
  getKey?: JWTVerifyGetKey,
): Promise<AccessResult> {
  if (!isAccessConfigured(config)) return { ok: false, reason: "not_configured" };
  if (!token) return { ok: false, reason: "missing_token" };

  let email: unknown;
  try {
    const { payload } = await jwtVerify(token, getKey ?? defaultKeys(config.teamDomain!), {
      issuer: `https://${config.teamDomain}`,
      audience: config.audiences,
      algorithms: ["RS256"],
    });
    email = payload.email;
  } catch {
    return { ok: false, reason: "invalid_token" };
  }

  if (typeof email !== "string" || !config.adminEmails.includes(email.toLowerCase())) {
    return typeof email === "string"
      ? { ok: false, reason: "email_not_allowed", email: email.toLowerCase() }
      : { ok: false, reason: "email_not_allowed" };
  }
  return { ok: true, admin: { email: email.toLowerCase() } };
}

export function accessTokenFrom(headers: Headers): string | null {
  return headers.get("cf-access-jwt-assertion");
}
