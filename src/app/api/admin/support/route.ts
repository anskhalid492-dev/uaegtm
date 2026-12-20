// Admin → Support: reply, add an internal note (with files), or change status, priority or assignee.
// Every admin API checks access itself; state changes must be same-origin (requireAdminApi). Audited.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { MailEnv } from "@/lib/auth/mail";
import { requireAdminApi } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { json } from "@/lib/http";
import { formFiles, MAX_SUPPORT_REQUEST_BYTES, supportNotifier } from "@/lib/support/notify";
import { adminReply, adminUpdateTicket, type FilePort } from "@/lib/support/service";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  if (Number(request.headers.get("content-length") ?? "0") > MAX_SUPPORT_REQUEST_BYTES) return json({ error: "Attach at most 5 files of up to 10 MB each." }, 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Couldn't read the request." }, 400);
  }
  const core = await getCoreDb();
  const { env } = await getCloudflareContext({ async: true });
  const bucket = (env as unknown as { FILES: R2Bucket }).FILES;
  const files: FilePort = { put: async (k, b, mime) => void (await bucket.put(k, b, { httpMetadata: { contentType: mime } })), remove: (k) => bucket.delete(k) };
  const notify = supportNotifier(env as unknown as MailEnv & { PUBLIC_APP_URL?: string }, core, new URL(request.url).origin);
  const str = (k: string) => (typeof form.get(k) === "string" ? String(form.get(k)) : undefined);
  const ticketId = str("ticketId") ?? "";
  const op = form.get("op");
  try {
    if (op === "reply" || op === "note") {
      const r = await adminReply({ core, files, notify }, a.email, ticketId, { body: str("body"), internal: op === "note", status: str("status") }, await formFiles(form));
      return r.ok ? json({ ok: true }) : json({ error: r.error }, r.status);
    }
    if (op === "update") {
      const r = await adminUpdateTicket(core, a.email, ticketId, { status: str("status"), priority: str("priority"), assignee: str("assignee") });
      return r.ok ? json({ ok: true }) : json({ error: r.error }, r.status);
    }
  } catch {
    console.error("admin support action failed", { op: String(op) });
    return json({ error: "We couldn't save that. Try again." }, 500);
  }
  return json({ error: "Unknown action." }, 400);
}
