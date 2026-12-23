import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FUNNELS, SHARED } from "./funnel";
import * as HERO from "./hero-previews";
import { copyFor } from "./inventory";

const text = (v: unknown): string[] => (typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(text) : v && typeof v === "object" ? Object.values(v).flatMap(text) : []);
const BANNED = /\b(discover|unlock(?!ed|s)|empower|supercharge|transform|ready-made|guarantee|accurate data|\d+% )/i;

describe("full-funnel pages (C-106)", () => {
  for (const f of FUNNELS) {
    it(`${f.key}: headline marks are exact phrases`, () => {
      expect(copyFor(f.key).h1).toContain(f.mark);
      for (const s of [f.get, f.audiences, f.demo, f.final]) expect(s.title).toContain(s.mark);
    });

    it(`${f.key}: copy avoids banned words and claims`, () => {
      for (const t of text(f)) expect(t, t).not.toMatch(BANNED);
    });

    it(`${f.key}: samples carry no contact values`, () => {
      const all = [...text({ ...f.preview, csvName: "" }), ...text(f.demo)].join("\n");
      expect(all).not.toMatch(/@/);
      expect(all).not.toMatch(/\+971|\b05\d[\s-]?\d{3}/);
      for (const d of all.match(/\b[a-z0-9-]+\.[a-z]{2,}\b/gi) ?? []) expect(d, d).toMatch(/\.example$/);
      expect(f.preview.csv[0].join(" ")).toMatch(/FICTIONAL DEMONSTRATION DATA/);
    });

    it(`${f.key}: FAQ answers the brief's required questions`, () => {
      const qs = f.faqs.map((q) => q.q);
      expect(qs).toContain("Can I request a custom list?");
      expect(qs.some((q) => /export/i.test(q))).toBe(true);
    });
  }

  it("hero previews (C-108) carry no contact values and only reserved example domains", () => {
    const all = text(HERO).join("\n");
    expect(all).not.toMatch(/@/);
    expect(all).not.toMatch(/\+971|\b05\d[\s-]?\d{3}/);
    for (const d of all.match(/\b[a-z0-9-]+\.[a-z]{2,}\b/gi) ?? []) expect(d, d).toMatch(/\.example$/);
    for (const f of FUNNELS) expect(f.label.length).toBeLessThanOrEqual(44);
    expect(new Set(FUNNELS.map((f) => f.sampleCta)).size).toBe(FUNNELS.length);
  });

  it("shared facts avoid banned words", () => {
    for (const t of text(SHARED)) expect(t, t).not.toMatch(BANNED);
  });

  it("every headline highlight is the Olive Forest box (C-107): no sage, cream or coloured-text highlights", () => {
    const dir = join(process.cwd(), "src/components/marketing");
    for (const file of readdirSync(dir).filter((n) => n.endsWith(".tsx"))) {
      const src = readFileSync(join(dir, file), "utf8");
      expect(src, file).not.toMatch(/<(Mark|Painted)[^>]*\btone=/);
      expect(src, file).not.toMatch(/<span className="text-sage">/);
    }
  });
});
