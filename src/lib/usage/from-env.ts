// Reads account usage with the analytics token from the Worker env (server only; the token never
// leaves the Worker). Without a known billing day it reads the last 31 days, which can only overcount,
// so decisions stay on the safe side. No OpenNext import: usable from Workflows.
import { billingPeriod, readUsage, type UsageReading } from "./analytics";

export type UsageEnv = { CF_ANALYTICS_TOKEN?: string; CF_ACCOUNT_ID?: string; BILLING_CYCLE_DAY?: string };
export type UsageResult = { ok: true; reading: UsageReading; cycleKnown: boolean } | { ok: false; reason: string };

/** Same, for code that has the Worker env directly (Workflows). */
export async function usageFromEnv(e: UsageEnv, now = new Date()): Promise<UsageResult> {
  if (!e.CF_ANALYTICS_TOKEN?.trim()) return { ok: false, reason: "Secret CF_ANALYTICS_TOKEN is not set" };
  if (!/^[0-9a-f]{32}$/.test(e.CF_ACCOUNT_ID?.trim() ?? "")) return { ok: false, reason: "Variable CF_ACCOUNT_ID is not set" };
  const day = Number(e.BILLING_CYCLE_DAY);
  const cycleKnown = Number.isInteger(day) && day >= 1 && day <= 28;
  const period = cycleKnown ? billingPeriod(now, day) : { start: new Date(now.getTime() - 31 * 86400_000), end: now };
  return { ok: true, reading: await readUsage({ accountId: e.CF_ACCOUNT_ID!.trim(), token: e.CF_ANALYTICS_TOKEN.trim() }, period, now), cycleKnown };
}
