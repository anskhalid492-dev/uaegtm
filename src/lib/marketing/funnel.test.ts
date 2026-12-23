import { describe, expect, it } from "vitest";
import { FUNNELS, SHARED } from "./funnel";
import { copyFor } from "./inventory";

const text = (v: unknown): string[] => (typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(text) : v && typeof v === "object" ? Object.values(v).flatMap(text) : []);
const BANNED = /\b(discover|unlock(?!ed|s)|empower|supercharge|transform|ready-made|guarantee|accurate data|\d+% )/i;

describe("full-funnel pages (C-106)", () => {
  for (const f of FUNNELS) {
    it(`${f.key}: headline marks are exact phrases`, () => {
      expect(copyFor(f.key).h1).toContain(f.mark);
      for (const s of [f.problem, f.get, f.audiences, f.find, f.demo, f.final]) expect(s.title).toContain(s.mark);
    });

    it(`${f.key}: copy avoids banned words and claims`, () => {
      for (const t of text(f)) expect(t, t).not.toMatch(BANNED);
    });

    it(`${f.key}: samples carry no contact values`, () => {
      const all = [...text({ ...f.preview, csvName: "" }), ...text(f.heroWindow), ...text(f.demo)].join("\n");
      expect(all).not.toMatch(/@/);
      expect(all).not.toMatch(/\+971|\b05\d[\s-]?\d{3}/);
      for (const d of all.match(/\b[a-z0-9-]+\.[a-z]{2,}\b/gi) ?? []) expect(d, d).toMatch(/\.example$/);
      expect(f.preview.csv[0].join(" ")).toMatch(/FICTIONAL DEMONSTRATION DATA/);
    });

    it(`${f.key}: FAQ answers the brief's required questions`, () => {
      const qs = f.faqs.map((q) => q.q);
      expect(qs).toContain("Can I request a custom list?");
      expect(qs.some((q) => /export/i.test(q))).toBe(true);
      expect(f.scenarios).toHaveLength(5);
    });
  }

  it("shared facts never present unavailable delivery as live", () => {
    expect(SHARED.delivery.filter((d) => d.status === "available").map((d) => d.name)).toEqual(["Saved lists", "Habibi"]);
    for (const t of text(SHARED)) expect(t, t).not.toMatch(BANNED);
  });
});
