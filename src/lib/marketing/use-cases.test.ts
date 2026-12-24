import { describe, expect, it } from "vitest";
import { FILTER_NAMES } from "./industry-pages";
import { copyFor } from "./inventory";
import { pageFor } from "./site-map";
import { USE_CASES } from "./use-cases";

// Use case pages (C-126): real filter names only, distinct FAQs, real related pages, fictional records only.
describe("use case pages", () => {
  it("has the twelve pages from the brief at short addresses", () => {
    expect(USE_CASES).toHaveLength(12);
    for (const u of USE_CASES) expect(copyFor(u.key).path).toBe(`/use-cases/${u.key}`);
  });

  it("uses only the app's own filter names for each search", () => {
    for (const u of USE_CASES) {
      const groups: [keyof typeof FILTER_NAMES, string[]][] = [
        ...u.fit.map((f) => [f.kind, f.filters] as [keyof typeof FILTER_NAMES, string[]]),
        [u.build.kind, u.build.filters],
        [u.workflow.kind, u.workflow.criteria],
      ];
      for (const [kind, filters] of groups) for (const f of filters) expect(FILTER_NAMES[kind], `${u.key}: ${f}`).toContain(f.split(":")[0]);
    }
  });

  it("highlights a phrase that is really in each headline", () => {
    for (const u of USE_CASES) {
      expect(copyFor(u.key).h1, u.key).toContain(u.mark);
      expect(u.situation.title, u.key).toContain(u.situation.mark);
      expect(u.closing.title, u.key).toContain(u.closing.mark);
    }
  });

  it("asks and answers different questions on every page, and closes differently", () => {
    const qs = USE_CASES.flatMap((u) => u.faqs.map((f) => f.q.toLowerCase()));
    expect(new Set(qs).size).toBe(qs.length);
    expect(new Set(USE_CASES.map((u) => u.closing.title)).size).toBe(12);
    for (const u of USE_CASES) expect(u.faqs.length, u.key).toBeGreaterThanOrEqual(6);
  });

  it("links only to live pages", () => {
    for (const u of USE_CASES) {
      const keys = [...u.related.products, ...u.related.industries, ...u.related.roles, ...u.related.emirates, ...u.related.cases];
      for (const k of keys) expect(pageFor(k)?.live, `${u.key} -> ${k}`).toBe(true);
      expect(u.related.cases, u.key).not.toContain(u.key);
    }
  });

  it("shows no counts, prices, real contact values or claims it contacts anyone", () => {
    for (const u of USE_CASES) {
      const text = JSON.stringify(u);
      expect(text, u.key).not.toMatch(/AED\s*\d|\d+\s*credits?\b|@|\+971\s?\d|\b\d{1,3}(,\d{3})+\s+(companies|businesses|records)/i);
      expect(text, u.key).not.toMatch(/we (email|call|message|contact) /i);
      for (const r of u.workflow.rows) expect(r.on.join(" "), u.key).not.toMatch(/\d/);
    }
  });
});
