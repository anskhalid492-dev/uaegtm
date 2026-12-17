import { describe, expect, it } from "vitest";
import { placeLabel } from "./profile-parts";

describe("placeLabel", () => {
  it("names countries and drops repeated parts", () => {
    expect(placeLabel(["Dubai", "Dubai", "AE"])).toBe("Dubai, United Arab Emirates");
    expect(placeLabel([null, "Sharjah", "AE"])).toBe("Sharjah, United Arab Emirates");
    expect(placeLabel(["Mumbai", undefined, "IN"])).toBe("Mumbai, India");
    expect(placeLabel([])).toBe("");
  });
});
