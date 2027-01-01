// Small presentational cells for search results. They only restyle values the search service returned:
// no logos, records or counts are invented. A monogram is the name's first letter (never a logo), and
// colours come from a stable hash of the text, so the same name or industry always looks the same.

import { FLAG_CODES } from "./flag-codes";

const TONES = [
  { bg: "#e5f3ea", fg: "#0b5d2e" }, // forest
  { bg: "#e8effa", fg: "#1f4f8f" }, // blue
  { bg: "#f0eafb", fg: "#5b3a9c" }, // violet
  { bg: "#fdf1dc", fg: "#8a4b00" }, // amber
  { bg: "#e2f4f3", fg: "#0f5f5b" }, // teal
  { bg: "#fbe9ee", fg: "#9b2449" }, // rose
] as const;

/** Stable tone for a piece of text (FNV-1a hash). Every pair passes WCAG AA for small text. */
export function toneFor(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return TONES[(h >>> 0) % TONES.length];
}

/** The first letter or digit of a name, for a monogram. */
export function initialOf(name: string) {
  const m = name.trim().match(/[\p{L}\p{N}]/u);
  return m ? m[0].toUpperCase() : "?";
}

/** A letter tile beside a company name. Decorative: the name next to it is the label. */
export function Monogram({ name, size = 32 }: { name: string; size?: number }) {
  const t = toneFor(name);
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-lg font-bold"
      style={{ width: size, height: size, background: t.bg, color: t.fg, fontSize: Math.round(size * 0.5) }}
    >
      {initialOf(name)}
    </span>
  );
}

/** An industry as a soft pill, cut to one line with the full name as a tooltip. */
export function IndustryPill({ label }: { label: string }) {
  const t = toneFor(label);
  return (
    <span className="inline-block max-w-[11.5rem] truncate rounded-full px-2.5 py-[3px] align-middle text-[12px] font-semibold leading-4" style={{ background: t.bg, color: t.fg }} title={label}>
      {label}
    </span>
  );
}

/** A country's flag from public/flags, or its code in a small box when there is no drawing for it. */
export function Flag({ code }: { code: string }) {
  const c = code.toUpperCase();
  if (FLAG_CODES.has(c))
    // eslint-disable-next-line @next/next/no-img-element -- a 20px static SVG; next/image adds nothing here
    return <img src={`/flags/${c}.svg`} alt="" width={20} height={14} loading="lazy" decoding="async" className="h-[14px] w-5 shrink-0 rounded-[2px] object-cover ring-1 ring-black/10" />;
  return (
    <span aria-hidden className="grid h-[14px] w-5 shrink-0 place-items-center rounded-[2px] bg-[#eef1ef] text-[8.5px] font-bold tracking-wide text-[#4a524e] ring-1 ring-black/5">
      {c.slice(0, 2)}
    </span>
  );
}

/** A place name with its country's flag (profile pages). */
export function FlagLabel({ label, code }: { label: string; code: string | null }) {
  return (
    <span className="inline-flex items-center gap-2">
      {code && <Flag code={code} />}
      {label}
    </span>
  );
}

/** Where a record is: the emirate (UAE flag) when known, otherwise the country with its flag, otherwise "—". */
export function Place({ emirate, countryCode, countryName, city }: { emirate: string | null; countryCode: string | null; countryName: string | null; city?: string | null }) {
  const code = emirate !== null ? "AE" : countryCode;
  // The city as the source gave it comes first (C-164); the emirate or country when there is none.
  const region = emirate ?? countryName;
  const label = city && region && city.toLowerCase() !== region.toLowerCase() ? `${city}, ${region}` : (city ?? region);
  if (!label) return <span className="text-muted">—</span>;
  return (
    <span className="flex min-w-0 items-center gap-2" title={label}>
      {code && <Flag code={code} />}
      <span className="truncate">{label}</span>
    </span>
  );
}
