import { describe, expect, it } from "vitest";
import { safeNext } from "./next-path";

describe("safeNext", () => {
  it("allows only our customer pages", () => {
    expect(safeNext("/app/settings/team")).toBe("/app/settings/team");
    expect(safeNext("/onboarding")).toBe("/onboarding");
    expect(safeNext("/invite/abcdefghijklmnopqrstuvwxyz012345")).toBe("/invite/abcdefghijklmnopqrstuvwxyz012345");
    expect(safeNext("/oauth/continue/0123456789abcdef0123456789abcdef")).toBe("/oauth/continue/0123456789abcdef0123456789abcdef");
    for (const bad of ["/oauth/continue/short", "/oauth/continue/0123456789ABCDEF0123456789abcdef", "/oauth/authorize", "//evil.com", "https://evil.com", "/admin", "/app/../admin", "/invite/x", "/app?x=1", "javascript:alert(1)", 5, undefined])
      expect(safeNext(bad), String(bad)).toBe("/app");
    expect(safeNext(["/app", "/onboarding"])).toBe("/onboarding");
  });
});
