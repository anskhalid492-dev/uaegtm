import { describe, expect, it } from "vitest";
import { DEFAULT_FILTERS } from "./model";

describe("opportunity finder defaults", () => {
  it("opens on phone on file, no website on file (search-index flags only)", () => {
    const p = new URLSearchParams(DEFAULT_FILTERS);
    expect(p.get("has")).toBe("phone");
    expect(p.get("has_not")).toBe("website");
    expect([...p.keys()]).toEqual(["has", "has_not"]);
  });
});
