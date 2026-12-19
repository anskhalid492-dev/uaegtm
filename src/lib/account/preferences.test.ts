import { describe, expect, it } from "vitest";
import { cleanJobTitle, cleanPhone } from "./preferences";

const failed = (v: unknown) => typeof v === "object" && v !== null && "ok" in v && (v as { ok: boolean }).ok === false;

describe("profile and onboarding validation", () => {
  it("normalises job titles and phone numbers", () => {
    expect(cleanJobTitle("  Head   of Sales ")).toBe("Head of Sales");
    expect(cleanJobTitle("")).toBeNull();
    expect(failed(cleanJobTitle("x".repeat(81)))).toBe(true);
    expect(cleanPhone("050 123 4567")).toBe("+971501234567");
    expect(cleanPhone("+971 4 123 4567")).toBe("+97141234567");
    expect(cleanPhone("")).toBeNull();
    expect(failed(cleanPhone("123"))).toBe(true);
  });
});
