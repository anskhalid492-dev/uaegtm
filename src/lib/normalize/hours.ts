// Opening hours → structured times (rule "hours"). Nothing is guessed: a day that can't be read is
// left out and reported, never filled from another day.

export type DayHours = { weekday: number; opens: string | null; closes: string | null; is24h: boolean; closed: boolean };
export type HoursResult = { hours: DayHours[]; unreadable: number[] };

export const WEEKDAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
const DAY_INDEX = new Map<string, number>(
  WEEKDAYS.flatMap((d, i) => [
    [d, i + 1],
    [d.slice(0, 3), i + 1],
    [d.slice(0, 2), i + 1],
  ]),
);
DAY_INDEX.set("tues", 2);
DAY_INDEX.set("thur", 4);
DAY_INDEX.set("thurs", 4);

/** Every kind of space (incl. U+202F narrow no-break, U+00A0, U+2009) to a plain space. */
const spaces = (s: string) => s.replace(/[\s  -​  　]+/g, " ").trim();

const TIME = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/i;
type T = { h: number; m: number; mer: "am" | "pm" | null };

function parseTime(s: string): T | null {
  const m = s.trim().match(TIME);
  if (!m) return null;
  const h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const mer = m[3] ? (m[3].toLowerCase().startsWith("a") ? "am" : "pm") : null;
  if (min > 59 || (mer ? h < 1 || h > 12 : h > 24)) return null;
  return { h, m: min, mer };
}

const to24 = (t: T, mer: "am" | "pm" | null): number | null => {
  if (!mer) return t.h * 60 + t.m;
  const h = t.h % 12 + (mer === "pm" ? 12 : 0);
  return h * 60 + t.m;
};
const fmt = (mins: number) => `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

/** One range "6 AM–11 PM", "6–11 AM", "10–1 PM", "18:00-02:00". */
function parseRange(s: string): { opens: string; closes: string } | null {
  const parts = s.split(/\s*(?:–|—|-|to)\s*/i);
  if (parts.length !== 2) return null;
  const a = parseTime(parts[0]);
  const b = parseTime(parts[1]);
  if (!a || !b) return null;
  if (!!a.mer !== !!b.mer && !b.mer) return null; // "6 AM–11" is not a format we know
  let start = to24(a, a.mer ?? b.mer);
  const end = to24(b, b.mer);
  if (start === null || end === null) return null;
  // Shared meridiem ("10–1 PM"): if the start would come after the end, it's the morning.
  if (!a.mer && b.mer === "pm" && start > end) start = to24(a, "am")!;
  if (start === end && !(start === 0)) return null;
  // A close at midnight is written 24:00, so it sorts after the opening time.
  const closes = end === 0 || (b.mer === null && b.h === 24) ? "24:00" : fmt(end);
  return { opens: fmt(start), closes };
}

/** The hours of one day, e.g. "6 AM–12 PM, 4–10 PM", "Open 24 hours", "Closed". */
export function parseDay(weekday: number, raw: string): DayHours[] | null {
  const s = spaces(raw).toLowerCase();
  if (!s) return null;
  if (/^(open )?24 ?(hours|hrs|h)$|^24\/7$/.test(s)) return [{ weekday, opens: null, closes: null, is24h: true, closed: false }];
  if (/^closed$/.test(s)) return [{ weekday, opens: null, closes: null, is24h: false, closed: true }];
  const out: DayHours[] = [];
  for (const piece of s.split(/\s*[,;/]\s*|\s+and\s+/)) {
    const r = parseRange(piece);
    if (!r) return null;
    out.push({ weekday, ...r, is24h: false, closed: false });
  }
  return out.length ? out : null;
}

/** Per-day values keyed by day name (the source's Monday…Sunday columns). */
export function parsePerDay(days: Partial<Record<(typeof WEEKDAYS)[number], string>>): HoursResult {
  const hours: DayHours[] = [];
  const unreadable: number[] = [];
  WEEKDAYS.forEach((d, i) => {
    const v = days[d];
    if (v === undefined || !spaces(v)) return;
    const r = parseDay(i + 1, v);
    if (r) hours.push(...r);
    else unreadable.push(i + 1);
  });
  return { hours, unreadable };
}

/** A combined text: "Monday: 6 AM–11 PM; Tuesday: …", "Mon-Fri: 9 AM–5 PM | Sat: Closed", or one line for every day. */
export function parseCombined(raw: string): HoursResult {
  const s = spaces(raw);
  const dayWord = "(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)[a-z]*";
  const segRe = new RegExp(`(${dayWord})(?:\\s*(?:–|—|-|to)\\s*(${dayWord}))?\\s*:?\\s*`, "gi");
  const marks = [...s.matchAll(segRe)].filter((m) => m.index === 0 || /[\s;|,\n]/.test(s[m.index! - 1]));
  if (!marks.length) {
    // No day names: the same hours every day ("Open 24 hours").
    const r = parseDay(1, s);
    if (!r) return { hours: [], unreadable: [1, 2, 3, 4, 5, 6, 7] };
    return { hours: [1, 2, 3, 4, 5, 6, 7].flatMap((d) => r.map((h) => ({ ...h, weekday: d }))), unreadable: [] };
  }
  const hours: DayHours[] = [];
  const unreadable = new Set<number>();
  marks.forEach((m, i) => {
    const from = DAY_INDEX.get(m[2].toLowerCase()) ?? DAY_INDEX.get(m[2].toLowerCase().slice(0, 3));
    const toWord = m[4]?.toLowerCase();
    const to = toWord ? (DAY_INDEX.get(toWord) ?? DAY_INDEX.get(toWord.slice(0, 3))) : from;
    const end = i + 1 < marks.length ? marks[i + 1].index! : s.length;
    const value = s.slice(m.index! + m[0].length, end).replace(/[\s;|,]+$/, "");
    if (!from || !to) return;
    const days: number[] = [];
    for (let d = from; ; d = (d % 7) + 1) {
      days.push(d);
      if (d === to || days.length > 7) break;
    }
    for (const d of days) {
      const r = parseDay(d, value);
      if (r) hours.push(...r);
      else unreadable.add(d);
    }
  });
  return { hours, unreadable: [...unreadable].sort() };
}
