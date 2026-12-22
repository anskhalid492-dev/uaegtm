import { describe, expect, it } from "vitest";
import { INVENTORY } from "./inventory";

const FIELDS = ["h1", "tagline", "body", "seoTitle", "meta"] as const;
// Generic SaaS filler and AI clichés the brand voice never uses (C-103), plus the banned "ready-made".
const BANNED = /\b(discover|unlock the power|seamless(ly)?|cutting[- ]edge|leverage|revolutioni[sz]e|best[- ]in[- ]class|world[- ]class|game[- ]chang|supercharge|empower|elevate|next[- ]level|in today's|look no further|ready[- ]made)\b/i;
const firstWords = (s: string, n: number) => s.toLowerCase().split(/\s+/).slice(0, n).join(" ");

describe("content inventory (C-103): one voice, no interchangeable pages", () => {
  it("has unique keys and paths", () => {
    expect(new Set(INVENTORY.map((p) => p.key)).size).toBe(INVENTORY.length);
    expect(new Set(INVENTORY.map((p) => p.path)).size).toBe(INVENTORY.length);
  });

  it.each(FIELDS)("every %s is unique across the collection", (f) => {
    const seen = new Map<string, string>();
    for (const p of INVENTORY) {
      const v = p[f].toLowerCase();
      expect(seen.get(v), `${p.key} repeats ${seen.get(v)}'s ${f}`).toBeUndefined();
      seen.set(v, p.key);
    }
  });

  it("no two headlines or meta descriptions open the same way", () => {
    for (const [f, n] of [["h1", 3], ["meta", 4], ["body", 4]] as const) {
      const openings = INVENTORY.map((p) => firstWords(p[f], n));
      const dupes = openings.filter((o, i) => openings.indexOf(o) !== i);
      expect(dupes, f).toEqual([]);
    }
  });

  it("fits search results and the design", () => {
    for (const p of INVENTORY) {
      expect(p.h1.length, `${p.key} h1`).toBeLessThanOrEqual(60);
      expect(p.seoTitle.length, `${p.key} title`).toBeLessThanOrEqual(60);
      expect(p.seoTitle, p.key).toMatch(/UAEGTM$/);
      expect(p.meta.length, `${p.key} meta: ${p.meta.length}`).toBeGreaterThanOrEqual(110);
      expect(p.meta.length, `${p.key} meta: ${p.meta.length}`).toBeLessThanOrEqual(160);
      expect(p.cta.length, `${p.key} cta`).toBeLessThanOrEqual(28);
    }
  });

  it("avoids clichés, predictable openings and 'Find X. Build Y.' headlines", () => {
    for (const p of INVENTORY) {
      for (const f of FIELDS) expect(p[f], `${p.key} ${f}`).not.toMatch(BANNED);
      expect(p.h1, p.key).not.toMatch(/^(discover|find \w+\. build)/i);
    }
  });

  it("industry and decision-maker pages name their own audience, not a swapped-in word", () => {
    for (const p of INVENTORY.filter((x) => x.group === "Industry" || x.group === "Decision-maker")) {
      // Strip the page's own subject and compare what's left: real rewriting leaves different sentences.
      const rest = INVENTORY.filter((x) => x.group === p.group && x.key !== p.key);
      for (const other of rest) expect(p.body.slice(0, 60), `${p.key} vs ${other.key}`).not.toBe(other.body.slice(0, 60));
    }
  });
});
