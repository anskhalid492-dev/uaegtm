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

export const outboxKey = (email: string, kind: "magic" | "invite" = "magic") =>
  kind === "magic" ? `e2e-outbox:${email.trim().toLowerCase()}` : `e2e-outbox:${kind}:${email.trim().toLowerCase()}`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The shared transactional email layout: logo, heading, text, one action, fallback link. Inline styles only. */
export function emailLayout(o: { heading: string; paragraphs: string[]; action: { label: string; url: string }; footnote: string; assetsOrigin?: string }) {
  const u = esc(o.action.url);
  const origin = o.assetsOrigin ?? "https://uaegtm.com";
  return `<!doctype html><html lang="en"><body style="margin:0;background:#F5F7F6;font-family:'IBM Plex Sans',Arial,sans-serif;color:#171717">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F7F6;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFFFF;border:1px solid #E2E6E4">
<tr><td style="padding:24px 32px;border-bottom:1px solid #E2E6E4"><img src="${origin}/brand/lockup-email@2x.png" alt="UAEGTM" height="28" style="display:block;height:28px;width:auto;border:0"></td></tr>
<tr><td style="padding:28px 32px">
<h1 style="margin:0 0 12px;font-size:20px;line-height:28px;font-weight:600">${esc(o.heading)}</h1>
${o.paragraphs.map((p) => `<p style="margin:0 0 16px;font-size:15px;line-height:22px">${esc(p)}</p>`).join("")}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:8px"><tr><td style="background:#00843D;border-radius:4px"><a href="${u}" style="display:inline-block;padding:12px 20px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none">${esc(o.action.label)}</a></td></tr></table>
<p style="margin:24px 0 0;font-size:13px;line-height:20px;color:#5A615E">If the button doesn't work, copy this address into your browser:<br><a href="${u}" style="color:#006B31;word-break:break-all">${u}</a></p>
<p style="margin:16px 0 0;font-size:13px;line-height:20px;color:#5A615E">${esc(o.footnote)}</p>
</td></tr></table></td></tr></table></body></html>`;
}

/** The magic-link email. */
export function magicLinkMessage(url: string, assetsOrigin = "https://uaegtm.com") {
  const minutes = Math.round(MAGIC_LINK_TTL_SECONDS / 60);
  const html = emailLayout({
    heading: "Your sign-in link",
    paragraphs: [`Use the button below to sign in to UAEGTM. The link works once and expires in ${minutes} minutes.`],
    action: { label: "Sign in to UAEGTM", url },
    footnote: "Didn't ask to sign in? You can ignore this email; nobody can sign in without the link.",
    assetsOrigin,
  });
  const text = `Sign in to UAEGTM\n\nOpen this link to sign in. It works once and expires in ${minutes} minutes:\n${url}\n\nDidn't ask to sign in? You can ignore this email.`;
  return { subject: "Your UAEGTM sign-in link", html, text };
}

/** Invitation emails: to a workspace, or to UAEGTM's private beta. */
export function invitationMessage(o: { url: string; workspaceName: string | null; inviterName: string | null; role: string | null }) {
  const who = o.inviterName?.trim() || "A colleague";
  const workspace = o.workspaceName;
  const heading = workspace ? `Join ${workspace} on UAEGTM` : "You're invited to UAEGTM";
  const lead = workspace ? `${who} invited you to join the ${workspace} workspace on UAEGTM${o.role ? ` as ${o.role === "admin" ? "an admin" : "a member"}` : ""}.` : "You're invited to try UAEGTM, sales and market intelligence for the UAE, during our private beta.";
  const html = emailLayout({
    heading,
    paragraphs: [lead, "Sign in with this email address to accept. The invitation works once and expires in 7 days."],
    action: { label: "Accept invitation", url: o.url },
    footnote: "Not expecting this? You can ignore this email; nothing happens unless you accept.",
  });
  const text = `${heading}\n\n${lead}\nSign in with this email address to accept. The invitation works once and expires in 7 days:\n${o.url}`;
  return { subject: heading, html, text };
}

/** Sends any message under the same rules as sign-in links (production: everyone; elsewhere: allow-list or test outbox). */
export async function deliver(env: MailEnv, kv: OutboxKv | undefined, to: string, msg: { subject: string; html: string; text: string; replyTo?: string }, url: string, e2e = false, kind: "magic" | "invite" = "magic"): Promise<"sent" | "skipped"> {
  const how = deliveryFor(env, to, e2e);
  if (how === "skip") {
    console.log("email not sent: recipient not allowed outside production", { kind });
    return "skipped";
  }
  if (how === "outbox") {
    if (kv) await kv.put(outboxKey(to, kind), url, { expirationTtl: 600 });
    return "sent";
  }
  const res = await sendEmail({ ...env, EMAIL_SEND_IN_NONPROD: "true" }, { to, ...msg });
  if (!res.ok) {
    console.error("email failed", { kind, error: res.error });
    throw new Error("We couldn't send the email. Try again in a moment.");
  }
  return "sent";
}

export async function deliverMagicLink(env: MailEnv, kv: OutboxKv | undefined, to: string, url: string, e2e = false, replyTo?: string): Promise<void> {
  await deliver(env, kv, to, { ...magicLinkMessage(url), replyTo }, url, e2e, "magic");
}
