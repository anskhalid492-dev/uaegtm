// Daily activity for the admin dashboard charts. Every point is a COUNT/SUM over rows that exist in the
// core database, grouped by UAE calendar day (Asia/Dubai is UTC+4 with no DST). Days with no rows are
// filled with 0, never estimated. Read-only.
import type { Db } from "../db/types";

export type TrendPoint = { day: string; value: number };
export type Trends = {
  days: number;
  creditsUsed: TrendPoint[];
  workspacesCreated: TrendPoint[];
  importsStarted: TrendPoint[];
  ordersCreated: TrendPoint[];
};

export const TREND_RANGES = [7, 30, 90] as const;
export type TrendRange = (typeof TREND_RANGES)[number];

export function parseRange(v: unknown): TrendRange {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return (TREND_RANGES as readonly number[]).includes(n) ? (n as TrendRange) : 30;
}

const UAE_MS = 4 * 3_600_000;

/** UAE calendar day (YYYY-MM-DD) of an instant. */
export function uaeDay(at: Date): string {
  return new Date(at.getTime() + UAE_MS).toISOString().slice(0, 10);
}

/** The last `days` UAE days ending today, oldest first. */
export function dayRange(now: Date, days: number): string[] {
  const today = Date.parse(`${uaeDay(now)}T00:00:00Z`);
  return Array.from({ length: days }, (_, i) => new Date(today - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10));
}

/** First instant (UTC ISO) of the UAE day `day`. */
const dayStartUtc = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - UAE_MS).toISOString();

export function fill(range: string[], rows: Array<{ day: string; n: number | null }>): TrendPoint[] {
  const by = new Map(rows.map((r) => [r.day, Number(r.n ?? 0)]));
  return range.map((day) => ({ day, value: by.get(day) ?? 0 }));
}

export async function readTrends(core: Db, now = new Date(), days: TrendRange = 30): Promise<Trends> {
  const range = dayRange(now, days);
  const from = dayStartUtc(range[0]);
  const q = (sql: string) =>
    core
      .prepare(sql)
      .bind(from)
      .all<{ day: string; n: number | null }>()
      .then((r) => fill(range, r.results ?? []));
  const day = "date(datetime(created_at, '+4 hours'))";
  const [creditsUsed, workspacesCreated, importsStarted, ordersCreated] = await Promise.all([
    q(`SELECT ${day} AS day, SUM(charged) AS n FROM credit_ledger WHERE created_at >= ? GROUP BY day`),
    q(`SELECT ${day} AS day, COUNT(*) AS n FROM workspaces WHERE created_at >= ? GROUP BY day`),
    q(`SELECT ${day} AS day, COUNT(*) AS n FROM import_jobs WHERE created_at >= ? GROUP BY day`),
    q(`SELECT ${day} AS day, COUNT(*) AS n FROM billing_orders WHERE created_at >= ? GROUP BY day`),
  ]);
  return { days, creditsUsed, workspacesCreated, importsStarted, ordersCreated };
}

export const total = (p: TrendPoint[]) => p.reduce((a, b) => a + b.value, 0);
