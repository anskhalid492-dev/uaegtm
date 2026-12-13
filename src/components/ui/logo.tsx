// UAEGTM logo (C-37, Hoist Monogram). Source of truth for shapes: scripts/brand/generate.py.
// Rules: docs/brand/brand.md#logo. Never recolour, stretch or rebuild it by hand.
import { cx } from "./cx";

type Tone = "light" | "dark";

/** The symbol on its own: red hoist stem, green base, ink stem with a rising cut. */
export function LogoSymbol({ size = 24, tone = "light", title, className }: { size?: number; tone?: Tone; title?: string; className?: string }) {
  const ink = tone === "dark" ? "#FFFFFF" : "#171717";
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={cx("shrink-0", className)}
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
    >
      <rect x="0" y="0" width="13" height="48" fill="#FF0000" />
      <rect x="13" y="35" width="35" height="13" fill="#00843D" />
      <polygon points="35,9 48,0 48,35 35,35" fill={ink} />
    </svg>
  );
}

/**
 * Symbol + wordmark. `size` is the wordmark's font size in px; the symbol is 1.5x the cap height
 * and the gap 0.6x, matching public/brand/lockup.svg. The name is real text, so it reads out as "UAEGTM".
 */
export function Logo({ size = 18, tone = "light", className }: { size?: number; tone?: Tone; className?: string }) {
  const cap = size * 0.698; // IBM Plex Sans cap height
  return (
    <span className={cx("inline-flex items-center", className)} style={{ gap: Math.round(cap * 0.6) }}>
      <LogoSymbol size={Math.round(cap * 1.5)} tone={tone} />
      <span
        className={tone === "dark" ? "text-white" : "text-ink"}
        style={{ fontSize: size, fontWeight: 600, letterSpacing: "0.02em", lineHeight: 1 }}
      >
        UAEGTM
      </span>
    </span>
  );
}
