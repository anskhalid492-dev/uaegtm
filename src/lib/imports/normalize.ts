// Value normalisation for imports. Each function returns the cleaned value, or a
// problem code when the value can't be used. Nothing is guessed: a value that
// can't be cleaned with confidence is reported, not invented.

import { parsePhoneNumberFromString } from "libphonenumber-js/min";

export type Problem =
  | "invalid_email"
  | "invalid_phone"
  | "scientific_notation"
  | "invalid_url"
  | "invalid_number"
  | "invalid_boolean"
  | "invalid_date"
  | "out_of_range"
  | "unknown_emirate"
  | "too_long";

export type Clean<T> = { ok: true; value: T } | { ok: false; problem: Problem };

const ok = <T>(value: T): Clean<T> => ({ ok: true, value });
const bad = (problem: Problem): Clean<never> => ({ ok: false, problem });

const SCIENTIFIC = /^[-+]?\d+(\.\d+)?[eE][-+]?\d+$/;
export const MAX_TEXT = 2000;

/** Trims, collapses inner whitespace, removes the Excel "store as text" apostrophe. */
export function cleanText(v: string): string {
  return v.replace(/^'/, "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/\s+/g, " ").trim();
}

export function text(v: string): Clean<string> {
  const t = cleanText(v);
  return t.length > MAX_TEXT ? bad("too_long") : ok(t);
}

const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,}$/;

export function email(v: string): Clean<string> {
  const e = cleanText(v).replace(/^mailto:/i, "").toLowerCase();
  return e.length <= 254 && EMAIL.test(e) ? ok(e) : bad("invalid_email");
}

/**
 * UAE-first phone normalisation to E.164 (+971…). Numbers written without a
 * country code are read as UAE numbers. Scientific notation is refused: Excel has
 * already dropped digits, so the real number can't be recovered.
 */
export function phone(v: string): Clean<string> {
  const raw = cleanText(v).replace(/^tel:/i, "");
  if (SCIENTIFIC.test(raw)) return bad("scientific_notation");
  const digits = raw.replace(/[^\d+]/g, "").replace(/^00/, "+");
  const candidate = /^971\d{8,9}$/.test(digits) ? `+${digits}` : digits;
  // "(212) 352-3200" is North American formatting: read it as +1, not as a UAE number.
  const region = /^\(\d{3}\)\s?\d{3}-\d{4}$/.test(raw) ? "US" : "AE";
  const parsed = parsePhoneNumberFromString(candidate, region);
  return parsed?.isValid() ? ok(parsed.number) : bad("invalid_phone");
}

/** A website as a normalised https URL plus its bare domain (no "www."). */
export function website(v: string): Clean<{ url: string; domain: string }> {
  let s = cleanText(v);
  if (!s || /\s/.test(s)) return bad("invalid_url");
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname)) return bad("invalid_url");
    const domain = u.hostname.toLowerCase().replace(/^www\./, "");
    const path = u.pathname === "/" ? "" : u.pathname.replace(/\/$/, "");
    return ok({ url: `${u.protocol}//${u.hostname.toLowerCase()}${path}${u.search}`, domain });
  } catch {
    return bad("invalid_url");
  }
}

/** Social / profile URL: same checks as a website, kept as a URL. */
export function url(v: string): Clean<string> {
  const w = website(v);
  return w.ok ? ok(w.value.url) : w;
}

/** LinkedIn URLs normalised for matching: https://www.linkedin.com/in/<slug> (or /company/<slug>). */
export function linkedin(v: string): Clean<string> {
  const w = website(v);
  if (!w.ok) return w;
  const m = w.value.url.match(/linkedin\.com\/(in|company|school|pub)\/([^/?#]+)/i);
  if (!m) return w.value.domain.endsWith("linkedin.com") ? ok(w.value.url) : bad("invalid_url");
  return ok(`https://www.linkedin.com/${m[1].toLowerCase()}/${decodeURIComponent(m[2]).toLowerCase()}`);
}

export function number(v: string): Clean<number> {
  const s = cleanText(v).replace(/,/g, "");
  if (SCIENTIFIC.test(s)) return bad("scientific_notation");
  const n = Number(s);
  return s !== "" && Number.isFinite(n) ? ok(n) : bad("invalid_number");
}

export function integer(v: string): Clean<number> {
  const n = number(v);
  if (!n.ok) return n;
  return Number.isInteger(n.value) ? n : bad("invalid_number");
}

export function boolean(v: string): Clean<boolean> {
  const s = cleanText(v).toLowerCase();
  if (["true", "yes", "y", "1"].includes(s)) return ok(true);
  if (["false", "no", "n", "0"].includes(s)) return ok(false);
  return bad("invalid_boolean");
}

/** Splits "a, b; c | d" into unique trimmed values. */
export function list(v: string): Clean<string[]> {
  const items = [...new Set(cleanText(v).split(/\s*[,;|]\s*/).filter(Boolean))];
  return items.join(", ").length > MAX_TEXT ? bad("too_long") : ok(items);
}

export function coordinate(v: string, axis: "lat" | "lng"): Clean<number> {
  const n = number(v);
  if (!n.ok) return n;
  const limit = axis === "lat" ? 90 : 180;
  return Math.abs(n.value) <= limit ? n : bad("out_of_range");
}

export function date(v: string): Clean<string> {
  const s = cleanText(v);
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dmy = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); // UAE writes day first
  const [y, m, d] = iso ? [iso[1], iso[2], iso[3]] : dmy ? [dmy[3], dmy[2].padStart(2, "0"), dmy[1].padStart(2, "0")] : [];
  if (!y) return bad("invalid_date");
  const out = `${y}-${m}-${d}`;
  const t = new Date(`${out}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === out ? ok(out) : bad("invalid_date");
}

// Emirates: ISO 3166-2:AE codes, matched from English and Arabic names and common variants.
const EMIRATE_NAMES: Array<[string, string[]]> = [
  ["AE-AZ", ["abu dhabi", "abudhabi", "abu zabi", "auh", "أبوظبي", "أبو ظبي", "ابوظبي", "ابو ظبي"]],
  ["AE-DU", ["dubai", "dubayy", "dxb", "دبي"]],
  ["AE-SH", ["sharjah", "ash shariqah", "shj", "الشارقة", "الشارقه"]],
  ["AE-AJ", ["ajman", "عجمان"]],
  ["AE-UQ", ["umm al quwain", "umm al qaiwain", "umm al-quwain", "uaq", "أم القيوين", "ام القيوين"]],
  ["AE-RK", ["ras al khaimah", "ras al-khaimah", "ras al khaima", "rak", "رأس الخيمة", "راس الخيمة"]],
  ["AE-FU", ["fujairah", "al fujairah", "fujeirah", "الفجيرة"]],
];
const emirateKey = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^\p{L}]+/gu, "");
const EMIRATES = new Map(EMIRATE_NAMES.flatMap(([code, names]) => names.map((n) => [emirateKey(n), code] as const)));

export function emirate(v: string): Clean<string> {
  const k = emirateKey(cleanText(v).replace(/\b(emirate|emirate of|uae|united arab emirates)\b/gi, ""));
  const code = EMIRATES.get(k);
  return code ? ok(code) : bad("unknown_emirate");
}

// Legal suffixes stripped from company names for matching only (CLAUDE.md §8).
const LEGAL_SUFFIXES = [
  "l\\.?l\\.?c\\.?", "fz-?llc", "fze", "fzco", "fz", "dmcc", "est\\.?", "establishment", "pjsc", "p\\.?s\\.?c\\.?", "ltd\\.?", "limited",
  "inc\\.?", "co\\.?", "company", "sole proprietorship", "llp", "plc", "gmbh", "s\\.?a\\.?",
];
const SUFFIX_RE = new RegExp(`(?:[\\s,.-]+(?:${LEGAL_SUFFIXES.join("|")}))+\\s*$`, "i");

/** Company name reduced for matching: lower case, no punctuation or legal suffix. */
export function companyMatchKey(name: string): string {
  let s = cleanText(name).normalize("NFKC").toLowerCase().replace(/&/g, " and ");
  for (let i = 0; i < 3; i++) s = s.replace(SUFFIX_RE, "");
  return s.replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** Person or business name reduced for matching (case, punctuation, spacing). */
export const nameMatchKey = (name: string) => cleanText(name).normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
