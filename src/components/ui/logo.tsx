// UAEGTM logo: Hoist Monogram symbol (C-37) + custom lowercase wordmark (C-42).
// Source of truth for shapes: scripts/brand/generate.py and scripts/brand/wordmark.py.
// Rules: docs/brand/brand.md#logo. Never recolour, stretch, retype or rebuild it by hand.
import { cx } from "./cx";
import { LOCKUP, WORDMARK_GLYPHS } from "./logo-paths";

type Tone = "light" | "dark";
const RED = "#FF0000";
const GREEN = "#00843D";
const inkFor = (tone: Tone) => (tone === "dark" ? "#FFFFFF" : "#171717");

function SymbolShapes({ ink }: { ink: string }) {
  return (
    <>
      <rect x="0" y="0" width="13" height="48" fill={RED} />
      <rect x="13" y="35" width="35" height="13" fill={GREEN} />
      <polygon points="35,9 48,0 48,35 35,35" fill={ink} />
    </>
  );
}

/** The symbol on its own: red hoist stem, green base, ink stem with a rising cut. */
export function LogoSymbol({ size = 24, tone = "light", title, className }: { size?: number; tone?: Tone; title?: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={cx("shrink-0", className)}
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
    >
      <SymbolShapes ink={inkFor(tone)} />
    </svg>
  );
}

/**
 * Symbol + wordmark, exactly as public/brand/lockup.svg. `size` sets the symbol's height in px
 * (`size * 1.05`, so older call sites keep their visual weight). The g's descender hangs below the
 * symbol without taking layout space, so the logo lines up with text and icons by the symbol.
 * Reads out as "UAEGTM".
 */
export function Logo({ size = 18, tone = "light", className }: { size?: number; tone?: Tone; className?: string }) {
  const symbol = Math.round(size * 1.05);
  const k = symbol / LOCKUP.symbol.size;
  const ink = inkFor(tone);
  const fill = { ink, red: RED, green: GREEN };
  const height = LOCKUP.height * k;
  return (
    <svg
      role="img"
      aria-label="UAEGTM"
      viewBox={`${LOCKUP.x} ${LOCKUP.y} ${LOCKUP.width} ${LOCKUP.height}`}
      width={Math.round(LOCKUP.width * k)}
      height={height}
      className={cx("shrink-0 overflow-visible", className)}
      style={{ marginBottom: -(height - symbol) }}
    >
      <g transform={`translate(${LOCKUP.symbol.x} ${LOCKUP.symbol.y}) scale(${LOCKUP.symbol.size / 48})`}>
        <SymbolShapes ink={ink} />
      </g>
      {WORDMARK_GLYPHS.map((g) => (
        <path key={g.glyph} fillRule="evenodd" fill={fill[g.role]} d={g.d} />
      ))}
    </svg>
  );
}
