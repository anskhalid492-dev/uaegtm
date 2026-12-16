import { describe, expect, it } from "vitest";
import { parseB2BOp } from "./b2b-request";
import { opKey } from "./request";

describe("B2B search requests", () => {
  it("accepts valid People and Companies operations", () => {
    expect(parseB2BOp({ product: "people", op: "results", query: { text: " sales ", seniority: { in: ["head"] }, flags: { all: ["email"] } } })).toMatchObject({ product: "people", op: "results", query: { text: "sales", seniority: { in: ["head"] } } });
    expect(parseB2BOp({ product: "companies", op: "counts", query: { employees: { min: 10 }, cursor: "x" }, facets: ["industry"] })).toMatchObject({ product: "companies", op: "counts", query: { employees: { min: 10 }, cursor: undefined }, facets: ["industry"] });
  });
  it("rejects unknown products, facets, flags and bad types", () => {
    for (const bad of [
      { product: "local", op: "results" },
      { product: "people", op: "profile" },
      { product: "people", op: "counts", facets: ["phone"] },
      { product: "people", op: "results", query: { flags: { all: ["mobile"] } } },
      { product: "companies", op: "results", query: { employees: { min: "10" } } },
      { product: "people", op: "results", query: { text: 5 } },
    ])
      expect(() => parseB2BOp(bad)).toThrow();
  });
  it("People and Companies never share a cache key", () => {
    expect(opKey(parseB2BOp({ product: "people", op: "results", query: {} }) as never)).not.toBe(opKey(parseB2BOp({ product: "companies", op: "results", query: {} }) as never));
  });
});
