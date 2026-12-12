// Transactional email via Resend (no Cloudflare equivalent for outbound email
// to arbitrary inboxes). Domain: send.uaegtm.com, region eu-west-1.
// API key lives only in the Worker secret RESEND_API_KEY.
//
// Outside production, emails are NOT sent (they are logged as skipped) unless
// EMAIL_SEND_IN_NONPROD="true" is set for that environment. This prevents
// staging/dev from emailing real people.

import { isProduction } from "./app-env";

export const EMAIL_FROM = "UAE GTM <noreply@send.uaegtm.com>";

export type SendEmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
};

export type EmailEnv = {
  APP_ENV?: string;
  RESEND_API_KEY?: string;
  EMAIL_SEND_IN_NONPROD?: string;
};

export type SendEmailResult =
  | { ok: true; id: string }
  | { ok: true; skipped: true; reason: string }
  | { ok: false; error: string };

export async function sendEmail(env: EmailEnv, input: SendEmailInput): Promise<SendEmailResult> {
  if (!isProduction(env) && env.EMAIL_SEND_IN_NONPROD !== "true") {
    console.log("email skipped (non-production)", { subject: input.subject });
    return { ok: true, skipped: true, reason: "non-production environment" };
  }
  if (!env.RESEND_API_KEY) return { ok: false, error: "RESEND_API_KEY not set" };

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
      reply_to: input.replyTo,
    }),
  });

  const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok || !data.id) {
    return { ok: false, error: data.message ?? `HTTP ${res.status}` };
  }
  return { ok: true, id: data.id };
}
