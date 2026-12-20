// Credits (C-43, ADR-0007): shared types and labels.

export const PRODUCTS = ["b2b", "local", "creator", "platform"] as const;
export type Product = (typeof PRODUCTS)[number];
export const PRODUCT_LABELS: Record<Product, string> = {
  b2b: "B2B Intelligence",
  local: "Local Business Intelligence",
  creator: "Creator Intelligence",
  platform: "Platform",
};

export const SOURCES = ["trial", "subscription_monthly", "subscription_annual", "purchase", "promotional", "referral", "admin_grant", "refund"] as const;
export type Source = (typeof SOURCES)[number];
export const SOURCE_LABELS: Record<Source, string> = {
  trial: "Free trial",
  subscription_monthly: "Monthly subscription",
  subscription_annual: "Annual subscription",
  purchase: "Purchased credits",
  promotional: "Promotional",
  referral: "Referral",
  admin_grant: "Granted by UAEGTM",
  refund: "Refunded credits",
};

export type EntryType = "grant" | "spend" | "hold" | "settle" | "release" | "expire" | "refund" | "admin_debit" | "reversal" | "chargeback" | "expiry_change";
export const ENTRY_LABELS: Record<EntryType, string> = {
  grant: "Credits received",
  spend: "Credits used",
  hold: "Credits reserved",
  settle: "Reserved credits used",
  release: "Reserved credits returned",
  expire: "Credits expired",
  refund: "Refund",
  admin_debit: "Deducted by UAEGTM",
  reversal: "Allocation reversed",
  chargeback: "Chargeback",
  expiry_change: "Expiry date changed",
};

export type CreditActor = { type: "customer" | "admin" | "system" | "billing"; id: string | null };

/** Failure codes are stable: the API, the UI and the failure log all use them. */
export type CreditErrorCode =
  | "insufficient_credits"
  | "action_disabled"
  | "unknown_action"
  | "spending_blocked"
  | "member_spending_disabled"
  | "member_limit_reached"
  | "workspace_limit_reached"
  | "workspace_restricted"
  | "idempotency_mismatch"
  | "conflict"
  | "hold_closed"
  | "not_found"
  | "invalid"
  | "quote_changed"
  | "forbidden"
  | "rate_limited"
  | "expired"
  | "verification_failed"
  | "verification_unavailable"
  | "verification_excluded";

export type CreditFail = { ok: false; code: CreditErrorCode; message: string; status: number; detail?: Record<string, unknown> };
export const creditFail = (code: CreditErrorCode, message: string, status = 400, detail?: Record<string, unknown>): CreditFail => ({ ok: false, code, message, status, detail });

export const isInt = (n: unknown, min = 0, max = 100_000_000): n is number => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
export const formatCredits = (n: number) => `${n.toLocaleString("en-US")} ${Math.abs(n) === 1 ? "credit" : "credits"}`;

/**
 * Minimum reason length for account controls (blocking spending, the review flag) and billing
 * review decisions: these change what a customer can do, so "ok" or "abc" isn't enough.
 */
export const CONTROL_REASON_MIN = 10;
