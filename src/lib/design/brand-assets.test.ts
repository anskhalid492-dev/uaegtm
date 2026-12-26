import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../../..");
const brand = join(root, "public/brand");
// Approved brand palette (C-102): Olive Forest, Sage, Warm Charcoal, Cream, White.
const BRAND_COLOURS = new Set(["#244B3B", "#DCE5D5", "#30342D", "#F5EFE3", "#FFFFFF"]);

describe("brand assets (C-102)", () => {
  it("ships the complete set", () => {
    const expected = [
      "symbol.svg", "symbol-on-dark.svg", "symbol-black.svg", "symbol-white.svg",
      "wordmark.svg", "wordmark-on-dark.svg", "lockup.svg", "lockup-on-dark.svg", "lockup-black.svg", "lockup-white.svg",
      "lockup-stacked.svg", "lockup-stacked-on-dark.svg", "lockup-stacked-black.svg", "lockup-stacked-white.svg",
      "app-icon.svg", "app-icon-dark.svg", "favicon.svg", "favicon-16.svg", "favicon-32.svg",
      "app-icon-192.png", "app-icon-512.png", "apple-touch-icon.png", "social-avatar.png", "social-avatar-dark.png",
      "lockup-email@2x.png", "symbol-48@2x.png", "og-image.png",
    ];
    for (const f of expected) expect(existsSync(join(brand, f)), f).toBe(true);
    for (const f of ["favicon.ico", "icon.svg", "apple-icon.png"]) expect(existsSync(join(root, "src/app", f)), f).toBe(true);
  });

  it("SVGs use only brand colours, have a viewBox and contain no scripts, fonts or external links", () => {
    for (const f of readdirSync(brand).filter((x) => x.endsWith(".svg"))) {
      const s = readFileSync(join(brand, f), "utf8");
      expect(s, f).toMatch(/viewBox="-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+"/);
      expect(s, f).not.toMatch(/<script|<text|font-family|href=|<image/i);
      for (const c of s.match(/#[0-9a-f]{6}\b/gi) ?? []) expect(BRAND_COLOURS.has(c.toUpperCase()), `${f}: ${c}`).toBe(true);
    }
  });

  it("the in-app symbol is the Gateway, matching the asset geometry (C-139)", async () => {
    const { GATE, TILE } = await import("@/components/ui/logo-paths");
    const sym = readFileSync(join(brand, "symbol.svg"), "utf8");
    expect(sym).toContain(TILE);
    for (const d of GATE) expect(sym).toContain(d);
    expect(readFileSync(join(root, "src/components/ui/logo.tsx"), "utf8")).toContain("d={TILE}");
  });

  it("the app favicon is the brand favicon", () => {
    expect(readFileSync(join(root, "src/app/icon.svg"), "utf8")).toBe(readFileSync(join(brand, "favicon.svg"), "utf8"));
  });
});
