import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LOCKUP, WORDMARK_GLYPHS } from "./logo-paths";

const brand = (f: string) => readFileSync(join(process.cwd(), "public/brand", f), "utf8");

describe("logo (C-37 symbol + C-42 wordmark)", () => {
  it("has the six letters plus the red triangle, in brand colours", () => {
    expect(WORDMARK_GLYPHS.map((g) => g.glyph)).toEqual(["u", "a", "atri", "e", "g", "t", "m"]);
    expect(WORDMARK_GLYPHS.filter((g) => g.role === "red").map((g) => g.glyph)).toEqual(["atri"]);
    expect(WORDMARK_GLYPHS.filter((g) => g.role === "green").map((g) => g.glyph)).toEqual(["g", "t", "m"]);
  });

  it("the component and every lockup/wordmark file draw the same paths (regenerate, never hand-edit)", () => {
    for (const f of ["lockup.svg", "lockup-on-dark.svg", "lockup-black.svg", "lockup-white.svg", "wordmark.svg", "wordmark-on-dark.svg", "wordmark-black.svg", "wordmark-white.svg"]) {
      const svg = brand(f);
      for (const g of WORDMARK_GLYPHS) expect(svg, `${f} ${g.glyph}`).toContain(`d="${g.d}"`);
    }
    expect(brand("lockup.svg")).toContain(`viewBox="0 0 ${LOCKUP.width} ${LOCKUP.height}"`);
  });

  it("keeps the symbol unchanged", () => {
    expect(brand("symbol.svg")).toContain('points="35,9 48,0 48,35 35,35"');
    expect(brand("lockup.svg")).toContain('points="35,9 48,0 48,35 35,35"');
  });
});
