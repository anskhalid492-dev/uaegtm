// Stripe keys entered in Admin → Billing (C-147): save, remove or check. Admin session + same origin
// (requireAdminApi). Keys are encrypted by the service and never sent back; replies carry no key.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { checkStripeKey, clearStripeCredential, setStripeCredential, type StripeField } from "@/lib/billing/credentials";
import type { BillingEnv } from "@/lib/billing/env";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";
import type { PrivacyKeyEnv } from "@/lib/privacy/keys";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const a = await requireAdminApi(request);
  if (!a.ok) return a.response;
  const b = (await readJson(request, 4_000)) as { op?: string; field?: string; value?: string } | undefined;
  if (!b?.op) return json({ error: "Couldn't read the request." }, 400);
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as BillingEnv & PrivacyKeyEnv;
  const core = await getCoreDb();
  const admin = { email: a.email, ip: clientIp(request) };
  const field = b.field as StripeField;
  if (b.op === "set") {
    const r = await setStripeCredential(core, e, admin, field, typeof b.value === "string" ? b.value : "");
    return r.ok ? json({ ok: true }) : json({ error: r.error }, 400);
  }
  if (b.op === "clear") {
    const r = await clearStripeCredential(core, admin, field);
    return r.ok ? json({ ok: true }) : json({ error: r.error }, 400);
  }
  if (b.op === "check") return json({ ok: true, check: await checkStripeKey(core, { ...e, DB: core }, admin) });
  return json({ error: "Unknown request." }, 400);
}
