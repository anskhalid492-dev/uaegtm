import { describe, expect, it } from "vitest";
import { WALKTHROUGH } from "./home";
import { LIVE_PATHS } from "./site-map";

const words = (s: string) => s.trim().split(/\s+/).length;

describe("How UAEGTM works (C-110)", () => {
  it("has five steps in order, each with its highlight inside its headline", () => {
    expect(WALKTHROUGH.map((s) => s.n)).toEqual(["01", "02", "03", "04", "05"]);
    for (const s of WALKTHROUGH) expect(s.title, s.n).toContain(s.mark);
  });

  it("explains each step in 60 to 100 words, with an example and three or four details", () => {
    for (const s of WALKTHROUGH) {
      expect(words(s.body), s.n).toBeGreaterThanOrEqual(60);
      expect(words(s.body), s.n).toBeLessThanOrEqual(100);
      expect(s.example.length, s.n).toBeGreaterThan(40);
      expect(s.details.length, s.n).toBeGreaterThanOrEqual(3);
      expect(s.details.length, s.n).toBeLessThanOrEqual(4);
    }
  });

  it("names no prices or invented numbers, and no banned phrases", () => {
    const all = WALKTHROUGH.flatMap((s) => [s.title, s.body, s.example, ...s.details]).join(" ");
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
