// Website contact and privacy request forms (C-138). Same-origin JSON, validated on the server, Turnstile,
// an hourly cap per visitor, then one email to the official contact address (Reply-To = the sender).
// Nothing is stored. Success is reported only when Resend accepted the email.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isSameOrigin } from "@/lib/admin/auth/verify";
import { isProduction } from "@/lib/app-env";
import type { Db } from "@/lib/db/types";
import { sendEmail, type EmailEnv } from "@/lib/email";
import { turnstileHostnames } from "@/lib/hosts";
import { clientIp, json, readJson } from "@/lib/http";
import { composeEmail, validate } from "@/lib/legal/contact";
import { DEFAULT_CONTACT_EMAIL, getContactEmail } from "@/lib/settings/contact";
import { verifyTurnstile } from "@/lib/turnstile";

type KV = { get(k: string): Promise<string | null>; put(k: string, v: string, o?: { expirationTtl?: number }): Promise<void> };
type Env = EmailEnv & { DB?: Db; KV?: KV; TURNSTILE_SECRET_KEY?: string; PUBLIC_SITE_URL?: string };
const HOURLY = 5;

export async function POST(request: Request) {
  if (!isSameOrigin(request.headers)) return json({ error: "forbidden" }, 403);
  const b = (await readJson(request, 16_384)) as Record<string, unknown> | undefined;
  if (!b || typeof b !== "object") return json({ error: "invalid", errors: [{ field: "form", error: "Something was missing from the form. Reload the page and try again." }] }, 400);
  const v = validate(b);
  if (!v.ok) return json({ error: "invalid", errors: v.errors }, 400);

  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as Env;
  const to = e.DB ? await getContactEmail(e.DB) : DEFAULT_CONTACT_EMAIL;
  // Outside production nothing is sent (email.ts): say so plainly instead of pretending.
  if (!isProduction(e) && e.EMAIL_SEND_IN_NONPROD !== "true") return json({ error: "unavailable", contact: to }, 503);

  const ip = clientIp(request) ?? "unknown";
  if (e.KV) {
    const key = `contact:${ip}:${new Date().toISOString().slice(0, 13)}`;
    const n = Number((await e.KV.get(key)) ?? 0) || 0;
    if (n >= HOURLY) return json({ error: "rate_limited", contact: to }, 429);
    await e.KV.put(key, String(n + 1), { expirationTtl: 3700 });
  }
  const human = await verifyTurnstile(typeof b.turnstile === "string" ? b.turnstile.slice(0, 4096) : null, e.TURNSTILE_SECRET_KEY, ip, turnstileHostnames(e.PUBLIC_SITE_URL));
  if (!human.ok) return json({ error: "captcha" }, 400);

  const mail = composeEmail(v.m);
  const sent = await sendEmail(e, { to, subject: mail.subject, text: mail.text, html: mail.html, replyTo: v.m.email });
  if (!sent.ok || "skipped" in sent) {
    console.error("contact form email failed", { form: v.m.form });
    return json({ error: "send_failed", contact: to }, 502);
  }
  return json({ ok: true });
}
