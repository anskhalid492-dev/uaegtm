import { describe, expect, it } from "vitest";
import { ALL_UAE } from "@/lib/account/preferences-shared";
import { cleanBusinessTypes, cleanContactLevels, cleanKeywords, cleanMarkets } from "./preferences";

const failed = (v: unknown) => typeof v === "object" && v !== null && "ok" in v && (v as { ok: boolean }).ok === false;

describe("workspace preferences validation", () => {
  it("keeps All UAE and single emirates apart", () => {
    const known = ["AE-DU", "AE-AZ"];
    expect(cleanMarkets(["AE-DU", "AE-DU", "AE-AZ"], known)).toEqual(["AE-DU", "AE-AZ"]);
    expect(cleanMarkets(["AE-DU", ALL_UAE], known)).toEqual([ALL_UAE]);
    expect(failed(cleanMarkets(["XX"], known))).toBe(true);
    expect(failed(cleanMarkets("AE-DU", known))).toBe(true);
  });
  it("accepts only listed business types and contact levels", () => {
    expect(cleanBusinessTypes(["Real estate", "Healthcare"])).toEqual(["Real estate", "Healthcare"]);
    expect(failed(cleanBusinessTypes(["Casinos"]))).toBe(true);
    expect(cleanContactLevels(["founder", "c_suite"])).toEqual(["founder", "c_suite"]);
    expect(failed(cleanContactLevels(["god"]))).toBe(true);
  });
  it("cleans keywords", () => {
    expect(cleanKeywords([" real   estate ", "Real Estate", "", "e-commerce"])).toEqual(["real estate", "e-commerce"]);
    expect(failed(cleanKeywords(["x"]))).toBe(true);
    expect(failed(cleanKeywords(["<script>"]))).toBe(true);
    expect(failed(cleanKeywords(Array.from({ length: 21 }, (_, i) => `kw${i}`)))).toBe(true);
    expect(failed(cleanKeywords("a,b"))).toBe(true);
  });
});
