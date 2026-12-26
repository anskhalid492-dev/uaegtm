// Admin billing API (Phase 4.1a; test mode only). Every request: requireAdminApi (admin session,
// same origin for changes). Every change is audit-logged by the service it calls. No secrets are
// read back: only whether each one is set. No UI yet (P4-4: billing screens wait for W0).
import { withStoredStripe } from "@/lib/billing/credentials";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { requireAdminApi } from "@/lib/admin/guard";
import { writeAudit } from "@/lib/audit/log";
import { decideReview, processEvent } from "@/lib/billing/core";
import { billingDeps, billingSecretStatus, returnOrigin, type BillingEnv } from "@/lib/billing/env";
import { requestRefund, startCheckout } from "@/lib/billing/orders";
import { getBilling, saveBilling } from "@/lib/billing/settings";
import { getCoreDb } from "@/lib/db/core";
import { clientIp, json, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

async function context() {
  const { env } = await getCloudflareContext({ async: true });
  const core = await getCoreDb();
  const e = await withStoredStripe(env as unknown as BillingEnv, core);
  return { e, core, deps: { ...billingDeps(e), core } };
}

export async function GET(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const { e, core } = await context();
  const count = (sql: string) => core.prepare(sql).first<{ n: number }>().then((r) => r?.n ?? 0);
  const [openReviews, failedEvents, pendingOrders] = await Promise.all([
    count("SELECT COUNT(*) AS n FROM billing_reviews WHERE status = 'open'"),
    count("SELECT COUNT(*) AS n FROM billing_events WHERE status = 'failed'"),
    count("SELECT COUNT(*) AS n FROM billing_orders WHERE status IN ('created', 'pending', 'needs_review')"),
  ]);
  // Open reviews for the admin to decide: ids, amounts and statuses only (no personal data).
  const { results: reviews } = await core
    .prepare(
      `SELECT r.id, r.kind, r.workspace_id AS workspaceId, w.name AS workspaceName, r.payment_id AS paymentId, r.proposed_credits AS proposedCredits, r.basis, r.created_at AS createdAt
       FROM billing_reviews r LEFT JOIN workspaces w ON w.id = r.workspace_id WHERE r.status = 'open' ORDER BY r.created_at LIMIT 50`,
    )
    .all<Record<string, unknown>>();
  return json({ settings: await getBilling(core), environment: e.APP_ENV ?? null, secrets: billingSecretStatus(e), openReviews, failedEvents, pendingOrders, reviews });
}

export async function PUT(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const r = await saveBilling(await getCoreDb(), await readJson(request), { email: auth.email, ip: clientIp(request) });
  return r.ok ? json({ ok: true }) : json({ error: r.error }, 400);
}

export async function POST(request: Request) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;
  const admin = { email: auth.email, ip: clientIp(request) };
  const body = (await readJson(request)) as Record<string, unknown> | undefined;
  if (!body || typeof body !== "object") return json({ error: "Invalid request." }, 400);
  const { core, deps } = await context();
  switch (body.action) {
    case "test_purchase": {
      // Staging test purchase without customer UI (C-62 point 5): staging only, test keys only,
      // gated like any checkout. Credits still come only from a verified test payment.
      const { e } = await context();
      if (e.APP_ENV !== "staging") return json({ error: "Test purchases run on staging only.", code: "staging_only" }, 403);
      const ws = typeof body.workspaceId === "string" ? body.workspaceId : "";
      const r = await startCheckout(deps, { admin: admin.email }, ws, { packId: body.packId, addonPackId: body.addonPackId, idempotencyKey: body.idempotencyKey }, returnOrigin(e, request));
      if (!r.ok) return json({ error: r.error, code: r.code }, r.status);
      await writeAudit(core, { actor: admin.email, action: "billing.test_purchase_started", targetType: "workspace", targetId: ws, ip: admin.ip, detail: { orderId: r.orderId } });
      return json(r);
    }
    case "refund": {
      const r = await requestRefund(deps, admin, { paymentId: body.paymentId, amountMinor: body.amountMinor, reason: body.reason, idempotencyKey: body.idempotencyKey });
      return r.ok ? json(r) : json({ error: r.error, code: r.code }, r.status);
    }
    case "decide": {
      const r = await decideReview(core, admin, {
        reviewId: typeof body.reviewId === "string" ? body.reviewId : "",
        decision: body.decision as "approve" | "reduce" | "dismiss",
        approvedCredits: typeof body.approvedCredits === "number" ? body.approvedCredits : undefined,
        reason: typeof body.reason === "string" ? body.reason : "",
      });
      return r.ok ? json(r) : json({ error: r.error }, r.status ?? 400);
    }
    case "retry_event": {
      const id = typeof body.eventId === "string" ? body.eventId : "";
      const ev = await core.prepare("SELECT id, status FROM billing_events WHERE id = ?").bind(id).first<{ id: string; status: string }>();
      if (!ev) return json({ error: "Event not found." }, 404);
      if (ev.status === "processed") return json({ error: "This event is already processed." }, 409);
      await writeAudit(core, { actor: admin.email, action: "billing.event_retried", targetType: "billing_event", targetId: id, ip: admin.ip });
      return json({ ok: true, result: await processEvent(deps, id) });
    }
    default:
      return json({ error: "Unknown action." }, 400);
  }
}
