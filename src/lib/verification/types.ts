// Email verification (C-80): shared types, safe for the browser (no secrets, no server code).

/** UAEGTM's own statuses. Providers' values are mapped into these; anything unmapped is "unknown". */
export const EV_STATUSES = ["valid", "invalid", "disposable", "catch_all", "unknown"] as const;
export type EvStatus = (typeof EV_STATUSES)[number];
/** Shown for an email we haven't checked (never stored). */
export type EvDisplay = EvStatus | "unverified";
export const EV_LABELS: Record<EvDisplay, string> = { valid: "Verified", invalid: "Invalid", disposable: "Disposable", catch_all: "Catch-all", unknown: "Unknown", unverified: "Unverified" };

/** Failures of the provider call. None of them is a verification result: nothing is stored or charged. */
export const EV_ERRORS = ["timeout", "rate_limited", "auth_error", "provider_error", "bad_response", "not_configured"] as const;
export type EvError = (typeof EV_ERRORS)[number];

export type EvAuth = "header" | "query";
export type EvMethod = "GET" | "POST";
export type EvMapping = {
  /** Where the email goes: a query parameter (GET) or a JSON body field (POST). */
  emailParam: string;
  /** Dot path to the provider's status value in the JSON response, e.g. "result" or "data.status". */
  statusPath: string;
  /** Provider value → UAEGTM status (compared case-insensitively). Unlisted values become "unknown". */
  values: { provider: string; status: EvStatus }[];
  /** Optional dot path to a true/false "disposable" flag that overrides the status when true. */
  disposablePath: string;
  /** Optional dot path to a sub-status or reason code, kept as a short diagnostic category. */
  categoryPath: string;
  /** Optional dot path to the cost the provider reports for this check (number). Never estimated. */
  costPath: string;
};

export type EvSettingsView = {
  enabled: boolean;
  providerName: string;
  endpoint: string;
  method: EvMethod;
  auth: EvAuth;
  /** Header name (auth = header) or query parameter name (auth = query). */
  authName: string;
  /** For headers: the value template, where {key} stands for the API key, e.g. "Bearer {key}". */
  authTemplate: string;
  mapping: EvMapping;
  allowCatchAll: boolean;
  validityDays: number;
  timeoutMs: number;
  keySet: boolean;
  keySetAt: string | null;
  keySetBy: string | null;
  lastTest: { at: string; ok: boolean; message: string } | null;
  lastSuccessAt: string | null;
  masterKey: { ok: boolean; reason?: string };
};

export type EvStats = {
  since: string;
  requests: number;
  cacheHits: number;
  byOutcome: Record<string, number>;
  costUnits: number | null;
  lastSuccessAt: string | null;
};
