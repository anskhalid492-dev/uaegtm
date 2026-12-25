// Admin → Communications → System Emails (C-140): preview, drafts, publishing, switches, restore and test
// sends. requireAdminApi checks the admin session and same-origin; the store validates content (no HTML,
// known variables only, allowed links) and writes the audit entry in the same batch.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { auditStatement } from "@/lib/audit/log";
import { getCoreDb } from "@/lib/db/core";
import { MissingVariables, render, sampleVars } from "@/lib/email/render";
import { emailContext, sendSystem, type SystemEnv } from "@/lib/email/send";
import * as store from "@/lib/email/store";
import { templateFor } from "@/lib/email/templates";
import { json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

type Body = Record<string, unknown> & { op?: unknown; id?: unknown };
type R = { ok: true } | { ok: false; status: number; error: string; errors?: string[] };
const out = (r: R | ({ ok: true } & Record<string, unknown>)) => (r.ok ? json(r) : json({ error: r.error, errors: (r as { errors?: string[] }).errors }, r.status));

export async function POST(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const b = (await readJson(request, 64_000)) as Body | undefined;
  if (!b || typeof b.op !== "string") return json({ error: "Couldn't read the request." }, 400);
  const core = await getCoreDb();
  const id = typeof b.id === "string" ? b.id : "";
  const t = templateFor(id);
  if (!t) return json({ error: "Template not found." }, 404);
  const { env } = await getCloudflareContext({ async: true });

  switch (b.op) {
    case "preview": {
      const c = store.cleanContent(t, b.content);
      if (!c.ok) return json({ error: c.errors[0], errors: c.errors }, 400);
      try {
        const m = render(t, c.content, sampleVars(t), await emailContext(core, env as unknown as SystemEnv));
        return json({ ok: true, subject: m.subject, preheader: m.preheader, html: m.html, text: m.text });
      } catch (e) {
        if (e instanceof MissingVariables) return json({ error: e.message }, 400);
        throw e;
      }
    }
    case "draft":
      return out(await store.saveDraft(core, a.email, id, b.content));
    case "publish":
      return out(await store.publish(core, a.email, id, b.content, typeof b.note === "string" ? b.note : undefined));
    case "enable":
      return out(await store.setEnabled(core, a.email, id, b.enabled === true));
    case "restore":
      return out(await store.restore(core, a.email, id, Number(b.version)));
    case "reset":
      return out(await store.resetToDefaults(core, a.email, id));
    case "test": {
      const c = store.cleanContent(t, b.content);
      if (!c.ok) return json({ error: c.errors[0], errors: c.errors }, 400);
      // Test emails go only to the signed-in admin, with sample values, never to customers.
      const r = await sendSystem({ core, env: { ...(env as unknown as SystemEnv), ADMIN_EMAILS: a.email } }, id, a.email, sampleVars(t), { test: true, content: c.content });
      await core.batch([auditStatement(core, { actor: a.email, action: "email.test_sent", targetType: "email_template", targetId: id, detail: { outcome: r } })]);
      if (r === "sent") return json({ ok: true, to: a.email });
      return json({ error: r === "failed" ? "The email provider didn't accept the test email. Check Admin → System health for the email setup." : "The test email wasn't sent." }, 502);
    }
  }
  return json({ error: "Unknown action." }, 400);
}
