// Support emails: a link to the request, never the message itself. Same delivery rules as other app
// mail: production sends to everyone; staging and previews only to allow-listed addresses.
import type { Db } from "@/lib/db/types";
import { deliveryFor, emailLayout, type MailEnv } from "@/lib/auth/mail";
import { sendEmail } from "@/lib/email";
import { getContactEmail } from "@/lib/settings/contact";
import type { Notifier } from "./service";

export function supportNotifier(env: MailEnv & { PUBLIC_APP_URL?: string }, core: Db, origin: string): Notifier {
  return async (n) => {
    const contact = await getContactEmail(core);
    const to = n.to === "support" ? contact : (await core.prepare(`SELECT email FROM "user" WHERE id = ?`).bind(n.to.userId).first<{ email: string }>())?.email;
    if (!to || deliveryFor(env, to) !== "send") return;
    const url = `${(env.PUBLIC_APP_URL ?? origin).replace(/\/$/, "")}${n.path}`;
    const html = emailLayout({ heading: n.heading, paragraphs: n.lines, action: { label: "Open the request", url }, footnote: "You get this email because of a UAEGTM support request." });
    const res = await sendEmail({ ...env, EMAIL_SEND_IN_NONPROD: "true" }, { to, subject: n.subject, html, text: `${n.heading}\n\n${n.lines.join("\n")}\n${url}`, replyTo: n.to === "support" ? undefined : contact });
    if (!res.ok) throw new Error("support email failed");
  };
}

/** Upload form fields → files (at most what the service accepts; the service validates bytes). */
export async function formFiles(form: FormData): Promise<{ name: string; bytes: Uint8Array }[]> {
  const out: { name: string; bytes: Uint8Array }[] = [];
  for (const f of form.getAll("files")) if (f instanceof File && f.size > 0) out.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
  return out;
}

/** Headers for opening a support attachment: never executed, never cached publicly. */
export function attachmentHeaders(mime: string, fileName: string): HeadersInit {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return {
    "Content-Type": mime,
    "Content-Disposition": `${mime === "application/pdf" ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  };
}

/** Largest upload request accepted (5 files × 10 MB plus form fields). */
export const MAX_SUPPORT_REQUEST_BYTES = 5 * 10 * 1024 * 1024 + 512 * 1024;
