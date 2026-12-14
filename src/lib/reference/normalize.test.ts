import { describe, expect, it } from "vitest";
import { nameParts, normalizeName, normalizeTerm, slugify } from "./normalize";

describe("reference normalisation", () => {
  it("matches spelling variants of the same place", () => {
    expect(normalizeName("Al-Souq Al Kabeer")).toBe(normalizeName("AL SOUQ  al-kabeer"));
    expect(normalizeName("Umm Hurair First")).toBe(normalizeName("Umm Hurair 1"));
    expect(normalizeName("Ras Al Khaimah")).toBe("ras al khaimah");
  });
  it("normalises Arabic letter forms", () => {
    expect(normalizeName("أم هرير الأولى")).toBe(normalizeName("ام هرير الاولي"));
    expect(normalizeName("بر دبي")).toBe("بر دبي");
  });
  it("splits compound area values", () => {
    expect(nameParts("Al Souq Al Kabeer - Al Fahidi")).toEqual(["Al Souq Al Kabeer", "Al Fahidi"]);
    expect(nameParts("Mankhool")).toEqual([]);
  });
  it("category terms and slugs", () => {
    expect(normalizeTerm("Women's personal trainer")).toBe("womens personal trainer");
    expect(slugify("Beauty & personal care")).toBe("beauty-personal-care");
  });
});
