import { describe, expect, it } from "vitest";
import { pageSummary, rangeLabel } from "./count-label";

describe("pager words", () => {
  it("shows the range, and the page count only when the total is exact", () => {
    expect(pageSummary(rangeLabel(1, 10, { kind: "exact", value: 342 }), 1, 35)).toBe("Showing 1–10 of 342 · Page 1 of 35");
    expect(pageSummary(rangeLabel(11, 10, { kind: "at_least", value: 1000 }), 2, null)).toBe("Showing 11–20 of 1,000+");
    expect(pageSummary("", 1, null)).toBe("");
  });
});
