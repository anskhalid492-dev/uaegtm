// Transactional email via Resend (no Cloudflare equivalent for outbound email
// to arbitrary inboxes). Domain: send.uaegtm.com, region eu-west-1.
// API key lives only in the Worker secret RESEND_API_KEY.

export const EMAIL_FROM = "UAE GTM <noreply@send.uaegtm.com>";

export type SendEmailInput = {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
};

export async function sendEmail(
  apiKey: string | undefined,
  input: SendEmailInput,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY not set" };

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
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

  const data = (await res.json().catch(() => ({}))) as {
    id?: string;
    message?: string;
  };
  if (!res.ok || !data.id) {
    return { ok: false, error: data.message ?? `HTTP ${res.status}` };
  }
  return { ok: true, id: data.id };
}
