// Customer authentication (C-38, ADR-0005): Better Auth on the core D1.
// One options builder used by the Worker (D1) and by tests (node:sqlite), so the
// tested configuration is the deployed one. Admin sign-in is separate (C-29).

import type { BetterAuthOptions } from "better-auth";
import { captcha, magicLink } from "better-auth/plugins";

export const MAGIC_LINK_TTL_SECONDS = 15 * 60;
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
export const SESSION_REFRESH_SECONDS = 24 * 60 * 60;
export const COOKIE_PREFIX = "uaegtm";
export const TURNSTILE_ACTION = "customer-sign-in";
/** Better Auth endpoints that need a Turnstile token (sent as `x-captcha-response`). */
export const CAPTCHA_ENDPOINTS = ["/sign-in/magic-link", "/sign-in/social"];

export type MagicLinkMail = { email: string; url: string };

export type AuthDeps = {
  /** D1 binding in the Worker; node:sqlite DatabaseSync in tests. */
  database: BetterAuthOptions["database"];
  baseURL: string;
  secret: string;
  production: boolean;
  /** Local end-to-end test mode (config.ts e2eLocal): no Turnstile. */
  e2e?: boolean;
  google?: { clientId: string; clientSecret: string } | null;
  turnstileSecret: string;
  sendMagicLink: (mail: MagicLinkMail) => Promise<void>;
  /** Runs work after the response (ctx.waitUntil in the Worker). */
  waitUntil?: (p: Promise<unknown>) => void;
};

export function authOptions(d: AuthDeps): BetterAuthOptions {
  return {
    appName: "UAEGTM",
    baseURL: d.baseURL,
    basePath: "/api/auth",
    secret: d.secret,
    database: d.database,
    trustedOrigins: [d.baseURL],
    emailAndPassword: { enabled: false },
    session: {
      expiresIn: SESSION_TTL_SECONDS,
      updateAge: SESSION_REFRESH_SECONDS,
    },
    account: {
      // We never call Google on the customer's behalf; any tokens Google returns are encrypted at rest.
      encryptOAuthTokens: true,
      // Google and magic link on the same verified address are one account; nothing else links.
      accountLinking: { enabled: true, trustedProviders: ["google"], allowDifferentEmails: false },
    },
    socialProviders: d.google
      ? {
          google: {
            clientId: d.google.clientId,
            clientSecret: d.google.clientSecret,
            // Default scopes are exactly openid, email, profile (asserted in flow.test.ts); no extra access.
            prompt: "select_account",
          },
        }
      : {},
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 60,
      customRules: {
        "/sign-in/magic-link": { window: 300, max: 5 },
        "/magic-link/verify": { window: 60, max: 10 },
        "/sign-in/social": { window: 60, max: 10 },
      },
    },
    advanced: {
      // Explicit, never inferred: Better Auth turns these checks off when NODE_ENV=test.
      // Rejects requests from other sites and redirects (callbackURL) to other domains.
      disableOriginCheck: false,
      disableCSRFCheck: false,
      cookiePrefix: COOKIE_PREFIX,
      useSecureCookies: true,
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
      ...(d.waitUntil ? { backgroundTasks: { handler: d.waitUntil } } : {}),
    },
    plugins: [
      magicLink({
        expiresIn: MAGIC_LINK_TTL_SECONDS,
        allowedAttempts: 1,
        storeToken: "hashed",
        sendMagicLink: async ({ email, url }) => d.sendMagicLink({ email, url }),
      }),
      ...(d.e2e
        ? []
        : [
            captcha({
              provider: "cloudflare-turnstile",
              secretKey: d.turnstileSecret,
              endpoints: CAPTCHA_ENDPOINTS,
              // Production uses real Turnstile keys, which report the action and hostname. Staging and
              // previews use Cloudflare's test keys, whose answers have no action and say "example.com",
              // so both checks apply in production only (developers.cloudflare.com/turnstile/troubleshooting/testing/).
              ...(d.production ? { expectedAction: TURNSTILE_ACTION, allowedHostnames: ["uaegtm.com", "www.uaegtm.com"] } : {}),
            }),
          ]),
    ],
  };
}
