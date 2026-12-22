// Customer authentication (C-38, ADR-0005): Better Auth on the core D1.
// One options builder used by the Worker (D1) and by tests (node:sqlite), so the
// tested configuration is the deployed one. Admin sign-in is separate (C-29).

import type { BetterAuthOptions } from "better-auth";
import { captcha, magicLink } from "better-auth/plugins";
import { turnstileHostnames } from "@/lib/hosts";
import { emailAllowed, type LaunchControls } from "@/lib/launch/controls";

export const MAGIC_LINK_TTL_SECONDS = 15 * 60;
export const SESSION_TTL_SECONDS = 30 * 24 * 60 * 60;
export const SESSION_REFRESH_SECONDS = 24 * 60 * 60;
export const COOKIE_PREFIX = "uaegtm";
export const TURNSTILE_ACTION = "customer-sign-in";
/** Better Auth endpoints that need a Turnstile token (sent as `x-captcha-response`). */
export const CAPTCHA_ENDPOINTS = ["/sign-in/magic-link", "/sign-in/social"];

export type MagicLinkMail = { email: string; url: string };

/** Launch controls (C-39) as seen by Better Auth; enforced inside the library, not only at the route. */
export type AuthGate = {
  controls: () => Promise<LaunchControls>;
  hasAccess: (email: string) => Promise<boolean>;
  emailOfUser: (userId: string) => Promise<string | null>;
};

const DENIED = { error: "access_denied", errorDescription: "This account can't sign in right now." };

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
  gate: AuthGate;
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
      // One account per verified address: Google joins an existing account only when Google says the
      // address is verified AND our account's address is verified (every magic-link account is).
      // No provider is trusted blindly; different addresses never link.
      accountLinking: { enabled: true, trustedProviders: [], requireLocalEmailVerified: true, allowDifferentEmails: false, disableImplicitLinking: false },
    },
    user: {
      // Runs before create-user, link-account and OAuth sign-in, for every method.
      validateUserInfo: async ({ user, source }) => {
        const c = await d.gate.controls();
        if (source.method === "oauth" && !c.googleSignIn) return DENIED;
        // Only addresses Google itself has verified, for new accounts as well as linking.
        if (source.method === "oauth" && user.emailVerified !== true) return { error: "email_not_verified", errorDescription: "Google hasn't verified this email address." };
        if (source.method === "magic-link" && !c.magicLinkSignIn) return DENIED;
        const email = typeof user.email === "string" ? user.email : "";
        const allowed = emailAllowed(c, { exists: source.action !== "create-user", hasAccess: email ? await d.gate.hasAccess(email) : false });
        return allowed ? undefined : DENIED;
      },
    },
    databaseHooks: {
      session: {
        create: {
          // Every new session, including returning magic-link sign-ins that validateUserInfo doesn't see.
          before: async (session) => {
            const c = await d.gate.controls();
            const email = await d.gate.emailOfUser(String(session.userId));
            if (!email || !emailAllowed(c, { exists: true, hasAccess: await d.gate.hasAccess(email) })) return false;
          },
        },
      },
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
        // 10 per 5 min per IP: tight against abuse, while a whole office behind one address can still sign in.
        "/sign-in/magic-link": { window: 300, max: 10 },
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
              ...(d.production ? { expectedAction: TURNSTILE_ACTION, allowedHostnames: turnstileHostnames(d.baseURL) } : {}),
            }),
          ]),
    ],
  };
}
