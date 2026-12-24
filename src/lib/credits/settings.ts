// Admin-editable credit settings (C-43): allocation rules per source and trial settings.
// Stored in app_settings as JSON, validated on read and write. Every value is a starting
// configuration, not a commercial decision (O-03, ADR-0007 D2/D3).

import { auditStatement } from "@/lib/audit/log";
import { nowIso, type Db } from "@/lib/db/types";
import { SOURCES, type Source } from "./model";

export type ExpiryRule = { mode: "never" } | { mode: "days"; days: number } | { mode: "months"; months: number } | { mode: "period_end" };
export type CreditPolicies = {
  sources: Record<Source, { expiry: ExpiryRule; note: string }>;
  /** Annual plans receive one twelfth of the yearly allowance each month (C-43). */
  annualDrip: "monthly";
  /** How long a slow job may hold credits before it must extend (heartbeat). */
  holdMinutes: number;
  /** Extra time after a hold's deadline before cleanup may release it. */
  holdGraceMinutes: number;
  /** Most fields one unlock confirmation may cover. */
  maxUnlockFields: number;
};

export const DEFAULT_POLICIES: CreditPolicies = {
  sources: {
    trial: { expiry: { mode: "days", days: 7 }, note: "Seven-day introductory trial (pay-as-you-go, 2026-12-19)" },
    subscription_monthly: { expiry: { mode: "period_end" }, note: "Expire at the end of the billing month (no rollover yet, D3 open)" },
    subscription_annual: { expiry: { mode: "period_end" }, note: "Given monthly; each month's credits expire at that month's end" },
    purchase: { expiry: { mode: "never" }, note: "Pay once, use whenever (pay-as-you-go, 2026-12-19)" },
    promotional: { expiry: { mode: "days", days: 90 }, note: "Per campaign; can be overridden per grant" },
    referral: { expiry: { mode: "days", days: 90 }, note: "Starting value" },
    admin_grant: { expiry: { mode: "never" }, note: "Set per grant" },
    refund: { expiry: { mode: "days", days: 30 }, note: "Credits re-issued after the original expired" },
  },
  annualDrip: "monthly",
  holdMinutes: 15,
  holdGraceMinutes: 5,
  maxUnlockFields: 1000,
};

export type TrialSettings = {
  /** Public trials stay off until the founder turns them on. */
  enabled: boolean;
  credits: number;
  expiryDays: number;
  onePerPerson: boolean;
  onePerDomain: boolean;
  /** Domains the one-per-domain rule ignores (personal email providers, agencies...). */
  exemptDomains: string[];
};

export const DEFAULT_TRIAL: TrialSettings = {
  enabled: false,
  credits: 25,
  expiryDays: 7,
  onePerPerson: true,
  onePerDomain: true,
  exemptDomains: ["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "live.com", "yahoo.com", "icloud.com", "me.com", "proton.me", "protonmail.com", "aol.com"],
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const int = (v: unknown, min: number, max: number) => typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

function validExpiry(v: unknown): ExpiryRule | null {
  if (!isObj(v)) return null;
  if (v.mode === "never" || v.mode === "period_end") return { mode: v.mode };
  if (v.mode === "days" && int(v.days, 1, 3650)) return { mode: "days", days: v.days as number };
  if (v.mode === "months" && int(v.months, 1, 120)) return { mode: "months", months: v.months as number };
  return null;
}

export function validatePolicies(v: unknown): CreditPolicies | string {
  if (!isObj(v) || !isObj(v.sources)) return "Invalid settings.";
  const sources = {} as CreditPolicies["sources"];
  for (const s of SOURCES) {
    const r = (v.sources as Record<string, unknown>)[s];
    const e = isObj(r) ? validExpiry(r.expiry) : null;
    if (!e) return `Set an expiry rule for ${s}.`;
    sources[s] = { expiry: e, note: isObj(r) && typeof r.note === "string" ? r.note.slice(0, 200) : "" };
  }
  if (!int(v.holdMinutes, 1, 24 * 60)) return "Hold time must be 1 to 1,440 minutes.";
  if (!int(v.holdGraceMinutes, 1, 24 * 60)) return "Grace time must be 1 to 1,440 minutes.";
  if (!int(v.maxUnlockFields, 1, 10_000)) return "Max fields per unlock must be 1 to 10,000.";
  return { sources, annualDrip: "monthly", holdMinutes: v.holdMinutes as number, holdGraceMinutes: v.holdGraceMinutes as number, maxUnlockFields: v.maxUnlockFields as number };
}

export function validateTrial(v: unknown): TrialSettings | string {
  if (!isObj(v)) return "Invalid settings.";
  if (typeof v.enabled !== "boolean" || typeof v.onePerPerson !== "boolean" || typeof v.onePerDomain !== "boolean") return "Invalid settings.";
  if (!int(v.credits, 1, 100_000)) return "Trial credits must be 1 to 100,000.";
  if (!int(v.expiryDays, 1, 365)) return "Trial length must be 1 to 365 days.";
  if (!Array.isArray(v.exemptDomains) || v.exemptDomains.length > 500) return "Invalid exempt domains.";
  const domains = [...new Set(v.exemptDomains.map((d) => String(d).trim().toLowerCase()).filter(Boolean))];
  if (domains.some((d) => !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d))) return "Exempt domains must look like example.com.";
  return { enabled: v.enabled, credits: v.credits as number, expiryDays: v.expiryDays as number, onePerPerson: v.onePerPerson, onePerDomain: v.onePerDomain, exemptDomains: domains };
}

async function read<T>(core: Db, key: string, fallback: T, validate: (v: unknown) => T | string): Promise<T> {
  const row = await core.prepare("SELECT value FROM app_settings WHERE key = ?").bind(key).first<{ value: string }>();
  if (!row) return fallback;
  try {
    const v = validate(JSON.parse(row.value));
    return typeof v === "string" ? fallback : v;
  } catch {
    return fallback;
  }
}

export const getPolicies = (core: Db) => read(core, "credit_policies", DEFAULT_POLICIES, validatePolicies);
export const getTrialSettings = (core: Db) => read(core, "trial_settings", DEFAULT_TRIAL, validateTrial);

async function save(core: Db, key: string, value: unknown, admin: { email: string; ip?: string | null }, action: "credits.policies_changed" | "credits.trial_settings_changed", reason: string) {
  const at = nowIso();
  await core.batch([
    core
      .prepare("INSERT INTO app_settings (key, value, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by")
      .bind(key, JSON.stringify(value), at, admin.email),
    auditStatement(core, { actor: admin.email, action, targetType: "app_settings", targetId: key, ip: admin.ip, detail: { reason, value } }, at),
  ]);
}

export const savePolicies = (core: Db, v: CreditPolicies, admin: { email: string; ip?: string | null }, reason: string) => save(core, "credit_policies", v, admin, "credits.policies_changed", reason);
export const saveTrialSettings = (core: Db, v: TrialSettings, admin: { email: string; ip?: string | null }, reason: string) => save(core, "trial_settings", v, admin, "credits.trial_settings_changed", reason);

/** When credits granted now under `rule` expire (period_end = end of the current UTC month). */
export function expiryFor(rule: ExpiryRule, now = new Date()): string | null {
  if (rule.mode === "never") return null;
  if (rule.mode === "days") return new Date(now.getTime() + rule.days * 86_400_000).toISOString();
  if (rule.mode === "months") return addMonths(now, rule.months).toISOString();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
}

/**
 * The same moment `months` calendar months later (C-127: bought 15 March 2027 → expires 15 March 2028). A day
 * the target month doesn't have moves to its last day (31 January + 1 month → 28 or 29 February), never into
 * the month after. UTC, like every stored time.
 */
export function addMonths(from: Date, months: number): Date {
  const y = from.getUTCFullYear();
  const m = from.getUTCMonth() + months;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(from.getUTCDate(), last), from.getUTCHours(), from.getUTCMinutes(), from.getUTCSeconds(), from.getUTCMilliseconds()));
}

/** Plain words for an expiry rule, for customer pages ("12 months after purchase"). */
export function expiryWords(rule: ExpiryRule): string {
  if (rule.mode === "never") return "never expire";
  if (rule.mode === "months") return `${rule.months} ${rule.months === 1 ? "month" : "months"} after purchase`;
  if (rule.mode === "days") return `${rule.days} ${rule.days === 1 ? "day" : "days"} after purchase`;
  return "at the end of the month";
}
