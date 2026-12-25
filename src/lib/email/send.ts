// The one way UAEGTM sends a system email (C-140). Called from backend events only (never from a browser
// button). It loads the published content, skips switched-off optional emails, checks every required
// variable, applies the environment's recipient rules, claims the event's dedupe key so a replay never sends
// twice, retries transient provider failures and logs the outcome. Nothing a recipient could misuse (links,
// tokens, bodies) is logged: only the template, a masked address and the provider's message id.
import { deliveryFor, type MailEnv } from "@/lib/auth/mail";
import { nowIso, type Db } from "@/lib/db/types";
import { sendEmail, type SendEmailInput, type SendEmailResult } from "@/lib/email";
import { DEFAULT_CONTACT_EMAIL, getContactEmail } from "@/lib/settings/contact";
import { MissingVariables, render, type Ctx, type Vars } from "./render";
import type { Content } from "./templates";
import { loadTemplate } from "./store";

export type SystemEnv = MailEnv & { PUBLIC_SITE_URL?: string; PUBLIC_APP_URL?: string; PUBLIC_ADMIN_URL?: string };
export type SystemDeps = { core: Db; env: SystemEnv; send?: (env: SystemEnv, input: SendEmailInput) => Promise<SendEmailResult>; sleep?: (ms: number) => Promise<void> };
export type Outcome = "sent" | "skipped" | "disabled" | "duplicate" | "failed";
/** test: an admin test send (sample values, any content being edited, no dedupe). */
export type Options = { dedupeKey?: string; workspaceId?: string | null; replyTo?: string; test?: boolean; content?: Content };

export const mask = (email: string) => {
  const [user, domain] = email.trim().toLowerCase().split("@");
  return domain ? `${user.slice(0, 1)}***@${domain}` : "***";
};

export async function emailContext(core: Db, env: SystemEnv): Promise<Ctx> {
  const siteUrl = (env.PUBLIC_SITE_URL ?? "https://uaegtm.com").replace(/\/$/, "");
  return { siteUrl, appUrl: (env.PUBLIC_APP_URL ?? siteUrl).replace(/\/$/, ""), contactEmail: await getContactEmail(core).catch(() => DEFAULT_CONTACT_EMAIL) };
}

const rid = () => `eml_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
/** Provider errors worth another try: rate limits, server errors and network failures. */
const transient = (e: string) => /HTTP (429|5\d\d)|fetch|network|timeout/i.test(e);

async function log(core: Db, row: { id: string; template: string; key: string | null; to: string; ws: string | null; status: string; reason?: string | null; test: boolean }) {
  try {
    const r = await core
      .prepare("INSERT INTO email_log (id, template_id, dedupe_key, recipient, workspace_id, status, reason, test, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (dedupe_key) DO NOTHING")
      .bind(row.id, row.template, row.key, mask(row.to), row.ws, row.status, row.reason?.slice(0, 200) ?? null, row.test ? 1 : 0, nowIso())
      .run();
    return (r.meta.changes ?? 0) > 0;
  } catch {
    return true; // logging never stops an email
  }
}
const finish = (core: Db, id: string, status: Outcome, attempts: number, providerId: string | null, reason: string | null) =>
  // A failed send gives its dedupe key back, so the event can try again later.
  core.prepare("UPDATE email_log SET status = ?, attempts = ?, provider_id = ?, reason = ?, sent_at = CASE WHEN ? = 'sent' THEN ? ELSE sent_at END, dedupe_key = CASE WHEN ? = 'failed' THEN NULL ELSE dedupe_key END WHERE id = ?").bind(status, attempts, providerId, reason?.slice(0, 200) ?? null, status, nowIso(), status, id).run().catch(() => undefined);

export async function sendSystem(d: SystemDeps, templateId: string, to: string, vars: Vars, o: Options = {}): Promise<Outcome> {
  const eff = await loadTemplate(d.core, templateId);
  if (!eff) throw new Error(`unknown email template ${templateId}`);
  const id = rid();
  const base = { id, template: templateId, key: o.dedupeKey ?? null, to, ws: o.workspaceId ?? null, test: !!o.test };
  if (!eff.enabled && !o.test) {
    await log(d.core, { ...base, status: "disabled" });
    return "disabled";
  }
  let msg;
  try {
    msg = render(eff.template, o.test && o.content ? o.content : eff.content, vars, await emailContext(d.core, d.env));
    if (o.test) msg.subject = `[Test] ${msg.subject}`;
  } catch (e) {
    if (!(e instanceof MissingVariables)) throw e;
    // Never send a message with holes in it.
    await log(d.core, { ...base, key: null, status: "failed", reason: e.message });
    console.error("system email not sent: missing variables", { template: templateId, missing: e.keys });
    return "failed";
  }
  if (deliveryFor(d.env, to) === "skip") {
    await log(d.core, { ...base, key: null, status: "skipped", reason: "Recipient not on this environment's test list" });
    return "skipped";
  }
  if (!(await log(d.core, { ...base, status: "sending" }))) return "duplicate";

  const send = d.send ?? sendEmail;
  const sleep = d.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  let attempts = 0;
  let last = "";
  while (attempts < 3) {
    attempts++;
    const res = await send({ ...d.env, EMAIL_SEND_IN_NONPROD: "true" }, { to, subject: msg.subject, html: msg.html, text: msg.text, replyTo: o.replyTo }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? `network: ${e.message}` : "network" }));
    if (res.ok && !("skipped" in res)) {
      await finish(d.core, id, "sent", attempts, res.id ?? null, null);
      return "sent";
    }
    last = res.ok ? "skipped" : res.error;
    if (res.ok || !transient(last)) break;
    await sleep(400 * attempts);
  }
  await finish(d.core, id, "failed", attempts, null, last);
  console.error("system email failed", { template: templateId, attempts });
  return "failed";
}
