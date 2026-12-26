// Stripe webhooks (Phase 4.1; proposal §7.1). Public only through the staging Access rule once the
// founder approves it (C-61 §4); until then Cloudflare Access stops requests before they get here.
// Every check happens in intakeWebhook; nothing is stored before the signature and mode are verified.
// Logs carry the rejection reason only: never the body, headers or secrets.
import { withStoredStripe } from "@/lib/billing/credentials";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { intakeWebhook } from "@/lib/billing/core";
import { billingDeps, webhookSecrets, type BillingEnv } from "@/lib/billing/env";

export const dynamic = "force-dynamic";

const notAllowed = () => new Response(null, { status: 405, headers: { allow: "POST" } });
export const GET = notAllowed;
export const PUT = notAllowed;
export const PATCH = notAllowed;
export const DELETE = notAllowed;

export async function POST(request: Request) {
  const { env } = await getCloudflareContext({ async: true });
  // Stripe keys entered in Admin → Billing take the place of the Worker secrets (C-147).
  const e = await withStoredStripe(env as unknown as BillingEnv);
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (e.BILLING_WEBHOOK_LIMIT && !(await e.BILLING_WEBHOOK_LIMIT.limit({ key: ip })).success) return new Response(null, { status: 429 });
  const deps = billingDeps(e);
  const provider = deps.providers.stripe;
  if (!provider) return new Response(null, { status: 503 });
  const r = await intakeWebhook(deps.core, provider, request, webhookSecrets(e, "stripe"), new Date());
  if (r.status !== 200) console.warn("billing webhook rejected", { provider: "stripe", status: r.status, reason: r.reason });
  if (r.eventRowId && e.JOBS) {
    // If the queue is unavailable, the 15-minute reconciliation picks the event up.
    await e.JOBS.send({ type: "billing.event", eventRowId: r.eventRowId }).catch(() => undefined);
  }
  return r.body ? Response.json(r.body, { status: r.status }) : new Response(null, { status: r.status });
}
