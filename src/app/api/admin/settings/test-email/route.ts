import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { auditStatement } from "@/lib/audit/log";
import { getCoreDb } from "@/lib/db/core";
import { sendEmail, type EmailEnv } from "@/lib/email";
import { clientIp, json } from "@/lib/http";
import { getContactEmail } from "@/lib/settings/contact";

export const dynamic = "force-dynamic";

// Sends one test email to the signed-in admin, from the normal sending address with Reply-To set to
// the contact email, so outbound delivery and replies can be checked end to end.
export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { env } = await getCloudflareContext({ async: true });
  const core = await getCoreDb();
  const replyTo = await getContactEmail(core);
  const r = await sendEmail(env as unknown as EmailEnv, {
    to: auth.email,
    subject: "UAEGTM test email",
    text: `This is a test from Admin → General settings.\n\nReply to this email: your reply should go to ${replyTo} and arrive in the inbox that address forwards to.`,
    html: `<p>This is a test from Admin → General settings.</p><p>Reply to this email: your reply should go to <strong>${replyTo}</strong> and arrive in the inbox that address forwards to.</p>`,
    replyTo,
  });
  await auditStatement(core, { actor: auth.email, action: "settings.test_email_sent", targetType: "settings", targetId: "contact_email", ip: clientIp(request), detail: { result: r.ok ? ("skipped" in r ? "skipped" : "sent") : "failed" } }).run();
  if (!r.ok) return json({ error: `Sending failed: ${r.error}` }, 502);
  if ("skipped" in r) return json({ result: "skipped", message: "Not sent: emails are only sent in production." });
  return json({ result: "sent", message: `Sent to ${auth.email}. Reply-To is ${replyTo}.` });
}
