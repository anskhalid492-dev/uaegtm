import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GATE, LOCKUP, TILE, WORDMARK_GLYPHS } from "./logo-paths";

const brand = (f: string) => readFileSync(join(process.cwd(), "public/brand", f), "utf8");
const PALETTE = ["#244B3B", "#DCE5D5", "#30342D", "#F5EFE3", "#FFFFFF"];
const VERSIONS = ["", "-on-dark", "-black", "-white"];

describe("logo (C-102, C-139: Gateway symbol + the C-42 custom wordmark, approved palette)", () => {
  it("keeps the founder's custom letters: u, a (with its cut), e, g, t, m", () => {
    expect(WORDMARK_GLYPHS.map((g) => g.glyph)).toEqual(["u", "a", "atri", "e", "g", "t", "m"]);
    expect(WORDMARK_GLYPHS.filter((g) => g.role === "accent").map((g) => g.glyph)).toEqual(["atri", "g", "t", "m"]);
  });

  it("the component and every lockup/wordmark/symbol file draw the same shapes (regenerate, never hand-edit)", () => {
    for (const v of VERSIONS) {
      for (const f of [`lockup${v}.svg`, `lockup-stacked${v}.svg`]) {
        for (const g of WORDMARK_GLYPHS) expect(brand(f), `${f} ${g.glyph}`).toContain(`d="${g.d}"`);
        expect(brand(f), f).toContain(TILE);
        for (const d of GATE) expect(brand(f), f).toContain(d);
      }
      for (const g of WORDMARK_GLYPHS) expect(brand(`wordmark${v}.svg`)).toContain(`d="${g.d}"`);
      expect(brand(`symbol${v}.svg`)).toContain(TILE);
    }
    expect(brand("lockup.svg")).toContain(`viewBox="0 ${LOCKUP.y} ${LOCKUP.width} ${LOCKUP.height}"`);
  });

  it("uses only the approved palette: no flag red or green left anywhere", () => {
    for (const v of VERSIONS) for (const f of [`lockup${v}.svg`, `lockup-stacked${v}.svg`, `symbol${v}.svg`, `wordmark${v}.svg`]) {
      const colours = brand(f).match(/#[0-9A-Fa-f]{6}/g) ?? [];
      expect(colours.length, f).toBeGreaterThan(0);
      for (const c of colours) expect(PALETTE, `${f} ${c}`).toContain(c.toUpperCase());
    }
    for (const f of ["favicon.svg", "favicon-16.svg", "app-icon.svg", "app-icon-dark.svg"]) expect(brand(f)).not.toMatch(/#FF0000|#00843D/i);
  });

  it("one-colour versions cut the arches out of the tile, so they work on any background", () => {
    expect(brand("symbol-black.svg")).toContain('fill-rule="evenodd"');
    expect(brand("symbol-white.svg")).toContain('fill-rule="evenodd"');
  });
});
