import { describe, expect, it } from "vitest";
import { WALKTHROUGH } from "./home";
import { LIVE_PATHS } from "./site-map";

const words = (s: string) => s.trim().split(/\s+/).length;

describe("How UAEGTM works (C-110)", () => {
  it("has five steps in order, each with its highlight inside its headline", () => {
    expect(WALKTHROUGH.map((s) => s.n)).toEqual(["01", "02", "03", "04", "05"]);
    for (const s of WALKTHROUGH) expect(s.title, s.n).toContain(s.mark);
  });

  it("keeps each step short: one line of at most 22 words and three short details (C-112)", () => {
    for (const s of WALKTHROUGH) {
      expect(words(s.body), s.n).toBeLessThanOrEqual(22);
      expect(s.details, s.n).toHaveLength(3);
      for (const d of s.details) expect(words(d), d).toBeLessThanOrEqual(4);
    }
  });

  it("names no prices or invented numbers, and no banned phrases", () => {
    const all = WALKTHROUGH.flatMap((s) => [s.title, s.body, ...s.details]).join(" ");
    expect(all).not.toMatch(/AED|\d+\s*credits?\b|\d+%|discover|unlock(?!ed)|empower|supercharge|transform|ready-made/i);
  });

  it("links only to real destinations", () => {
    for (const { link } of WALKTHROUGH) {
      if (link.app) expect(link.path, link.label).toMatch(/^\/app\/[a-z-]+$/);
      else if (link.path.startsWith("#")) expect(["#pricing"]).toContain(link.path);
      else expect(LIVE_PATHS, link.label).toContain(link.path.split("#")[0]);
    }
  });
});
