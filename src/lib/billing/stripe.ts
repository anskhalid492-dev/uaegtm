// Stripe adapter (Phase 4.1b). REST calls with fetch (Workers-native); webhook signatures verified
// with Stripe's documented algorithm (HMAC-SHA256 "v1" over "<t>.<raw body>", 5-minute tolerance,
// constant-time, any of several secrets during rotation). Tests check our verification against the
// official `stripe` library. https://docs.stripe.com/webhooks#verify-manually
//
// Data minimisation (P4-5): we send Stripe our order id, the amount, currency and a label. No email,
// name or customer record; Checkout collects the buyer's email itself.

import {
  ProviderError,
  TOLERANCE_SECONDS,
  fromHex,
  hmacSha256,
  timingSafeEqual,
  type BillingProvider,
  type CheckoutFacts,
  type CheckoutInput,
  type DisputeFacts,
  type EventClass,
  type Mode,
  type RefundFacts,
  type VerifiedEvent,
  type VerifyError,
} from "./provider";

const API = "https://api.stripe.com/v1";

const CLASSES: Record<string, EventClass> = {
  "checkout.session.completed": "checkout",
  "checkout.session.async_payment_succeeded": "checkout",
  "checkout.session.async_payment_failed": "checkout",
  "checkout.session.expired": "checkout",
  "refund.created": "refund",
  "refund.updated": "refund",
  "refund.failed": "refund",
  "charge.dispute.created": "dispute",
  "charge.dispute.updated": "dispute",
  "charge.dispute.closed": "dispute",
};

export async function verifyStripeSignature(rawBody: string, header: string | null, secrets: string[], now: Date): Promise<VerifyError | null> {
  if (!header) return "missing_signature";
  let t: string | null = null;
  const v1: Uint8Array[] = [];
  for (const part of header.split(",")) {
    const i = part.indexOf("=");
    if (i < 1) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k === "t") t = v;
    else if (k === "v1") {
      const b = fromHex(v);
      if (b) v1.push(b);
    }
    // Other entries (v0, debug metadata) are ignored on purpose (downgrade protection).
  }
  if (!t || !/^\d{1,12}$/.test(t) || !v1.length) return "missing_signature";
  if (Math.abs(now.getTime() / 1000 - Number(t)) > TOLERANCE_SECONDS) return "stale_timestamp";
  for (const secret of secrets) {
    const expected = await hmacSha256(secret, `${t}.${rawBody}`);
    if (v1.some((sig) => timingSafeEqual(sig, expected))) return null;
  }
  return "bad_signature";
}

type Fetcher = typeof fetch;
type StripeDispute = { id: string; amount: number; currency: string; status: string; payment_intent: string | { id: string } | null; livemode: boolean; created?: number };
type StripeRefund = { id: string; amount: number; currency: string; status: string; payment_intent: string | { id: string } | null; metadata?: Record<string, string>; livemode?: boolean; created?: number };
const MAX_PAGES = 5;

export function stripeProvider(secretKey: string, fetcher: Fetcher = fetch): BillingProvider {
  async function call<T>(method: "GET" | "POST", path: string, form?: Record<string, string>, idempotencyKey?: string): Promise<T> {
    const headers: Record<string, string> = { authorization: `Bearer ${secretKey}` };
    if (form) headers["content-type"] = "application/x-www-form-urlencoded";
    if (idempotencyKey) headers["idempotency-key"] = idempotencyKey;
    const res = await fetcher(`${API}${path}`, { method, headers, body: form ? new URLSearchParams(form).toString() : undefined });
    if (!res.ok) {
      // Stripe's error body can echo request data; we keep only its machine code.
      const code = await res
        .json()
        .then((b) => (b as { error?: { code?: string; type?: string } }).error)
        .then((e) => e?.code ?? e?.type ?? "stripe_error")
        .catch(() => "stripe_error");
      throw new ProviderError(String(code).slice(0, 60), res.status);
    }
    return (await res.json()) as T;
  }
  const mode = (livemode: boolean): Mode => (livemode ? "live" : "test");
  const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : (v?.id ?? null));

  return {
    name: "stripe",
    signatureHeaders: ["stripe-signature"],
    async verify(rawBody, headers, secrets, now) {
      const err = await verifyStripeSignature(rawBody, headers.get("stripe-signature"), secrets, now);
      if (err) return { error: err };
      let e: { id?: unknown; type?: unknown; livemode?: unknown; data?: { object?: { id?: unknown } } };
      try {
        e = JSON.parse(rawBody);
      } catch {
        return { error: "malformed" };
      }
      if (typeof e.id !== "string" || !/^evt_[A-Za-z0-9]{1,100}$/.test(e.id) || typeof e.type !== "string" || e.type.length > 100 || typeof e.livemode !== "boolean") return { error: "malformed" };
      const objectId = typeof e.data?.object?.id === "string" && e.data.object.id.length <= 255 ? e.data.object.id : null;
      return { eventId: e.id, type: e.type, mode: mode(e.livemode), objectId } satisfies VerifiedEvent;
    },
    classify: (type) => CLASSES[type] ?? "ignore",
    async createCheckout(i: CheckoutInput) {
      const s = await call<{ id: string; url: string }>(
        "POST",
        "/checkout/sessions",
        {
          mode: "payment",
          client_reference_id: i.orderId,
          "metadata[order_id]": i.orderId,
          "payment_intent_data[metadata][order_id]": i.orderId,
          "line_items[0][quantity]": "1",
          "line_items[0][price_data][currency]": i.currency.toLowerCase(),
          "line_items[0][price_data][unit_amount]": String(i.amountMinor),
          "line_items[0][price_data][product_data][name]": i.label,
          success_url: i.successUrl,
          cancel_url: i.cancelUrl,
        },
        // Stripe returns the same session for a repeated request with this key.
        `checkout:${i.orderId}`,
      );
      return { sessionId: s.id, url: s.url };
    },
    async getCheckout(sessionId): Promise<CheckoutFacts> {
      const s = await call<{ id: string; status: string; payment_status: string; client_reference_id: string | null; payment_intent: string | { id: string } | null; amount_total: number | null; currency: string | null; livemode: boolean }>(
        "GET",
        `/checkout/sessions/${encodeURIComponent(sessionId)}`,
      );
      const status: CheckoutFacts["status"] = s.payment_status === "paid" ? "paid" : s.status === "expired" ? "expired" : s.status === "complete" && s.payment_status === "unpaid" ? "failed" : "open";
      return { sessionId: s.id, status, orderRef: s.client_reference_id, providerPaymentId: idOf(s.payment_intent), amountMinor: s.amount_total, currency: s.currency?.toUpperCase() ?? null, mode: mode(s.livemode) };
    },
    async getRefund(refundId): Promise<RefundFacts> {
      const r = await call<{ id: string; amount: number; currency: string; status: string; payment_intent: string | { id: string } | null; metadata?: Record<string, string>; livemode?: boolean }>("GET", `/refunds/${encodeURIComponent(refundId)}`);
      return refundFacts(r);
    },
    async getDispute(disputeId): Promise<DisputeFacts> {
      return disputeFacts(await call<StripeDispute>("GET", `/disputes/${encodeURIComponent(disputeId)}`));
    },
    // GET /v1/refunds and /v1/disputes with created[gte], newest first, 100 per page
    // (https://docs.stripe.com/api/refunds/list, /api/disputes/list; checked 2026-12-16).
    async listRefunds(since) {
      return (await list<StripeRefund>("/refunds", since)).map(refundFacts);
    },
    async listDisputes(since) {
      return (await list<StripeDispute>("/disputes", since)).map(disputeFacts);
    },
    async createRefund({ providerPaymentId, amountMinor, ourRef }) {
      const r = await call<{ id: string; amount: number; currency: string; status: string; payment_intent: string | { id: string } | null; metadata?: Record<string, string>; livemode?: boolean }>(
        "POST",
        "/refunds",
        { payment_intent: providerPaymentId, amount: String(amountMinor), "metadata[refund_ref]": ourRef },
        `refund:${ourRef}`,
      );
      return refundFacts(r);
    },
  };

  /** Pages through a list endpoint; at most MAX_PAGES × 100 objects per run (the next run continues). */
  async function list<T extends { id: string }>(path: string, since: Date): Promise<T[]> {
    const out: T[] = [];
    let after: string | null = null;
    for (let page = 0; page < MAX_PAGES; page++) {
      const q = new URLSearchParams({ limit: "100", "created[gte]": String(Math.floor(since.getTime() / 1000)) });
      if (after) q.set("starting_after", after);
      const r = await call<{ data: T[]; has_more: boolean }>("GET", `${path}?${q}`);
      out.push(...r.data);
      if (!r.has_more || !r.data.length) break;
      after = r.data[r.data.length - 1].id;
    }
    return out;
  }

  function disputeFacts(d: StripeDispute): DisputeFacts {
    const status: DisputeFacts["status"] = d.status === "won" ? "won" : d.status === "lost" ? "lost" : "open";
    return { disputeId: d.id, providerPaymentId: idOf(d.payment_intent), amountMinor: d.amount, currency: d.currency.toUpperCase(), status, mode: mode(d.livemode), createdAt: d.created ? d.created * 1000 : undefined };
  }

  function refundFacts(r: StripeRefund): RefundFacts {
    const status: RefundFacts["status"] = r.status === "succeeded" ? "succeeded" : r.status === "failed" || r.status === "canceled" ? "failed" : "pending";
    // Refund objects carry no livemode in every API version; the key's mode decides then.
    const m: Mode = typeof r.livemode === "boolean" ? mode(r.livemode) : secretKey.includes("_live_") ? "live" : "test";
    return { refundId: r.id, providerPaymentId: idOf(r.payment_intent), amountMinor: r.amount, currency: r.currency.toUpperCase(), status, ourRef: r.metadata?.refund_ref ?? null, mode: m, createdAt: r.created ? r.created * 1000 : undefined };
  }
}
