import { describe, expect, it } from "vitest";
import { formatCredits, formatMoney, formatUaeTime } from "./format";

describe("formatMoney", () => {
  it("formats minor units with the currency code first and two decimals", () => {
    expect(formatMoney(4500)).toBe("AED 45.00");
    expect(formatMoney(1000, "aed")).toBe("AED 10.00");
    expect(formatMoney(5)).toBe("AED 0.05");
    expect(formatMoney(123456789)).toBe("AED 1,234,567.89");
    expect(formatMoney(-500)).toBe("AED -5.00");
  });
});

describe("formatCredits", () => {
  it("groups thousands and uses the right plural", () => {
    expect(formatCredits(1240)).toBe("1,240 credits");
    expect(formatCredits(1)).toBe("1 credit");
    expect(formatCredits(0)).toBe("0 credits");
    expect(formatCredits(1240, false)).toBe("1,240");
  });
});

describe("formatUaeTime", () => {
  it("shows UAE time with the label", () => {
    expect(formatUaeTime("2026-12-17T11:30:00.000Z")).toBe("17 Dec 2026, 15:30 UAE");
    expect(formatUaeTime(null)).toBe("—");
  });
});
