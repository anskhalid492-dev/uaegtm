import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { COMPETITORS, competitorFor, UAEGTM_FACTS } from "./compare";
import { copyFor } from "./inventory";
import { LIVE_PATHS } from "./site-map";

const BANNED = /\b(discover|unlock the power|seamless(ly)?|cutting[- ]edge|leverage|revolutioni[sz]e|best[- ]in[- ]class|world[- ]class|game[- ]chang|supercharge|empower|elevate|next[- ]level|ready[- ]made|most accurate|guaranteed)\b/i;
const text = (c: (typeof COMPETITORS)[number]) => [c.answer, c.pick.uaegtm, c.pick.them, ...c.rows.flatMap((r) => [r.label, r.uaegtm, r.them]), ...c.why.flatMap((w) => [w.title, w.body]), c.demo.title, c.demo.line, ...c.scenarios.flatMap((s) => [s.who, s.why]), ...c.faqs.flatMap((f) => [f.q, f.a]), c.pricing.model, ...c.pricing.detail];

describe("comparison pages (C-136)", () => {
  it("covers exactly the five competitors in the brief, each at /compare/<slug> and in the sitemap", () => {
    expect(COMPETITORS.map((c) => c.slug)).toEqual(["lusha", "apollo", "cognism", "adapt", "gulfleads"]);
    for (const c of COMPETITORS) {
      expect(copyFor(c.key).path).toBe(`/compare/${c.slug}`);
      expect(LIVE_PATHS).toContain(`/compare/${c.slug}`);
      expect(competitorFor(c.slug)).toBe(c);
    }
    expect(competitorFor("zoominfo")).toBeUndefined();
  });

  it("paints a phrase that is really in the H1", () => {
    for (const c of COMPETITORS) expect(copyFor(c.key).h1, c.slug).toContain(c.mark);
  });

  it("has 6 to 8 unique FAQs, 3 scenarios, 4 reasons and a full table on every page", () => {
    const allQ = COMPETITORS.flatMap((c) => c.faqs.map((f) => f.q));
    expect(new Set(allQ).size).toBe(allQ.length);
    for (const c of COMPETITORS) {
      expect(c.faqs.length, c.slug).toBeGreaterThanOrEqual(6);
      expect(c.faqs.length, c.slug).toBeLessThanOrEqual(8);
      expect(c.scenarios).toHaveLength(3);
      expect(c.why).toHaveLength(4);
      expect(c.rows.length).toBeGreaterThanOrEqual(7);
      for (const r of c.rows) expect(r.uaegtm && r.them, `${c.slug} ${r.label}`).toBeTruthy();
    }
  });

  it("backs every competitor with an official source and the founder's logo file", () => {
    for (const c of COMPETITORS) {
      expect(c.sources.some((s) => !s.secondHand), `${c.slug} needs an official source`).toBe(true);
      for (const s of c.sources) expect(s.url).toMatch(/^https:\/\//);
      expect(c.checked).toMatch(/\d{1,2} \w+ 20\d\d/);
      expect(c.logo.src).toBe(`/brand/compare/${c.slug}.png`);
      expect(existsSync(join(process.cwd(), "public", c.logo.src)), c.logo.src).toBe(true);
    }
  });

  it("keeps sourcing notes and dates off the page copy", () => {
    for (const c of COMPETITORS) for (const t of text(c)) expect(t, c.slug).not.toMatch(/reported|read on|couldn't be read|20\d\d/i);
  });

  it("never invents numbers about UAEGTM: no counts, prices or ratings on its side", () => {
    for (const v of Object.values(UAEGTM_FACTS)) expect(v).not.toMatch(/\d/);
    for (const c of COMPETITORS) {
      for (const r of c.rows) expect(r.uaegtm, `${c.slug} ${r.label}`).not.toMatch(/\d|AED|%/);
      for (const w of c.why) expect(w.body, c.slug).not.toMatch(/AED|\d+%/);
    }
  });

  it("keeps the brand voice: no clichés, no superlatives, no 'doesn't contact anyone' disclaimers", () => {
    for (const c of COMPETITORS) {
      for (const t of text(c)) {
        expect(t, c.slug).not.toMatch(BANNED);
        expect(t, c.slug).not.toMatch(/doesn't (send|contact)|never contacts/i);
        expect(t, c.slug).not.toMatch(/\b(gemini|openai|gpt-)/i);
      }
    }
  });

  it("uses only fictional demo records, with real filter names", () => {
    const names = { companies: ["Industry", "HQ emirate", "Company size", "Has"], people: ["Job titles", "Industry", "Location", "Employer size"], local: ["Category", "Emirate", "Area", "Doesn't have", "Has"] };
    for (const c of COMPETITORS) {
      for (const f of c.demo.filters) expect(names[c.demo.search], `${c.slug}: ${f}`).toContain(f.split(":")[0]);
      for (const [, line] of c.demo.rows) expect(line).not.toMatch(/@|\+971|\d{7,}/);
    }
  });
});
