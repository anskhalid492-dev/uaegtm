// UAEGTM logo (C-102; symbol C-139, site-wide 2026-12-26): the Gateway symbol + the custom C-42 wordmark.
// Source of truth for shapes: scripts/brand/generate.py (writes ./logo-paths.ts and public/brand/).
// Rules: docs/brand/brand.md#logo. Never recolour, stretch, retype or rebuild it by hand.
import { useId } from "react";
import { cx } from "./cx";
import { GATE, LOCKUP, TILE, WORDMARK_GLYPHS, WORDMARK_SHIFT } from "./logo-paths";

type Tone = "light" | "dark" | "mono";
const FOREST = "#244B3B";
const SAGE = "#DCE5D5";
const CHARCOAL = "#30342D";
const CREAM = "#F5EFE3";

/** light: on cream or white. dark: on Olive Forest or charcoal. mono: one colour, currentColor. */
const colours = (tone: Tone) =>
  tone === "dark"
    ? { tile: CREAM, tiers: [FOREST, CREAM, SAGE], ink: CREAM, accent: SAGE }
    : tone === "mono"
      ? { tile: "currentColor", tiers: null, ink: "currentColor", accent: "currentColor" }
      : { tile: FOREST, tiers: [CREAM, FOREST, SAGE], ink: CHARCOAL, accent: FOREST };

/** The Gateway: three receding arches on a superellipse tile, exactly as public/brand/symbol.svg. */
function SymbolShapes({ tone }: { tone: Tone }) {
  const c = colours(tone);
  const id = `gw${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <>
      <defs>
        <clipPath id={id}>
          <path d={TILE} />
        </clipPath>
      </defs>
      {c.tiers ? (
        <>
          <path fill={c.tile} d={TILE} />
          <g clipPath={`url(#${id})`}>
            {GATE.map((d, i) => <path key={d} fill={c.tiers![i]} d={d} />)}
          </g>
        </>
      ) : (
        <path fill={c.tile} fillRule="evenodd" clipPath={`url(#${id})`} d={TILE + GATE.join("")} />
      )}
    </>
  );
}

/** The symbol on its own: the Gateway tile. */
export function LogoSymbol({ size = 24, tone = "light", title, className }: { size?: number; tone?: Tone; title?: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={cx("shrink-0", className)}
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
    >
      <SymbolShapes tone={tone} />
    </svg>
  );
}

/**
 * Symbol + wordmark, exactly as public/brand/lockup.svg. `size` sets the symbol's height in px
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
