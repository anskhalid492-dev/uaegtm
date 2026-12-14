// Matching keys for reference data: place names (English and Arabic) and category terms.
// Used only to compare values; the original spelling is always kept for display.

const ARABIC_DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g;

/** Arabic: strip diacritics/tatweel, unify alef/ya/ta marbuta forms. */
function arabic(s: string): string {
  return s
    .replace(ARABIC_DIACRITICS, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي");
}

const ORDINALS: Record<string, string> = { first: "1", second: "2", third: "3", fourth: "4", fifth: "5", one: "1", two: "2", three: "3" };

/**
 * "Al-Souq Al Kabeer", "al souq  al-kabeer" and "AL SOUQ AL KABEER" → "al souq al kabeer".
 * Ordinal words become digits ("Umm Hurair First" = "Umm Hurair 1").
 */
export function normalizeName(raw: string): string {
  const s = arabic(raw.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase())
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(/\s+/)
    .map((w) => ORDINALS[w] ?? w)
    .join(" ");
  return s;
}

/** Category terms: same rules, no ordinal rewriting. */
export function normalizeTerm(raw: string): string {
  return arabic(raw.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase())
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** The parts of a compound area value, e.g. "Al Souq Al Kabeer - Al Fahidi" → both names. */
export function nameParts(raw: string): string[] {
  const parts = raw.split(/\s+[-–—|/]\s+|,\s*/).map((p) => p.trim()).filter(Boolean);
  return parts.length > 1 ? parts : [];
}

export const isArabic = (s: string) => /[؀-ۿ]/.test(s);

/** URL-safe slug for taxonomy nodes. */
export function slugify(raw: string): string {
  return normalizeTerm(raw).replace(/\s+/g, "-").slice(0, 80) || "item";
}
