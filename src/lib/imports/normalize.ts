// Value normalisation for imports. Each function returns the cleaned value, or a
// problem code when the value can't be used. Nothing is guessed: a value that
// can't be cleaned with confidence is reported, not invented.

import { parsePhoneNumberFromString } from "libphonenumber-js/min";

export type Problem =
  | "invalid_email"
  | "placeholder_email"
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

/** Trims, collapses inner whitespace, removes the Excel "store as text" apostrophe, repairs garbled UTF-8. */
export function cleanText(v: string): string {
  return repairMojibake(v.replace(/^'/, "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/\s+/g, " ").trim());
}

// Windows-1252 bytes 0x80-0x9F and the characters they decode to; every other byte decodes to the same code point.
const CP1252_HIGH = "\u20ac\u0081\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u008d\u017d\u008f\u0090\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u009d\u017e\u0178";
const CP1252_BYTE = new Map<string, number>([...CP1252_HIGH].map((c, i) => [c, 0x80 + i]));
/** The marks of UTF-8 read as Windows-1252/Latin-1: "Ã©" for "é", "â€“" for "–", "Â " for a non-breaking space. */
export const MOJIBAKE = /Ã[\u0080-¿¡-ÿ\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u0192\u02c6\u02dc\u2013-\u2122]|â€[\u0080-¿\u2122\u0153\u009d\u201c\u201d\u02dc\u2018-\u201e\u2020-\u2026]|Â[\u0080-¿]/;
const UTF8 = new TextDecoder("utf-8", { fatal: true });

/**
 * Undoes one round of UTF-8 text decoded as Windows-1252 ("KÃ¸benhavn" back to "København").
 * Only when every character maps back to a byte and those bytes are valid UTF-8; otherwise the
 * value is returned unchanged, so text that merely looks odd is never altered (2026-12-29).
 */
export function repairMojibake(v: string): string {
  if (!MOJIBAKE.test(v)) return v;
  const bytes = new Uint8Array(v.length);
  for (let i = 0; i < v.length; i++) {
    const code = v.charCodeAt(i);
    const b = code < 0x80 || (code >= 0xa0 && code <= 0xff) ? code : (CP1252_BYTE.get(v[i]) ?? (code >= 0x80 && code <= 0x9f ? code : -1));
    if (b < 0) return v;
    bytes[i] = b;
  }
  try {
    const fixed = UTF8.decode(bytes);
    return fixed.length < v.length ? fixed : v;
  } catch {
    return v;
  }
}

/** A placeholder in place of a value ("-", "--", "N/A", "?"): treated as no value. */
export function isPlaceholder(v: string): boolean {
  const t = cleanText(v);
  return t !== "" && (/^[\p{P}\p{S}\s]+$/u.test(t) || /^n\/a$/i.test(t));
}

export function text(v: string): Clean<string> {
  const t = cleanText(v);
  return t.length > MAX_TEXT ? bad("too_long") : ok(t);
}

const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*\.[a-z]{2,}$/;

// Placeholder, test and junk addresses (C-158): template domains, reserved test names (RFC 2606),
// disposable inboxes, website tracking addresses and image file names that look like emails.
const PLACEHOLDER_DOMAINS = new Set([
  "abc.com", "xyz.com", "test.com", "sample.com", "domain.com", "domain.ae",
  "domainname.com", "yourdomain.com", "youremail.com", "yourmail.com", "yourcompany.com", "yourwebsite.com", "yoursite.com",
  "mysite.com", "website.com", "emailaddress.com", "yopmail.com", "mailinator.com", "sentry.io", "wixpress.com",
]);
const PLACEHOLDER_ADDRESSES = new Set(["filler@godaddy.com", "email@email.com", "name@email.com", "user@email.com"]);
const RESERVED_TLD = /\.(example|test|invalid|localhost)$/;
const FILE_TLD = /\.(png|jpe?g|gif|webp|svg|bmp|ico|css|js)$/;

/** True for addresses that are placeholders or junk, never a way to reach the business. */
const RESERVED_DOMAINS = new Set(["example.com", "example.org", "example.net"]);

/**
 * True for addresses that are placeholders or junk, never a way to reach anyone. allowReserved keeps
 * RFC 2606 test domains (example.com, *.example, *.test…): synthetic sources use them on purpose.
 */
export function isPlaceholderEmail(e: string, o: { allowReserved?: boolean } = {}): boolean {
  const domain = e.slice(e.lastIndexOf("@") + 1);
  const reserved = RESERVED_DOMAINS.has(domain) || [...RESERVED_DOMAINS].some((d) => domain.endsWith(`.${d}`)) || RESERVED_TLD.test(domain);
  if (reserved) return !o.allowReserved;
  return PLACEHOLDER_ADDRESSES.has(e) || PLACEHOLDER_DOMAINS.has(domain) || [...PLACEHOLDER_DOMAINS].some((d) => domain.endsWith(`.${d}`)) || FILE_TLD.test(domain);
}

/** Format only: any well-formed address (suppression and removal requests must accept every address). */
export function email(v: string): Clean<string> {
  // "%20info@…": a URL-encoded space left in front of the address by a website.
  const e = cleanText(v).replace(/^mailto:/i, "").replace(/^(%20)+/i, "").toLowerCase();
  return e.length <= 254 && EMAIL.test(e) ? ok(e) : bad("invalid_email");
}

/** An email to store as a contact value: well-formed and not a placeholder or junk address (C-158). */
export function contactEmail(v: string, o: { allowReserved?: boolean } = {}): Clean<string> {
  const e = email(v);
  if (!e.ok) return e;
  return isPlaceholderEmail(e.value, o) ? bad("placeholder_email") : e;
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
