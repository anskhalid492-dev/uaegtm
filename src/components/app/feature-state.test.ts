import { describe, expect, it } from "vitest";
import { featureStateCopy } from "./feature-state";

describe("featureStateCopy", () => {
  it("names the support address from settings when given, and says what still works", () => {
    const c = featureStateCopy("spending_blocked", { contact: "help@example.com" });
    expect(c.title).toBe("Credit spending is paused");
    expect(c.body).toContain("Contact help@example.com");
    expect(c.body).toContain("Searching, profiles and lists still work");
  });

  it("falls back to generic support wording without an address", () => {
    expect(featureStateCopy("suspended", { workspace: "Acme" })).toEqual({
      title: "Acme is suspended",
      body: "Nobody can use this workspace until UAEGTM reactivates it. Contact UAEGTM support if you think this is a mistake.",
    });
  });

  it("names the thing that couldn't be loaded", () => {
    expect(featureStateCopy("not_found", { what: "list" }).title).toBe("This list isn't available");
    expect(featureStateCopy("unavailable", { what: "company" }).body).toBe("We couldn't load this company right now. Reload in a moment.");
    expect(featureStateCopy("rate_limited").title).toBe("Slow down a little");
  });
});
