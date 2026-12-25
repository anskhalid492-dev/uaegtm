import { describe, expect, it } from "vitest";
import { actionKind, periodOf, uaeDayStart } from "./usage-report";

describe("usage report helpers", () => {
  it("classifies reveal actions", () => {
    expect(actionKind("b2b.email_reveal")).toBe("email");
    expect(actionKind("b2b.phone_reveal")).toBe("phone");
    expect(actionKind("platform.csv_export")).toBe("other");
    expect(actionKind(null)).toBe("other");
  });
  it("turns UAE dates into UTC bounds, defaults to 30 days and never runs into the future", () => {
    const now = new Date("2026-12-24T22:00:00Z"); // 25 Dec in the UAE
    expect(periodOf(null, null, now)).toEqual({ fromDate: "2026-11-26", toDate: "2026-12-25", from: "2026-11-25T20:00:00.000Z", to: "2026-12-25T20:00:00.000Z" });
    expect(periodOf("2026-12-01", "2027-03-01", now).toDate).toBe("2026-12-25");
    expect(periodOf("2026-12-20", "2026-12-10", now).fromDate).toBe("2026-12-10");
    expect(periodOf("bad", "2026-12-10'--", now)).toMatchObject({ toDate: "2026-12-25" });
    expect(uaeDayStart("2027-01-01")).toBe("2026-12-31T20:00:00.000Z");
  });
});
