// Small presentational cells for search results. They only restyle values the search service returned:
// no logos, records or counts are invented. A monogram is the name's first letter (never a logo), and
// colours come from a stable hash of the text, so the same name or industry always looks the same.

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

/** The UAE flag, drawn (emoji flags don't show on every system). */
export function UaeFlag() {
  return (
    <svg aria-hidden width="20" height="14" viewBox="0 0 20 14" className="shrink-0 overflow-hidden rounded-[2px] ring-1 ring-black/10">
      <rect width="20" height="14" fill="#fff" />
      <rect width="20" height="4.67" fill="#00732f" />
      <rect y="9.33" width="20" height="4.67" fill="#000" />
      <rect width="5.5" height="14" fill="#ff0000" />
    </svg>
  );
}

/**
 * Where a record is: the emirate (with the UAE flag) when known, otherwise the country (with its
 * two-letter code, since only the UAE flag is drawn), otherwise "—".
 */
export function Place({ emirate, countryCode, countryName }: { emirate: string | null; countryCode: string | null; countryName: string | null }) {
  const uae = emirate !== null || countryCode?.toUpperCase() === "AE";
  const label = emirate ?? countryName;
  if (!label) return <span className="text-muted">—</span>;
  return (
    <span className="flex min-w-0 items-center gap-2" title={label}>
      {uae ? (
        <UaeFlag />
      ) : countryCode ? (
        <span aria-hidden className="grid h-[14px] w-5 shrink-0 place-items-center rounded-[2px] bg-[#eef1ef] text-[8.5px] font-bold tracking-wide text-[#4a524e] ring-1 ring-black/5">
          {countryCode.toUpperCase().slice(0, 2)}
        </span>
      ) : null}
      <span className="truncate">{label}</span>
    </span>
  );
}
