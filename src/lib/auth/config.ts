// Which settings customer auth needs per environment. Missing ones disable it (fail closed).
import { isProduction } from "@/lib/app-env";

export type AuthEnv = {
  APP_ENV?: string;
  PUBLIC_APP_URL?: string;
  BETTER_AUTH_SECRET?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  /** Local end-to-end tests only; see e2eLocal(). Never set in a deployed environment. */
  E2E_MODE?: string;
};

export type AuthConfig =
  | { ok: true; baseURL: string; secret: string; google: { clientId: string; clientSecret: string } | null; turnstile: { siteKey: string; secret: string }; production: boolean; e2e: boolean }
  | { ok: false; missing: string[] };

/** `requestOrigin` is used only where no PUBLIC_APP_URL is configured (development previews). */
export function authConfig(env: AuthEnv, requestOrigin?: string): AuthConfig {
  const missing: string[] = [];
  const secret = env.BETTER_AUTH_SECRET?.trim() ?? "";
  if (secret.length < 32) missing.push("BETTER_AUTH_SECRET (secret, at least 32 characters)");
  if (!env.TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET_KEY) missing.push("TURNSTILE_SITE_KEY / TURNSTILE_SECRET_KEY");
  const production = isProduction(env);
  const baseURL = (env.PUBLIC_APP_URL ?? (production ? "" : requestOrigin ?? "")).replace(/\/$/, "");
  if (!/^https?:\/\/[^/]+$/.test(baseURL)) missing.push("PUBLIC_APP_URL");
  else if (production && !baseURL.startsWith("https://")) missing.push("PUBLIC_APP_URL (https in production)");
  if (missing.length) return { ok: false, missing };
  const google =
    env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim()
      ? { clientId: env.GOOGLE_CLIENT_ID.trim(), clientSecret: env.GOOGLE_CLIENT_SECRET.trim() }
      : null;
  return { ok: true, baseURL, secret, google, turnstile: { siteKey: env.TURNSTILE_SITE_KEY!, secret: env.TURNSTILE_SECRET_KEY! }, production, e2e: e2eLocal(env, baseURL) };
}

/**
 * Local end-to-end test mode: skips Turnstile and puts sign-in links in a KV outbox instead of
 * emailing them (the sandbox can reach neither service). Needs all three: E2E_MODE="local", a
 * non-production APP_ENV and an http://localhost (or http://app.localhost, for the separate-address
 * tests) app URL, so it can't switch on in a deployment.
 */
export function e2eLocal(env: { APP_ENV?: string; E2E_MODE?: string }, baseURL: string): boolean {
  return !isProduction(env) && env.E2E_MODE === "local" && /^http:\/\/(app\.)?localhost:\d+$/.test(baseURL);
}
