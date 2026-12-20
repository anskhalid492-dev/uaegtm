import { describe, expect, it } from "vitest";
import { applyOpportunity, completeness, OPPORTUNITIES, opportunityOf, reachability, reasons, SOCIAL } from "./model";

const row = (flags: string[], more: Partial<{ primaryNodeId: string | null; emirateCode: string | null; placeId: string | null }> = {}) => ({ flags, primaryNodeId: "cat_cafe", emirateCode: "AE-DU", placeId: null, ...more });

describe("opportunity finder rules", () => {
  it("has six opportunities including Custom; presets round-trip through the URL and keep other filters", () => {
    expect(OPPORTUNITIES.map((o) => o.id)).toEqual(["no_website", "no_social", "website_no_social", "instagram_no_website", "no_whatsapp", "custom"]);
    for (const o of OPPORTUNITIES.slice(0, 5)) {
      const p = new URLSearchParams(applyOpportunity("emirate=AE-DU&cursor=abc&has=email", o));
      expect(p.get("emirate")).toBe("AE-DU");
      expect(p.get("cursor")).toBeNull();
      expect(opportunityOf((p.get("has") ?? "").split(",").filter(Boolean), (p.get("has_not") ?? "").split(",").filter(Boolean)).id).toBe(o.id);
    }
    expect(opportunityOf(["email"], []).id).toBe("custom");
    // Custom keeps the current choice.
    expect(applyOpportunity("has=email&has_not=website", OPPORTUNITIES[5])).toBe("has=email&has_not=website");
  });

  it("explains each match: filter matches, facts, and an inference labelled as one", () => {
    const r = reasons(row(["phone", "instagram"]), ["phone"], ["website"]);
    expect(r).toEqual([
      { kind: "match", text: "Not on file: Website" },
      { kind: "match", text: "On file: Phone" },
      { kind: "fact", text: "Also on file: Instagram" },
      { kind: "inference", text: "May not have a website yet" },
    ]);
    expect(reasons(row([]), [], SOCIAL)[0]).toEqual({ kind: "match", text: "Not on file: any social profile" });
    // Custom filters have no inference.
    expect(reasons(row(["email"]), ["email"], []).some((x) => x.kind === "inference")).toBe(false);
  });

  it("counts are factual and name their fields", () => {
    expect(reachability(row(["phone", "whatsapp", "website"]))).toEqual({ on: ["Phone", "WhatsApp"], off: ["Email", "Telegram"] });
    expect(completeness(row(["website", "tiktok"]))).toEqual({ on: ["Category", "Emirate", "Website", "A social profile"], off: ["Area", "Phone"] });
  });
});
