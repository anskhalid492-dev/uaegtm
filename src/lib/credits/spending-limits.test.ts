import { describe, expect, it } from "vitest";
import { effectiveLimit, limitValue, monthBounds, reachedLevels } from "./spending-limits";

describe("spending limit rules", () => {
  it("accepts whole credits or nothing", () => {
    expect(limitValue("")).toBeNull();
    expect(limitValue(null)).toBeNull();
    expect(limitValue("2500")).toBe(2500);
    expect(limitValue(0)).toBe(0);
    for (const bad of ["-1", "1.5", "abc", 100_000_001, Number.NaN, {}]) expect(limitValue(bad)).toBe("invalid");
  });
  it("applies the lower of the owner's limit and the admin cap", () => {
    expect(effectiveLimit(null, null)).toBeNull();
    expect(effectiveLimit(500, null)).toBe(500);
    expect(effectiveLimit(null, 300)).toBe(300);
    expect(effectiveLimit(500, 300)).toBe(300);
  });
  it("reaches 80% and 100%, and 100% when the limit refused a charge", () => {
    expect(reachedLevels(79, 100)).toEqual([]);
    expect(reachedLevels(80, 100)).toEqual([80]);
    expect(reachedLevels(100, 100)).toEqual([80, 100]);
    expect(reachedLevels(95, 100, true)).toEqual([80, 100]);
    expect(reachedLevels(10, null)).toEqual([]);
    expect(reachedLevels(0, 0)).toEqual([]);
    expect(reachedLevels(0, 0, true)).toEqual([80, 100]);
  });
  it("bounds a UAE calendar month in UTC", () => {
    expect(monthBounds("2026-12")).toEqual({ start: "2026-11-30T20:00:00.000Z", end: "2026-12-31T20:00:00.000Z" });
    expect(monthBounds("2027-01")).toEqual({ start: "2026-12-31T20:00:00.000Z", end: "2027-01-31T20:00:00.000Z" });
  });
});
