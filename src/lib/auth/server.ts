// Server-only: a Better Auth instance for the current request (D1 bindings exist only per request).
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { betterAuth } from "better-auth";
import { authConfig, type AuthEnv } from "./config";
import { deliverMagicLink, type MailEnv, type OutboxKv } from "./mail";
import type { Db } from "@/lib/db/types";
import { dbGate } from "@/lib/launch/gate";
import { getContactEmail } from "@/lib/settings/contact";
import { authOptions } from "./options";

type Env = AuthEnv & MailEnv & { DB: D1Database; KV?: OutboxKv };

export async function getAuthEnv() {
  const { env, ctx } = await getCloudflareContext({ async: true });
  return { env: env as unknown as Env, ctx };
}

/** Returns null when customer auth isn't configured in this environment. */
export async function getAuth(requestOrigin?: string) {
  const { env, ctx } = await getAuthEnv();
  const cfg = authConfig(env, requestOrigin);
  if (!cfg.ok) return null;
  return betterAuth(
    authOptions({
      database: env.DB,
      baseURL: cfg.baseURL,
      secret: cfg.secret,
      production: cfg.production,
      e2e: cfg.e2e,
      google: cfg.google,
      turnstileSecret: cfg.turnstile.secret,
      sendMagicLink: async ({ email, url }) => deliverMagicLink(env.DB as unknown as Db, env, env.KV, email, url, cfg.e2e, await getContactEmail(env.DB as unknown as Db)),
      waitUntil: (p) => ctx.waitUntil(p),
      gate: dbGate(env.DB as unknown as Db, env),
    }),
  );
}

export type Auth = NonNullable<Awaited<ReturnType<typeof getAuth>>>;
