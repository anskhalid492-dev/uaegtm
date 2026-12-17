import { describe, expect, it } from "vitest";
import { formatAuditDetail } from "./format";

describe("formatAuditDetail", () => {
  it("lists changed settings fields instead of [object Object]", () => {
    const detail = JSON.stringify({
      from: { enabled: false, providers: { stripe: { enabled: false }, dodo: { enabled: false } }, defaultProvider: "stripe" },
      to: { enabled: true, providers: { stripe: { enabled: true }, dodo: { enabled: false } }, defaultProvider: "stripe" },
    });
    const text = formatAuditDetail(detail);
    expect(text).toBe("enabled: false → true; providers.stripe.enabled: false → true");
    expect(text).not.toContain("[object Object]");
  });

  it("keeps the existing formats", () => {
    expect(formatAuditDetail(JSON.stringify({ changed: ["a", "b"] }))).toBe("Changed: a, b");
    expect(formatAuditDetail(JSON.stringify({ from: "processing", to: "completed" }))).toBe("processing → completed");
    expect(formatAuditDetail(JSON.stringify({ reviewId: "rev_1", approved: 50 }))).toBe("reviewId: rev_1, approved: 50");
    expect(formatAuditDetail(null)).toBe("—");
    expect(formatAuditDetail("not json")).toBe("—");
  });

  it("flattens nested values and caps very long lines", () => {
    expect(formatAuditDetail(JSON.stringify({ counts: { people: 10, companies: 7 } }))).toBe("counts.people: 10, counts.companies: 7");
    expect(formatAuditDetail(JSON.stringify({ from: { a: 1 }, to: { a: 1 } }))).toBe("No change");
    expect(formatAuditDetail(JSON.stringify({ text: "x".repeat(1000) })).length).toBe(400);
  });
});
