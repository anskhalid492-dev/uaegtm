import { describe, expect, it } from "vitest";
import { DEMO, FAQS, matches, TYPES, typeFilters, typeHref } from "./opportunity";

// Opportunity Finder marketing page (C-120): every type is a real app search, the demo follows the app's rules,
// and nothing claims scores, prices or intent.
describe("Opportunity Finder page content", () => {
  it("has six types, each a real Opportunity Finder search with the app's filter names", () => {
    expect(TYPES).toHaveLength(6);
    for (const t of TYPES) {
      expect(typeHref("", t), t.key).toMatch(/^\/app\/opportunities\?[a-z_=,&%A-Z0-9-]+$/);
      expect(t.has.some((c) => t.not.includes(c)), `${t.key}: a channel can't be in both`).toBe(false);
      for (const f of typeFilters(t)) expect(["Keywords", "Emirate", "Area", "Has", "Doesn't have"], `${t.key}: ${f}`).toContain(f.split(": ")[0]);
    }
  });

  it("gives every type at least one matching demonstration business, all fictional", () => {
    for (const t of TYPES) expect(DEMO.some((b) => matches(b, t)), t.key).toBe(true);
    expect(JSON.stringify(DEMO)).not.toMatch(/@|\+971|\d{7,}/);
  });

  it("answers ten FAQs without prices, scores or promised intent", () => {
    expect(FAQS).toHaveLength(10);
    for (const f of FAQS) expect(`${f.q} ${f.a}`).not.toMatch(/AED\s*\d|\d+\s*credits?\b|\bscore[sd]?\b(?! businesses)|guarantee|ready to buy|ready-made/i);
  });
});
