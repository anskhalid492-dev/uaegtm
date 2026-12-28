import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AA, contrast } from "./tokens";

// The admin design language (globals.css `.admin-ui`): every text colour must pass AA on every surface it sits on.
const css = readFileSync(join(__dirname, "../../app/globals.css"), "utf8");
const block = css.slice(css.indexOf(".admin-ui {"), css.indexOf("}", css.indexOf(".admin-ui {")));
const v = (name: string) => {
  const m = block.match(new RegExp(`--${name}: (#[0-9a-f]{6});`));
  if (!m) throw new Error(`missing --${name}`);
  return m[1];
};

describe("admin theme", () => {
  it("uses the approved palette for the rail and primary colour (C-102)", () => {
    expect(v("admin-rail")).toBe("#244b3b");
    expect(v("color-brand-green")).toBe("#244b3b");
    expect(v("color-ink")).toBe("#30342d");
  });

  it("page text passes AA on the canvas, white and surface", () => {
    for (const bg of [v("admin-canvas"), "#ffffff", v("color-surface"), v("color-brand-green-tint")])
      for (const fg of [v("color-ink"), v("color-muted"), v("color-brand-green")]) expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(AA.body);
  });

  it("sidebar text passes AA in every state", () => {
    for (const bg of [v("admin-rail"), v("admin-rail-hover"), v("admin-rail-active")])
      for (const fg of [v("admin-rail-text"), v("admin-rail-muted"), "#ffffff"]) expect(contrast(fg, bg), `${fg} on ${bg}`).toBeGreaterThanOrEqual(AA.body);
  });
});
