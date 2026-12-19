// Plain values shared by the server (preferences.ts) and the browser (onboarding, settings).

export const OBJECTIVES = {
  find_customers: "Find new customers",
  b2b_leads: "Generate B2B leads",
  research_companies: "Research companies",
  prospect_lists: "Build prospect lists",
  decision_makers: "Find decision-makers",
  market_research: "Market research",
  other: "Other",
} as const;
export type Objective = keyof typeof OBJECTIVES;

/** "All UAE" in target markets; otherwise emirate codes from the core `emirates` table. */
export const ALL_UAE = "ALL";
export const DEFAULT_SEARCHES = ["people", "companies", "local"] as const;
export type DefaultSearch = (typeof DEFAULT_SEARCHES)[number];
export const DEFAULT_SEARCH_LABELS: Record<DefaultSearch, string> = { people: "People", companies: "Companies", local: "Local businesses" };
export const PAGE_SIZE_CHOICES = [10, 25, 50, 100] as const;

// ---------- how times are shown (C-81) ----------

/** Time zones offered (validated again on the server). UAE time is the default. */
export const TIMEZONES = [
  ["Asia/Dubai", "UAE (Dubai, Abu Dhabi)"],
  ["Asia/Riyadh", "Saudi Arabia, Kuwait, Qatar, Bahrain"],
  ["Asia/Muscat", "Oman"],
  ["Asia/Karachi", "Pakistan"],
  ["Asia/Kolkata", "India"],
  ["Asia/Dhaka", "Bangladesh"],
  ["Asia/Manila", "Philippines"],
  ["Asia/Singapore", "Singapore"],
  ["Africa/Cairo", "Egypt"],
  ["Europe/London", "United Kingdom"],
  ["Europe/Berlin", "Central Europe"],
  ["America/New_York", "US Eastern"],
  ["America/Los_Angeles", "US Pacific"],
  ["Australia/Sydney", "Australia (Sydney)"],
  ["UTC", "UTC"],
] as const;
export type Timezone = (typeof TIMEZONES)[number][0];
export const DATE_FORMATS = { d_mon_y: "18 Dec 2026", dd_mm_yyyy: "18/12/2026", mm_dd_yyyy: "12/18/2026", yyyy_mm_dd: "2026-12-18" } as const;
export type DateFormat = keyof typeof DATE_FORMATS;
export type TimeFormat = "24h" | "12h";
export type TimePrefs = { timezone: Timezone; dateFormat: DateFormat; timeFormat: TimeFormat };
export const DEFAULT_TIME: TimePrefs = { timezone: "Asia/Dubai", dateFormat: "d_mon_y", timeFormat: "24h" };

/** Formats an ISO time the way this person chose (UAE time and "18 Dec 2026, 14:05" by default). */
export function formatTimeFor(iso: string | null | undefined, p: TimePrefs = DEFAULT_TIME, withTime = true): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: p.timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  const mon = new Intl.DateTimeFormat("en-GB", { timeZone: p.timezone, month: "short" }).format(d);
  const date = p.dateFormat === "dd_mm_yyyy" ? `${parts.day}/${parts.month}/${parts.year}` : p.dateFormat === "mm_dd_yyyy" ? `${parts.month}/${parts.day}/${parts.year}` : p.dateFormat === "yyyy_mm_dd" ? `${parts.year}-${parts.month}-${parts.day}` : `${Number(parts.day)} ${mon} ${parts.year}`;
  if (!withTime) return date;
  const h = Number(parts.hour);
  const time = p.timeFormat === "12h" ? `${h % 12 || 12}:${parts.minute} ${h < 12 ? "am" : "pm"}` : `${parts.hour}:${parts.minute}`;
  return `${date}, ${time}`;
}
export const timezoneLabel = (tz: Timezone) => TIMEZONES.find(([z]) => z === tz)?.[1] ?? tz;
