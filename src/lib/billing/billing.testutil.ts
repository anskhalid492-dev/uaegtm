// Test-only helpers for billing: a fake provider whose state the test controls, and webhook
// requests signed exactly as Stripe signs them (official library). Never used by app code.
import Stripe from "stripe";
import type { BillingProvider, CheckoutFacts, DisputeFacts, RefundFacts } from "./provider";
import { stripeProvider } from "./stripe";

export const WEBHOOK_SECRET = "whsec_test_secret_for_unit_tests_only";
const sdk = new Stripe("sk_test_unit");

export type World = {
  sessions: Map<string, CheckoutFacts>;
  refunds: Map<string, RefundFacts & { created: number }>; // created mirrors createdAt
  disputes: Map<string, DisputeFacts & { created: number }>;
  calls: string[];
  /** When set, every provider API call throws (provider outage). */
  down?: boolean;
};

export const newWorld = (): World => ({ sessions: new Map(), refunds: new Map(), disputes: new Map(), calls: [] });

/** A provider with Stripe's real signature checks and event classes, and in-memory API state. */
export function fakeProvider(w: World): BillingProvider {
  const real = stripeProvider("sk_test_fake", async () => new Response("{}", { status: 500 }));
  let n = 0;
  const api = <T>(name: string, f: () => T): T => {
    w.calls.push(name);
    if (w.down) throw new Error("provider_down");
    return f();
  };
  return {
    ...real,
    createCheckout: async (input) =>
      api("createCheckout", () => {
        const existing = [...w.sessions.values()].find((s) => s.orderRef === input.orderId);
        if (existing) return { sessionId: existing.sessionId, url: `https://checkout.test/${existing.sessionId}` };
        const sessionId = `cs_test_${++n}_${Math.random().toString(36).slice(2, 8)}`;
        w.sessions.set(sessionId, { sessionId, status: "open", orderRef: input.orderId, providerPaymentId: null, amountMinor: input.amountMinor, currency: input.currency, mode: "test" });
        return { sessionId, url: `https://checkout.test/${sessionId}` };
      }),
    getCheckout: async (id) =>
      api("getCheckout", () => {
        const s = w.sessions.get(id);
        if (!s) throw new Error("no_session");
        return { ...s };
      }),
    getRefund: async (id) => api("getRefund", () => ({ ...w.refunds.get(id)! })),
    getDispute: async (id) => api("getDispute", () => ({ ...w.disputes.get(id)! })),
    createRefund: async ({ providerPaymentId, amountMinor, ourRef }) =>
      api("createRefund", () => {
        const f = { refundId: `re_${++n}`, providerPaymentId, amountMinor, currency: "AED", status: "succeeded" as const, ourRef, mode: "test" as const, created: Date.now() };
        w.refunds.set(f.refundId, f);
        return { ...f };
      }),
    listRefunds: async (since) => api("listRefunds", () => [...w.refunds.values()].filter((r) => r.created >= since.getTime()).map((r) => ({ ...r, createdAt: r.created }))),
    listDisputes: async (since) => api("listDisputes", () => [...w.disputes.values()].filter((d) => d.created >= since.getTime()).map((d) => ({ ...d, createdAt: d.created }))),
  };
}

export function signedRequest(body: object, opts: { secret?: string; timestamp?: number; contentType?: string } = {}) {
  const payload = JSON.stringify(body);
  const header = sdk.webhooks.generateTestHeaderString({ payload, secret: opts.secret ?? WEBHOOK_SECRET, timestamp: opts.timestamp });
  return new Request("https://staging.test/api/billing/webhooks/stripe", { method: "POST", headers: { "content-type": opts.contentType ?? "application/json", "stripe-signature": header }, body: payload });
}

let seq = 0;
export const stripeEvent = (type: string, objectId: string, extra: Record<string, unknown> = {}) => ({ id: `evt_${Date.now().toString(36)}${(++seq).toString(36)}${Math.random().toString(36).slice(2, 8)}`, type, livemode: false, data: { object: { id: objectId } }, ...extra });
export { sdk as stripeSdk };
