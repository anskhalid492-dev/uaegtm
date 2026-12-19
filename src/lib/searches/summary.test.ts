import { describe, expect, it } from "vitest";
import { summarizeSearch } from "./summary";

describe("summarizeSearch", () => {
  it("describes the saved filters in a fixed order, with emirate names", () => {
    expect(summarizeSearch("companies", "emirate=AE-DU&industry=banking,insurance&employees=100-&q=fintech", { "AE-DU": "Dubai" })).toBe("“fintech” · Industry: Banking, Insurance · Emirate: Dubai · Employees: 100+");
  });
  it("shows exclusions, caps long value lists and long summaries", () => {
    expect(summarizeSearch("people", "seniority=c_suite,director,manager,owner&emirate_not=AE-SH", { "AE-SH": "Sharjah" })).toBe("Seniority: C suite, Director, Manager +1 · Emirate: not Sharjah");
    expect(summarizeSearch("people", "q=a&title=cfo&seniority=director&function=finance&industry=banking", {}, 3)).toBe("“a” · Job title: Cfo · Seniority: Director · +2 more");
  });
  it("names an empty search and ignores unknown keys", () => {
    expect(summarizeSearch("local", "")).toBe("All local businesses");
    expect(summarizeSearch("companies", "weird=1")).toBe("All companies");
    expect(summarizeSearch("companies", "founded=-2000")).toBe("Founded: 2000 or earlier");
  });
});
