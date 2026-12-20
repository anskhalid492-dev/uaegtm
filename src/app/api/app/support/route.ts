// Customer support requests: open, reply (with files) and resolve/reopen. Same-origin, signed in,
// launch controls; membership and visibility are re-checked by the support service on every call.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { json } from "@/lib/http";
import type { MailEnv } from "@/lib/auth/mail";
import { createTicket, customerReply, customerSetStatus, type FilePort } from "@/lib/support/service";
import { formFiles, MAX_SUPPORT_REQUEST_BYTES, supportNotifier } from "@/lib/support/notify";
import { requireCustomerApi } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const c = await requireCustomerApi(request);
  if (!c.ok) return c.response;
  if (Number(request.headers.get("content-length") ?? "0") > MAX_SUPPORT_REQUEST_BYTES) return json({ error: "Attach at most 5 files of up to 10 MB each." }, 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: "Couldn't read the request. Try again." }, 400);
  }
  const { env } = await getCloudflareContext({ async: true });
  const bucket = (env as unknown as { FILES: R2Bucket }).FILES;
  const files: FilePort = { put: async (k, b, mime) => void (await bucket.put(k, b, { httpMetadata: { contentType: mime } })), remove: (k) => bucket.delete(k) };
  const notify = supportNotifier(env as unknown as MailEnv & { PUBLIC_APP_URL?: string }, c.core, new URL(request.url).origin);
  const deps = { core: c.core, files, notify };
  const op = form.get("op");
  const str = (k: string) => (typeof form.get(k) === "string" ? String(form.get(k)) : undefined);
  try {
    if (op === "create") {
      const r = await createTicket(deps, c.actor, { workspaceId: str("workspaceId"), subject: str("subject"), category: str("category"), body: str("body") }, await formFiles(form));
      return r.ok ? json({ ok: true, id: r.id, number: r.number }) : json({ error: r.error }, r.status);
    }
    if (op === "reply") {
      const r = await customerReply(deps, c.actor, str("ticketId"), str("body"), await formFiles(form));
      return r.ok ? json({ ok: true }) : json({ error: r.error }, r.status);
    }
    if (op === "status") {
      const r = await customerSetStatus(c.core, c.actor, str("ticketId"), str("to"));
      return r.ok ? json({ ok: true }) : json({ error: r.error }, r.status);
    }
  } catch {
    console.error("support request failed", { op: String(op) });
    return json({ error: "We couldn't save that. Try again in a moment." }, 500);
  }
  return json({ error: "Unknown action." }, 400);
}
