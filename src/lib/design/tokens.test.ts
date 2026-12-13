import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AA, COLOUR_TOKENS, contrast } from "./tokens";

const css = readFileSync(join(__dirname, "../../app/globals.css"), "utf8");

describe("design tokens", () => {
  it("match the stylesheet exactly", () => {
    for (const t of COLOUR_TOKENS) expect(css, t.token).toContain(`--color-${t.token}: ${t.hex};`);
  });

  it("computes WCAG contrast correctly", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrast("#00843d", "#ffffff").toFixed(2)).toBe("4.81"); // brand doc, C-11
    expect(contrast("#b42318", "#ffffff").toFixed(2)).toBe("6.57"); // C-35
    expect(contrast("#ff0000", "#ffffff").toFixed(2)).toBe("4.00");
  });

  it("every colour used for text passes AA on white", () => {
    for (const t of COLOUR_TOKENS) {
      if (t.text === "none") continue;
      expect(contrast(t.hex, "#ffffff"), t.token).toBeGreaterThanOrEqual(AA[t.text]);
    }
  });

  it("brand red is never marked as body text (fails AA for normal text)", () => {
    const red = COLOUR_TOKENS.find((t) => t.token === "brand-red")!;
    expect(contrast(red.hex, "#ffffff")).toBeLessThan(AA.body);
    expect(red.text).toBe("large");
  });

  it("green and danger text stay readable on their tints", () => {
    expect(contrast("#006b31", "#e6f2ea")).toBeGreaterThanOrEqual(AA.body);
    expect(contrast("#b42318", "#fdecea")).toBeGreaterThanOrEqual(AA.body);
    expect(contrast("#8a5a00", "#fff4db")).toBeGreaterThanOrEqual(AA.body);
  });
});
