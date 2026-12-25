import { describe, expect, it } from "vitest";
import { FILTER_NAMES } from "./industry-pages";
import { emirateHref, locationDemo, locationFaqs, locationShots } from "./location-pages";
import { LOCATION_CONTENT } from "./locations";

describe("emirate pages in the product theme (C-137)", () => {
  it("links every search with the app's own emirate parameter", () => {
    expect(emirateHref("", "local", "AE-DU")).toBe("/app/search?emirate=AE-DU");
    expect(emirateHref("https://app.uaegtm.com", "companies", "AE-AZ")).toBe("https://app.uaegtm.com/app/companies?emirate=AE-AZ");
  });

  it("uses only real Local business filter names in the step demo, ending on the emirate's own sample", () => {
    for (const l of LOCATION_CONTENT) {
      const d = locationDemo(l);
      for (const f of d.filters) expect(FILTER_NAMES.local, `${l.key}: ${f}`).toContain(f.split(":")[0]);
      expect(d.filters[0]).toBe(`Emirate: ${l.name}`);
      expect(d.rows).toHaveLength(l.sample.rows.length);
    }
  });

  it("shows only fictional records on example domains, all in the emirate", () => {
    for (const l of LOCATION_CONTENT) {
      const s = locationShots(l);
      for (const r of s.companies.rows) { expect(r.domain).toMatch(/\.example$/); expect(r.hq).toBe(l.name); }
      for (const r of s.local.rows) expect(r.website === null || r.website.endsWith(".example")).toBe(true);
      expect(s.people.rows.every((r) => r.location === l.name)).toBe(true);
    }
  });

  it("answers ten unique FAQs per emirate with no prices or counts", () => {
    for (const l of LOCATION_CONTENT) {
      const f = locationFaqs(l, "hello@example.com");
      expect(f, l.key).toHaveLength(10);
      expect(new Set(f.map((x) => x.q)).size).toBe(10);
      for (const x of f) expect(x.a).not.toMatch(/AED\s*\d|\d+\s*credits?\b|\d+%/i);
    }
  });
});
