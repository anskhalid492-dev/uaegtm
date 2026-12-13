import { describe, expect, it } from "vitest";
import { safeNext } from "./next-path";

describe("safeNext", () => {
  it("allows only our customer pages", () => {
    expect(safeNext("/app/settings/team")).toBe("/app/settings/team");
    expect(safeNext("/onboarding")).toBe("/onboarding");
    expect(safeNext("/invite/abcdefghijklmnopqrstuvwxyz012345")).toBe("/invite/abcdefghijklmnopqrstuvwxyz012345");
    for (const bad of ["//evil.com", "https://evil.com", "/admin", "/app/../admin", "/invite/x", "/app?x=1", "javascript:alert(1)", 5, undefined])
      expect(safeNext(bad), String(bad)).toBe("/app");
    expect(safeNext(["/app", "/onboarding"])).toBe("/onboarding");
  });
});
