// Decides who (if anyone) is the admin for a request, in either sign-in mode.
// Pure function of env + headers, so it's unit-tested without a Worker.

import { accessConfigFromEnv, accessTokenFrom, verifyAdminAccess, type AccessResult } from "../access";
import { authMode, missingPasswordSecrets, passwordConfigFromEnv, passwordModeEmail, type AdminAuthEnv } from "./config";
import { credentialVersion, readCookie, SESSION_COOKIE, verifySession } from "./session";

export async function resolveAdmin(env: AdminAuthEnv, headers: Headers, nowMs = Date.now()): Promise<AccessResult> {
  if (authMode(env) === "access") {
    return verifyAdminAccess(accessTokenFrom(headers), accessConfigFromEnv(env));
  }

  const config = passwordConfigFromEnv(env);
  if (!config) {
    return passwordModeEmail(env)
      ? { ok: false, reason: "setup_required", missing: missingPasswordSecrets(env) }
      : { ok: false, reason: "not_configured" };
  }

  const session = await verifySession(
    readCookie(headers.get("cookie"), SESSION_COOKIE),
    config.sessionSecret,
    Math.floor(nowMs / 1000),
    await credentialVersion(config.passwordHash, config.totpSecret),
  );
  if (!session || session.sub !== config.email) return { ok: false, reason: "signed_out" };
  return { ok: true, admin: { email: session.sub } };
}

/**
 * Blocks cross-site form posts: a state-changing request must come from this
 * same host. (The session cookie is SameSite=Strict too; this is a second layer.)
 */
export function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get("origin");
  const host = headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
