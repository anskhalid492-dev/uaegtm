// UAEGTM logo (C-102): the Arch symbol + the custom C-42 wordmark, recoloured to the approved palette.
// Source of truth for shapes: scripts/brand/generate.py (writes ./logo-paths.ts and public/brand/).
// Rules: docs/brand/brand.md#logo. Never recolour, stretch, retype or rebuild it by hand.
import { cx } from "./cx";
import { ARCH, DOT, DOT_PATH, LOCKUP, WORDMARK_GLYPHS, WORDMARK_SHIFT } from "./logo-paths";

type Tone = "light" | "dark" | "mono";
const FOREST = "#244B3B";
const SAGE = "#DCE5D5";
const CHARCOAL = "#30342D";
const CREAM = "#F5EFE3";

/** light: on cream or white. dark: on Olive Forest or charcoal. mono: one colour, currentColor. */
const colours = (tone: Tone) =>
  tone === "dark"
    ? { arch: SAGE, dot: FOREST, ink: CREAM, accent: SAGE }
    : tone === "mono"
      ? { arch: "currentColor", dot: null, ink: "currentColor", accent: "currentColor" }
      : { arch: FOREST, dot: SAGE, ink: CHARCOAL, accent: FOREST };

function SymbolShapes({ tone }: { tone: Tone }) {
  const c = colours(tone);
  if (!c.dot) return <path fill={c.arch} fillRule="evenodd" d={ARCH + DOT_PATH} />;
  return (
    <>
      <path fill={c.arch} d={ARCH} />
      <circle cx={DOT.cx} cy={DOT.cy} r={DOT.r} fill={c.dot} />
    </>
  );
}

/** The symbol on its own: a pointed arch holding one point (the buyer you found). */
export function LogoSymbol({ size = 24, tone = "light", title, className }: { size?: number; tone?: Tone; title?: string; className?: string }) {
  return (
    <svg
      viewBox="6 2 36 44"
      width={Math.round((size * 36) / 44)}
      height={size}
      className={cx("shrink-0", className)}
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
    >
      <SymbolShapes tone={tone} />
    </svg>
  );
}

/**
 * Symbol + wordmark, exactly as public/brand/lockup.svg. `size` sets the arch's height in px
 * (`size * 1.05`, so older call sites keep their visual weight). The g's descender hangs below
 * without taking layout space, so the logo lines up with text by the arch. Reads out as "UAEGTM".
 */
export function Logo({ size = 18, tone = "light", className }: { size?: number; tone?: Tone; className?: string }) {
  const arch = Math.round(size * 1.05);
  const k = arch / LOCKUP.archHeight;
  const height = LOCKUP.height * k;
  return (
    <svg
      role="img"
      aria-label="UAEGTM"
      viewBox={`${LOCKUP.x} ${LOCKUP.y} ${LOCKUP.width} ${LOCKUP.height}`}
      width={Math.round(LOCKUP.width * k)}
      height={height}
      className={cx("shrink-0 overflow-visible", className)}
      style={{ marginBottom: -(height - arch) }}
    >
      <g transform={`translate(${LOCKUP.symbol.x} ${LOCKUP.symbol.y}) scale(${LOCKUP.symbol.scale})`}>
        <SymbolShapes tone={tone} />
      </g>
      <g transform={`translate(${LOCKUP.wordX + WORDMARK_SHIFT} 0)`}>
        {WORDMARK_GLYPHS.map((g) => (
          <path key={g.glyph} fillRule="evenodd" fill={colours(tone)[g.role]} d={g.d} />
        ))}
      </g>
    </svg>
  );
}
