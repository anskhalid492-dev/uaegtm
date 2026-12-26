import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { WALKTHROUGH } from "./home";
import { LIVE_PATHS } from "./site-map";

const words = (s: string) => s.trim().split(/\s+/).length;

describe("How UAEGTM works (C-145)", () => {
  it("has four stages in order, each with its highlight inside its headline", () => {
    expect(WALKTHROUGH.map((s) => s.n)).toEqual(["01", "02", "03", "04"]);
    for (const s of WALKTHROUGH) expect(s.title, s.n).toContain(s.mark);
  });

  it("keeps each stage short: one line of at most 26 words, one 'instead' line and three short details", () => {
    for (const s of WALKTHROUGH) {
      expect(words(s.body), s.n).toBeLessThanOrEqual(26);
      expect(words(s.instead), s.n).toBeLessThanOrEqual(20);
      expect(s.instead, s.n).toMatch(/^Instead of /);
      expect(s.details, s.n).toHaveLength(3);
      for (const d of s.details) expect(words(d), d).toBeLessThanOrEqual(4);
    }
  });

  it("names no prices or invented numbers, no banned phrases, and never claims a gap proves need", () => {
    const all = WALKTHROUGH.flatMap((s) => [s.title, s.body, s.instead, s.note ?? "", ...s.details, ...s.examples.map((e) => e.label)]).join(" ");
    expect(all).not.toMatch(/AED|\d+\s*credits?\b|\d+%|discover|unlock(?!ed)|empower|supercharge|transform|ready-made|guarantee|next level|everything you need/i);
    expect(WALKTHROUGH[2].note).toMatch(/not proof/);
  });

  it("links only to real destinations", () => {
    const appRoutes = ["/app/search", "/app/companies", "/app/opportunities", "/app/lists"];
    for (const l of WALKTHROUGH.flatMap((s) => [s.link, ...s.examples])) {
      if (l.app) {
        const [route, query] = l.path.split("?");
        expect(appRoutes, l.label).toContain(route);
        for (const k of new URLSearchParams(query ?? "").keys()) expect(["q", "emirate", "has", "has_not"], l.label).toContain(k);
      } else expect(LIVE_PATHS, l.label).toContain(l.path.split("#")[0]);
    }
  });

  it("uses the real screens shipped with the site", () => {
    for (const f of ["market", "market-sm", "discover", "discover-sm", "discover-profile", "opportunity", "opportunity-sm", "workflow", "workflow-sm", "workflow-export"]) {
      expect(existsSync(path.join(process.cwd(), "public/marketing/how", `${f}.webp`)), f).toBe(true);
    }
  });
});
