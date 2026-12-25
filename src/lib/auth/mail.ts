// Magic-link email: content and who may receive it in each environment (C-38).
import { isProduction } from "@/lib/app-env";
import type { Db } from "@/lib/db/types";
import type { EmailEnv } from "@/lib/email";
import type { Vars } from "@/lib/email/render";
import { sendSystem, type SystemEnv } from "@/lib/email/send";
import { INVITATION_TTL_MS } from "@/lib/workspaces/invitations";
import { MAGIC_LINK_TTL_SECONDS } from "./options";

export type MailEnv = EmailEnv & {
  ADMIN_EMAILS?: string;
  /** Staging/previews only: extra comma-separated test addresses. A Worker Secret, so addresses stay out of the repo. */
  EMAIL_TEST_RECIPIENTS?: string;
};

/** Minimal KV surface used for the local test outbox. */
export type OutboxKv = { put(key: string, value: string, opts?: { expirationTtl?: number }): Promise<void> };

export type Delivery = "send" | "outbox" | "skip";

/**
 * Production emails everyone. Staging and previews email only ADMIN_EMAILS and
 * EMAIL_TEST_RECIPIENTS, so testing never reaches real people. In local end-to-end test mode (config.ts e2eLocal) the link goes to a KV
 * outbox instead; that mode can't be on in production.
 */
export function deliveryFor(env: MailEnv, to: string, e2e = false): Delivery {
  if (isProduction(env)) return "send";
  if (e2e) return "outbox";
  const allowed = `${env.ADMIN_EMAILS ?? ""},${env.EMAIL_TEST_RECIPIENTS ?? ""}`.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return allowed.includes(to.trim().toLowerCase()) ? "send" : "skip";
}

export const outboxKey = (email: string, kind: "magic" | "invite" = "magic") =>
  kind === "magic" ? `e2e-outbox:${email.trim().toLowerCase()}` : `e2e-outbox:${kind}:${email.trim().toLowerCase()}`;

/**
 * Sends a sign-in or invitation email through the system email service (C-140), under the same rules as
 * before: production emails everyone, staging and previews only allow-listed addresses, and local end-to-end
 * runs put the link in a KV outbox instead. A failure is an error, so the person can try again.
 */
export async function deliverSystem(
  core: Db, env: MailEnv & SystemEnv, kv: OutboxKv | undefined, to: string, templateId: string, vars: Vars,
  o: { url: string; e2e?: boolean; kind?: "magic" | "invite"; replyTo?: string },
): Promise<"sent" | "skipped"> {
  if (deliveryFor(env, to, o.e2e) === "outbox") {
    if (kv) await kv.put(outboxKey(to, o.kind ?? "magic"), o.url, { expirationTtl: 600 });
    return "sent";
  }
  const r = await sendSystem({ core, env }, templateId, to, vars, { replyTo: o.replyTo });
  if (r === "failed") throw new Error("We couldn't send the email. Try again in a moment.");
  return r === "sent" ? "sent" : "skipped";
}

export async function deliverMagicLink(core: Db, env: MailEnv, kv: OutboxKv | undefined, to: string, url: string, e2e = false, replyTo?: string): Promise<void> {
  await deliverSystem(core, env, kv, to, "auth.magic_link", { login_url: url, expires_minutes: Math.round(MAGIC_LINK_TTL_SECONDS / 60) }, { url, e2e, kind: "magic", replyTo });
}

/** Days an invitation stays open, from the invitation rules themselves. */
export const INVITATION_DAYS = Math.round(INVITATION_TTL_MS / 86_400_000);
