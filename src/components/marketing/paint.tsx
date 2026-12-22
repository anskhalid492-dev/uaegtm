import type { CSSProperties, ReactNode } from "react";
import { cx } from "@/components/ui";

// Painted-marker highlight behind the key phrase of a heading (C-98, C-99). It is a background, so
// it repeats on every line when the words wrap (box-decoration-break: clone). Paint colours keep ink
// text at 10:1 or better. `under` draws the stroke below the words: for white text on deep green.
const PAINT = { emerald: "#9FDDB6", lime: "#C3EC8E", yellow: "#F7D46A", purple: "#CDBFF5", red: "#F6B3B0" } as const;
export type PaintTone = keyof typeof PAINT;

// Three hand-drawn shapes with uneven edges, so neighbouring sections don't look stamped.
const SHAPES = [
  "M6 22c40-9 118-15 196-16 66-1 132 2 190 9 5 1 7 5 6 9-1 5 1 9-2 13-3 5-9 6-15 6-58 3-120 5-182 6-62 1-121 2-182 1-7 0-12-4-12-10 0-4 2-7 1-11-1-3 0-6 0-7z",
  "M3 14c22-6 70-9 130-10 80-2 170 0 252 6 8 1 13 6 12 13l-2 9c0 6 2 11-3 15-6 4-18 5-30 5-90 2-190 3-290 1-40-1-64-2-68-8-3-5-1-10-2-16-1-6-3-12 1-15z",
  "M10 30c50-11 130-17 220-16 60 1 110 4 160 11 5 1 6 6 3 9-6 7-3 12-8 16-4 3-12 3-20 3-70 1-160 4-250 4-40 0-80-1-102-4-6-1-7-6-4-10 3-5-4-9 1-13z",
];

const stroke = (fill: string, shape: number) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 60' preserveAspectRatio='none'><path fill='${fill}' d='${SHAPES[shape % SHAPES.length]}'/></svg>`,
  )}")`;

export function Paint({ children, tone = "yellow", shape = 0, under, className }: { children: ReactNode; tone?: PaintTone; shape?: number; under?: boolean; className?: string }) {
  const style: CSSProperties = {
    backgroundImage: stroke(PAINT[tone], shape),
    backgroundRepeat: "no-repeat",
    backgroundSize: under ? "100% 0.24em" : "100% 0.66em",
    backgroundPosition: under ? "0 100%" : "0 86%",
    paddingBottom: under ? "0.12em" : undefined,
    boxDecorationBreak: "clone",
    WebkitBoxDecorationBreak: "clone",
  };
  return (
    <span className={cx("px-[0.1em]", className)} style={style}>
      {children}
    </span>
  );
}
