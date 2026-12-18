import { describe, expect, it } from "vitest";
import { parseCompanyQuery, parsePeopleQuery } from "./b2b-request";
import { companyQueryFromParams, formatRange, normalizeDomain, parseRange, peopleQueryFromParams, readFacet, toggleFacet, withParam } from "./url-state";
import { perPage, sortOf, titlesOf } from "./url-state";

const P = (s: string) => new URLSearchParams(s);

describe("search URL state", () => {
  it("reads include and exclude lists", () => {
    expect(readFacet(P("industry=logistics,retail&industry_not=oil"), "industry")).toEqual({ in: ["logistics", "retail"], out: ["oil"] });
    expect(readFacet(P("industry_not=oil"), "industry")).toEqual({ out: ["oil"] });
    expect(readFacet(P(""), "industry")).toBeUndefined();
  });

  it("parses and formats ranges, ignoring anything that isn't one", () => {
    expect(parseRange("10-500")).toEqual({ min: 10, max: 500 });
    expect(parseRange("10-")).toEqual({ min: 10 });
    expect(parseRange("-500")).toEqual({ max: 500 });
    for (const bad of ["", "-", "abc", "1-2-3", "-5-", "1.5-2"]) expect(parseRange(bad)).toBeUndefined();
    expect(formatRange(10, undefined)).toBe("10-");
    expect(formatRange(undefined, undefined)).toBe("");
  });

  it("normalises pasted domains to the stored form", () => {
    expect(normalizeDomain(" https://www.Acme.ae/about?x=1 ")).toBe("acme.ae");
    expect(normalizeDomain("sub.example.co.uk")).toBe("sub.example.co.uk");
    expect(normalizeDomain("not a domain")).toBe("");
    expect(normalizeDomain("localhost")).toBe("");
  });

  it("builds a company query the server accepts, with every company filter", () => {
    const q = companyQueryFromParams(P("q=freight&industry=logistics&industry_not=oil&employees=10-500&revenue=1000000-&founded=-2010&domain=www.co1.example&country=AE&has=website,bogus"), ["website", "linkedin", "phone"] as const);
    expect(q).toMatchObject({ text: "freight", industries: { in: ["logistics"], out: ["oil"] }, employees: { min: 10, max: 500 }, revenue: { min: 1_000_000 }, founded: { max: 2010 }, domain: "co1.example", countries: { in: ["AE"] }, flags: { all: ["website"] } });
    // The server's own validator accepts what the URL produces.
    expect(() => parseCompanyQuery(JSON.parse(JSON.stringify(q)))).not.toThrow();
  });

  it("builds a people query the server accepts", () => {
    const q = peopleQueryFromParams(P("seniority=director&function_not=sales&emirate=DXB&company=co_1&has=email"), ["email", "direct_phone", "linkedin", "company_phone"] as const);
    expect(q).toMatchObject({ seniority: { in: ["director"] }, function: { out: ["sales"] }, emirates: { in: ["DXB"] }, companyId: "co_1", flags: { all: ["email"] } });
    expect(() => parsePeopleQuery(JSON.parse(JSON.stringify(q)))).not.toThrow();
  });

  it("changes one filter and keeps the rest", () => {
    expect(withParam("q=a&industry=x", "industry", "")).toBe("q=a");
    expect(withParam("q=a", "employees", "10-")).toBe("q=a&employees=10-");
  });

  it("moves a facet value between include, exclude and off", () => {
    let s = toggleFacet("q=a", "industry", "oil", "include");
    expect(s).toBe("q=a&industry=oil");
    s = toggleFacet(s, "industry", "oil", "exclude");
    expect(s).toBe("q=a&industry_not=oil");
    s = toggleFacet(s, "industry", "retail", "include");
    expect(readFacet(P(s), "industry")).toEqual({ in: ["retail"], out: ["oil"] });
    s = toggleFacet(s, "industry", "oil", "off");
    expect(s).toBe("q=a&industry=retail");
  });
});

describe("search redesign URL keys (C-75)", () => {
  const p = (s: string) => new URLSearchParams(s);
  it("reads up to five job titles, trimmed and without duplicates", () => {
    expect(titlesOf(p("title=CEO,%20founder%20,CEO,,a,b,c,d"))).toEqual(["CEO", "founder", "a", "b", "c"]);
    expect(titlesOf(p(""))).toBeUndefined();
    expect(peopleQueryFromParams(p("title=CTO&employees=50-"), []).titles).toEqual(["CTO"]);
    expect(peopleQueryFromParams(p("employees=50-"), []).employees).toEqual({ min: 50 });
  });
  it("accepts only the offered page sizes and well-formed sort ids", () => {
    expect(perPage(p("per=50"))).toBe(50);
    expect(perPage(p("per=1000"))).toBe(50);
    expect(perPage(p(""))).toBe(50);
    expect(perPage(p("per=25"))).toBe(25);
    expect(sortOf(p("sort=employees_desc"))).toBe("employees_desc");
    expect(sortOf(p("sort=DROP%20TABLE"))).toBeUndefined();
  });
});
