// Magic-link email: content and who may receive it in each environment (C-38).
import { isProduction } from "@/lib/app-env";
import { sendEmail, type EmailEnv } from "@/lib/email";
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

export const outboxKey = (email: string) => `e2e-outbox:${email.trim().toLowerCase()}`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The email itself: logo, one action, plain-text twin. Inline styles only (email clients). */
export function magicLinkMessage(url: string, assetsOrigin = "https://uaegtm.com") {
  const minutes = Math.round(MAGIC_LINK_TTL_SECONDS / 60);
  const u = esc(url);
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#F5F7F6;font-family:'IBM Plex Sans',Arial,sans-serif;color:#171717">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F7F6;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border:1px solid #E2E6E4">
<tr><td style="padding:24px 32px;border-bottom:1px solid #E2E6E4"><img src="${assetsOrigin}/brand/lockup-email@2x.png" alt="UAEGTM" height="28" style="display:block;height:28px;width:auto;border:0"></td></tr>
<tr><td style="padding:28px 32px">
<h1 style="margin:0 0 12px;font-size:20px;line-height:28px;font-weight:600">Your sign-in link</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:22px">Use the button below to sign in to UAEGTM. The link works once and expires in ${minutes} minutes.</p>
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#00843D;border-radius:4px"><a href="${u}" style="display:inline-block;padding:12px 20px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none">Sign in to UAEGTM</a></td></tr></table>
<p style="margin:24px 0 0;font-size:13px;line-height:20px;color:#5A615E">If the button doesn't work, copy this address into your browser:<br><a href="${u}" style="color:#006B31;word-break:break-all">${u}</a></p>
<p style="margin:16px 0 0;font-size:13px;line-height:20px;color:#5A615E">Didn't ask to sign in? You can ignore this email; nobody can sign in without the link.</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = `Sign in to UAEGTM\n\nOpen this link to sign in. It works once and expires in ${minutes} minutes:\n${url}\n\nDidn't ask to sign in? You can ignore this email.`;
  return { subject: "Your UAEGTM sign-in link", html, text };
}

export async function deliverMagicLink(env: MailEnv, kv: OutboxKv | undefined, to: string, url: string, e2e = false): Promise<void> {
  const how = deliveryFor(env, to, e2e);
  if (how === "skip") {
    console.log("magic link not sent: recipient not allowed outside production");
    return;
  }
  if (how === "outbox") {
    if (kv) await kv.put(outboxKey(to), url, { expirationTtl: 600 });
    return;
  }
  const msg = magicLinkMessage(url);
  // Outside production sendEmail skips unless forced; deliveryFor already limited it to admins.
  const res = await sendEmail({ ...env, EMAIL_SEND_IN_NONPROD: "true" }, { to, ...msg });
  if (!res.ok) {
    console.error("magic link email failed", { error: res.error });
    throw new Error("We couldn't send the email. Try again in a moment.");
  }
}
