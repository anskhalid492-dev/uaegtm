// Which admin sign-in an environment uses, and whether it's fully set up.
//
//   ADMIN_AUTH_MODE = "access"   → Cloudflare Access (staging, previews)
//   ADMIN_AUTH_MODE = "password" → password + authenticator code (production)
//
// Password mode needs exactly one admin email (ADMIN_EMAILS) and three Worker
// secrets. Anything missing or malformed = not configured = admin locked.

import { accessConfigFromEnv, type AccessEnv } from "../access";
import { parsePasswordHash } from "./password";
import { MIN_SESSION_SECRET_LENGTH } from "./session";
import { isValidTotpSecret } from "./totp";

export type AdminAuthMode = "access" | "password";

export type AdminAuthEnv = AccessEnv & {
  ADMIN_AUTH_MODE?: string;
  ADMIN_PASSWORD_HASH?: string;
  ADMIN_TOTP_SECRET?: string;
  ADMIN_SESSION_SECRET?: string;
};

export type PasswordConfig = {
  email: string;
  passwordHash: string;
  totpSecret: string;
  sessionSecret: string;
};

export const PASSWORD_SECRETS = ["ADMIN_PASSWORD_HASH", "ADMIN_TOTP_SECRET", "ADMIN_SESSION_SECRET"] as const;

export function authMode(env: AdminAuthEnv): AdminAuthMode {
  return env.ADMIN_AUTH_MODE?.trim() === "password" ? "password" : "access";
}

/** Single admin email for password mode, or null if ADMIN_EMAILS isn't exactly one address. */
export function passwordModeEmail(env: AdminAuthEnv): string | null {
  const emails = accessConfigFromEnv(env).adminEmails;
  return emails.length === 1 ? emails[0] : null;
}

/** Names of the secrets that are missing or malformed. Empty = ready. */
// Note: a missing secret and a malformed one are reported the same way.
export function missingPasswordSecrets(env: AdminAuthEnv): string[] {
  const missing: string[] = [];
  if (!parsePasswordHash(env.ADMIN_PASSWORD_HASH)) missing.push("ADMIN_PASSWORD_HASH");
  if (!isValidTotpSecret(env.ADMIN_TOTP_SECRET?.trim())) missing.push("ADMIN_TOTP_SECRET");
  if ((env.ADMIN_SESSION_SECRET?.trim().length ?? 0) < MIN_SESSION_SECRET_LENGTH) missing.push("ADMIN_SESSION_SECRET");
  return missing;
}

export function passwordConfigFromEnv(env: AdminAuthEnv): PasswordConfig | null {
  const email = passwordModeEmail(env);
  if (authMode(env) !== "password" || !email || missingPasswordSecrets(env).length > 0) return null;
  return {
    email,
    passwordHash: env.ADMIN_PASSWORD_HASH!.trim(),
    totpSecret: env.ADMIN_TOTP_SECRET!.trim(),
    sessionSecret: env.ADMIN_SESSION_SECRET!.trim(),
  };
}
