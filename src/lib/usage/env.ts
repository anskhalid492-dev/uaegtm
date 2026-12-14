// Server-only: reads account usage with the analytics token from Worker secrets (never in code,
// logs or responses). Without a known billing day it reads the last 31 days, which can only
// overcount, so decisions stay on the safe side.
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { billingPeriod, readUsage, type UsageReading } from "./analytics";

type UsageEnv = { CF_ANALYTICS_TOKEN?: string; CF_ACCOUNT_ID?: string; BILLING_CYCLE_DAY?: string };

export async function currentUsage(): Promise<{ ok: true; reading: UsageReading; cycleKnown: boolean } | { ok: false; reason: string }> {
  const { env } = await getCloudflareContext({ async: true });
  const e = env as unknown as UsageEnv;
  if (!e.CF_ANALYTICS_TOKEN?.trim()) return { ok: false, reason: "Secret CF_ANALYTICS_TOKEN is not set" };
  if (!/^[0-9a-f]{32}$/.test(e.CF_ACCOUNT_ID?.trim() ?? "")) return { ok: false, reason: "Variable CF_ACCOUNT_ID is not set" };
  const now = new Date();
  const day = Number(e.BILLING_CYCLE_DAY);
  const cycleKnown = Number.isInteger(day) && day >= 1 && day <= 28;
  const period = cycleKnown ? billingPeriod(now, day) : { start: new Date(now.getTime() - 31 * 86400_000), end: now };
  return { ok: true, reading: await readUsage({ accountId: e.CF_ACCOUNT_ID!.trim(), token: e.CF_ANALYTICS_TOKEN.trim() }, period, now), cycleKnown };
}
