// Provider-independent contract (C-12). The billing core only talks to providers through this.
// Everything a provider returns is reduced to the minimal facts we need; nothing personal.

import type { Provider } from "./settings";

export type Mode = "test" | "live";

/** A webhook that passed signature verification: metadata only (B7). */
export type VerifiedEvent = { eventId: string; type: string; mode: Mode; objectId: string | null };

export type VerifyError = "missing_signature" | "stale_timestamp" | "bad_signature" | "malformed";

export type EventClass = "checkout" | "refund" | "dispute" | "ignore";

/** A checkout as the provider sees it now (re-fetched, never taken from the webhook body). */
export type CheckoutFacts = {
  sessionId: string;
  status: "open" | "paid" | "expired" | "failed";
  orderRef: string | null;
  providerPaymentId: string | null;
  amountMinor: number | null;
  currency: string | null;
  mode: Mode;
};

export type RefundFacts = { refundId: string; providerPaymentId: string | null; amountMinor: number; currency: string; status: "pending" | "succeeded" | "failed"; ourRef: string | null; mode: Mode; /** ms since epoch, when known */ createdAt?: number };

export type DisputeFacts = { disputeId: string; providerPaymentId: string | null; amountMinor: number; currency: string; status: "open" | "won" | "lost"; mode: Mode; /** ms since epoch, when known */ createdAt?: number };

export type CheckoutInput = {
  orderId: string;
  amountMinor: number;
  currency: string;
  /** Shown on the provider's page, e.g. "500 credits (test price)". */
  label: string;
  successUrl: string;
  cancelUrl: string;
};

export interface BillingProvider {
  name: Provider;
  /** Header names that must be present (cheap pre-check before verification). */
  signatureHeaders: string[];
  verify(rawBody: string, headers: Headers, secrets: string[], now: Date): Promise<VerifiedEvent | { error: VerifyError }>;
  classify(type: string): EventClass;
  createCheckout(input: CheckoutInput): Promise<{ sessionId: string; url: string }>;
  getCheckout(sessionId: string): Promise<CheckoutFacts>;
  getRefund(refundId: string): Promise<RefundFacts>;
  getDispute(disputeId: string): Promise<DisputeFacts>;
  createRefund(input: { providerPaymentId: string; amountMinor: number; ourRef: string }): Promise<RefundFacts>;
  /** Reconciliation: refunds and disputes created since `since` (bounded; missed webhooks). */
  listRefunds?(since: Date): Promise<RefundFacts[]>;
  listDisputes?(since: Date): Promise<DisputeFacts[]>;
}

export class ProviderError extends Error {
  constructor(
    readonly code: string,
    readonly status?: number,
  ) {
    super(code);
  }
}

// ---------- shared crypto ----------

const enc = new TextEncoder();

export async function hmacSha256(key: Uint8Array | string, message: string): Promise<Uint8Array> {
  const raw = typeof key === "string" ? enc.encode(key) : new Uint8Array(key);
  const k = await crypto.subtle.importKey("raw", raw, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(message)));
}

/** Constant-time comparison of two byte arrays (length leaks only). */
export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

export const toHex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join("");

export function fromHex(h: string): Uint8Array | null {
  if (!/^[0-9a-f]*$/i.test(h) || h.length % 2) return null;
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function fromBase64(s: string): Uint8Array | null {
  try {
    const bin = atob(s);
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

export const TOLERANCE_SECONDS = 300;
