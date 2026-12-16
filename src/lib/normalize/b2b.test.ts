import { describe, expect, it } from "vitest";
import type { GeoIndex } from "@/lib/reference/geography";
import { normalizeName } from "@/lib/reference/normalize";
import type { CategoryIndex } from "@/lib/reference/taxonomy";
import { countryCode, emailKind, functionOf, linkedinSlug, normalizeB2B, seniorityOf, sizeBand } from "./b2b";

const geo: GeoIndex = new Map([
  [normalizeName("Dubai"), [{ placeId: "p-dubai", emirateCode: "AE-DU", kind: "city", name: "Dubai" }]],
  [normalizeName("Abu Dhabi"), [{ placeId: "p-auh", emirateCode: "AE-AZ", kind: "city", name: "Abu Dhabi" }]],
]);
const categories: CategoryIndex = new Map([["information technology and services", { action: "map", nodeId: "ind-it" }]]);
const ctx = { geo, categories, year: 2026 };

// Synthetic values only (reserved example domains, fictional numbers).
const row = (over: Record<string, unknown> = {}) => ({
  "person.first_name": "Sara",
  "person.last_name": "Example",
  "person.title": "Head of Sales",
  "person.email": "sara.example@example.com",
  "person.email_status_source": "Verified",
  "person.linkedin_url": "https://www.linkedin.com/in/sara-example-synthetic",
  "person.city": "Dubai",
  "person.country": "United Arab Emirates",
  "company.name": "Example Trading L.L.C",
  "company.name_for_emails": "Example Trading",
  "company.domain": "example.com",
  "company.linkedin_url": "https://www.linkedin.com/company/example-trading-synthetic",
  "company.phone": "+97140000001",
  "company.employees": "800",
  "company.annual_revenue": "12000000",
  "company.industry": "Information Technology and Services",
  "company.country": "United Arab Emirates",
  "company.city": "Abu Dhabi",
  "company.keywords": ["B2B Software", "b2b software", "Logistics"],
  "company.technologies": ["Salesforce", "Google Analytics"],
  ...over,
});

describe("B2B normaliser", () => {
  it("keeps originals and marks how derived values were obtained", () => {
    const d = normalizeB2B(row(), ctx);
    expect(d.contact).toMatchObject({ fullName: "Sara Example", title: "Head of Sales", seniority: "head", seniorityMethod: "rule", function: "sales", functionMethod: "rule", department: null, country: "AE", emirate: "AE-DU", placeId: "p-dubai", linkedinSlug: "sara-example-synthetic", emailStatusSource: "verified" });
    expect(d.company).toMatchObject({ name: "Example Trading L.L.C", nameNormalized: "example trading", altName: null, domain: "example.com", linkedinSlug: "example-trading-synthetic", employees: 800, sizeBand: "501-1000", annualRevenue: 12000000, industryCode: "ind-it", hqCountry: "AE", hqEmirate: "AE-AZ", hqPlaceId: "p-auh" });
    expect(d.company!.tags).toEqual([
      { kind: "keyword", name: "b2b software", label: "B2B Software" },
      { kind: "keyword", name: "logistics", label: "Logistics" },
      { kind: "technology", name: "salesforce", label: "Salesforce" },
      { kind: "technology", name: "google analytics", label: "Google Analytics" },
    ]);
    expect(d.problems).toEqual([]);
  });

  it("uses the file's seniority and department when given", () => {
    const d = normalizeB2B(row({ "person.seniority": "C suite", "person.department": "master_finance" }), ctx);
    expect(d.contact).toMatchObject({ seniority: "c_suite", seniorityMethod: "source", function: "finance", functionMethod: "source", department: "finance", departmentMethod: "source" });
  });

  it("separates individual, generic and personal emails", () => {
    expect(normalizeB2B(row(), ctx).points.find((p) => p.kind === "email")).toMatchObject({ owner: "contact", role: "work_email" });
    expect(normalizeB2B(row({ "person.email": "info@example.com" }), ctx).points.find((p) => p.kind === "email")).toMatchObject({ owner: "company", role: "generic_email" });
    expect(normalizeB2B(row({ "person.email": "sara.example@gmail.com" }), ctx).points.find((p) => p.kind === "email")).toMatchObject({ owner: "contact", role: "personal" });
  });

  it("never presents the company number as a direct line", () => {
    const same = normalizeB2B(row({ "person.phone": "+97140000001" }), ctx).points.filter((p) => p.kind === "phone");
    expect(same).toEqual([expect.objectContaining({ owner: "company", role: "switchboard" })]);
    const own = normalizeB2B(row({ "person.phone": "+971500000001" }), ctx).points.filter((p) => p.kind === "phone");
    expect(own.map((p) => [p.owner, p.role])).toEqual([["company", "switchboard"], ["contact", "direct_phone"]]);
  });

  it("leaves unreadable values empty and reports them", () => {
    const d = normalizeB2B(row({ "company.employees": "about 50", "company.founded_year": 2091, "company.country": "Atlantis", "person.title": "Wizard" }), ctx);
    expect(d.company).toMatchObject({ employees: null, sizeBand: null, foundedYear: null, hqCountry: null });
    expect(d.contact).toMatchObject({ seniority: null, function: null });
    expect(d.problems.map((p) => p.code).sort()).toEqual(["out_of_range", "unknown_country", "unreadable_number"]);
  });

  it("keeps the alternative company name only when it really differs", () => {
    expect(normalizeB2B(row({ "company.name_for_emails": "ExTr" }), ctx).company!.altName).toBe("ExTr");
  });

  it("rules", () => {
    expect(seniorityOf(null, "Founder & CEO").value).toBe("founder");
    expect(seniorityOf(null, "Chief Financial Officer").value).toBe("c_suite");
    expect(seniorityOf(null, "Partner Manager").value).toBe("manager");
    expect(seniorityOf(null, "Senior Associate Partner").value).toBe("partner");
    expect(seniorityOf(null, "Vice President, Operations").value).toBe("vp");
    expect(seniorityOf(null, "Sales Intern").value).toBe("intern");
    expect(seniorityOf("unknown-thing", null)).toEqual({ value: null, method: null });
    expect(functionOf(null, "Business Development Manager").value).toBe("business_development");
    expect(functionOf(null, "HR Business Partner").value).toBe("human_resources");
    expect(functionOf(null, "Managing Director").value).toBe("executive");
    expect(linkedinSlug("http://www.linkedin.com/in/J%C3%B6rg-Example", "in")).toBe("jörg-example");
    expect(linkedinSlug("https://www.linkedin.com/company/x", "in")).toBeNull();
    expect(emailKind("sales-team@example.com")).toMatchObject({ generic: false });
    expect(emailKind("customer.service@example.com")).toMatchObject({ generic: true });
    expect(countryCode("United Kingdom")).toBe("GB");
    expect(countryCode("UAE")).toBe("AE");
    expect(countryCode("in")).toBe("IN");
    expect(sizeBand(1)).toBe("1-10");
    expect(sizeBand(10001)).toBe("10001+");
  });
});
