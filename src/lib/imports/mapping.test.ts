import { describe, expect, it } from "vitest";
import { catalogFor, normalizeHeader, suggestMappings } from "./catalog";
import { applyTemplate, initialFileMapping, toTemplate, validateFileMapping, validateTemplateMapping } from "./mapping";

// Header rows from the founder's sample files (docs/data/sample-profile-2026-12-12.md).
const B2B_HEADERS = [
  "First Name", "Last Name", "Title", "Company", "Company Name for Emails", "Email", "Email Status", "# Employees", "Industry",
  "Keywords", "Person Linkedin Url", "Website", "Company Linkedin Url", "Facebook Url", "Twitter Url", "City", "State", "Country",
  "Company Address", "Company City", "Company State", "Company Country", "Company Phone", "SEO Description", "Technologies", "Annual Revenue",
];

describe("catalogue", () => {
  it("has unique keys and no synonym claimed by two fields of the same product", () => {
    for (const p of ["b2b", "local"] as const) {
      const fields = catalogFor(p);
      expect(new Set(fields.map((f) => f.key)).size).toBe(fields.length);
      const seen = new Map<string, string>();
      for (const f of fields)
        for (const s of f.synonyms) {
          const n = normalizeHeader(s);
          const other = seen.get(n);
          expect(other === undefined || other === f.key, `${p}: "${s}" in ${f.key} and ${other}`).toBe(true);
          seen.set(n, f.key);
        }
    }
  });

  it("normalises headers", () => {
    expect(normalizeHeader("Person Linkedin Url")).toBe("personlinkedinurl");
    expect(normalizeHeader("# Employees")).toBe("employees");
    expect(normalizeHeader(" Sales & Marketing ")).toBe("salesandmarketing");
  });
});

describe("suggestMappings", () => {
  it("maps every column of the B2B sample with high confidence", () => {
    const s = suggestMappings("b2b", B2B_HEADERS);
    expect(s.every((x) => x?.confidence === "high")).toBe(true);
    expect(s[15]?.target).toBe("person.city");
    expect(s[19]?.target).toBe("company.city");
  });

  it("gives a field to a filled column rather than an empty one with the same meaning", () => {
    // Founder's Google Maps export: "City" is empty, "Municipality" holds the city.
    const s = suggestMappings("local", ["City", "Municipality"], [0, 34]);
    expect(s.map((x) => x?.target ?? null)).toEqual([null, "business.city"]);
  });

  it("uses each target once and leaves unknown columns unmatched", () => {
    const s = suggestMappings("local", ["Phone", "phone", "Logo URL", "Email 1"]);
    expect(s.map((x) => x?.target ?? null)).toEqual(["business.phone", null, null, "business.email"]);
  });

  it("offers medium-confidence matches for close multi-word headers only", () => {
    const s = suggestMappings("b2b", ["Company Linkedin Profile Url", "Name of Thing"]);
    expect(s[0]).toEqual({ target: "company.linkedin_url", confidence: "medium" });
    expect(s[1]).toBeNull();
  });
});

describe("file mappings", () => {
  const headers = ["Name", "Phone", "Logo URL", "Notes"];

  it("starts with suggestions and keeps everything else as extra", () => {
    const m = initialFileMapping("local", headers);
    expect(m.columns.map((c) => c.action)).toEqual(["map", "map", "extra", "extra"]);
  });

  it("accepts a complete mapping and rejects gaps, renames, unknown or duplicate targets", () => {
    const good = initialFileMapping("local", headers);
    expect(validateFileMapping("local", headers, good).ok).toBe(true);
    expect(validateFileMapping("local", headers, { columns: good.columns.slice(1) }).ok).toBe(false);
    const renamed = { columns: good.columns.map((c, i) => (i === 2 ? { ...c, header: "Other" } : c)) };
    expect(validateFileMapping("local", headers, renamed).ok).toBe(false);
    const unknown = { columns: good.columns.map((c, i) => (i === 3 ? { ...c, action: "map", target: "person.email" } : c)) };
    expect(validateFileMapping("local", headers, unknown).ok).toBe(false);
    const dup = { columns: good.columns.map((c, i) => (i === 3 ? { ...c, action: "map", target: "business.name" } : c)) };
    const r = validateFileMapping("local", headers, dup);
    expect(!r.ok && r.errors[0]).toMatch(/both mapped/);
    expect(validateFileMapping("local", headers, null).ok).toBe(false);
  });
});

describe("templates", () => {
  it("round-trips and re-applies by header, even when columns move", () => {
    const m = initialFileMapping("local", ["Name", "Phone", "Notes"]);
    m.columns[2] = { index: 2, header: "Notes", action: "ignore" };
    const t = toTemplate(m);
    expect(validateTemplateMapping("local", JSON.parse(JSON.stringify(t)))).toEqual(t);

    const { mapping, matched } = applyTemplate("local", ["notes", "NEW column", "Phone", "Name"], t);
    expect(matched).toBe(3);
    expect(mapping.columns.map((c) => c.action)).toEqual(["ignore", "extra", "map", "map"]);
  });

  it("never applies the same target twice", () => {
    const t = { catalogVersion: 1, columns: [{ header: "Biz", action: "map" as const, target: "business.name" }] };
    const { mapping } = applyTemplate("local", ["Name", "Biz"], t);
    expect(mapping.columns.filter((c) => c.action === "map" && c.target === "business.name")).toHaveLength(1);
  });

  it("rejects malformed templates", () => {
    expect(validateTemplateMapping("local", { catalogVersion: 1, columns: [] })).toBeNull();
    expect(validateTemplateMapping("local", { catalogVersion: 1, columns: [{ header: "x", action: "map", target: "nope" }] })).toBeNull();
    expect(validateTemplateMapping("local", "x")).toBeNull();
  });
});
