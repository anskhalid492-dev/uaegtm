import { describe, expect, it } from "vitest";
import { EMPTY_PRICING } from "@/lib/billing/public-pricing";
import { cleanArticle, cleanCategory, cleanSettings, DEFAULT_SETTINGS, derive, sniffHelpImage, terms, uaeDay, valuesFrom } from "./service";

describe("help center rules", () => {
  it("validates articles at the boundary", () => {
    const ok = cleanArticle({ title: "Hello World", categoryId: "c1", description: "d", body: "x", tags: "Credits, credits, <b>", related: ["a-b", "BAD SLUG"] });
    expect(ok).toMatchObject({ slug: "hello-world", tags: ["credits"], related: ["a-b"], author: "UAEGTM team" });
    expect(cleanArticle({ title: "x", slug: "Bad Slug", categoryId: "c", description: "d", body: "b" })).toMatch(/slug/);
    expect(cleanArticle({ title: "xx", categoryId: "c", description: "d", body: "b", canonical: "http://x" })).toMatch(/canonical/);
    expect(cleanArticle({ title: "xx", categoryId: "c", description: "d", body: "  " })).toMatch(/content/);
  });

  it("validates categories and settings", () => {
    expect(cleanCategory({ title: "Getting Started", icon: "nope" })).toMatchObject({ slug: "getting-started", icon: "book", visible: true });
    expect(cleanSettings({ ...DEFAULT_SETTINGS, supportHref: "javascript:x" })).toMatch(/support link/);
    expect(cleanSettings({ ...DEFAULT_SETTINGS, featured: "a-b, NOPE, cc" })).toMatchObject({ featured: ["a-b", "cc"] });
  });

  it("builds search terms and text without stop words", () => {
    expect(terms("How do I export to CSV?")).toEqual(["export", "csv"]);
    const d = derive({ title: "Exports", description: "CSV files", body: "Costs {{reveal:email|credits}} each.", tags: ["csv"] }, "Lists", {});
    expect(d.searchText).toContain("costs credits each");
    expect(d.words).toBe(3);
  });

  it("only offers live values that exist", () => {
    const v = valuesFrom({ ...EMPTY_PRICING, packs: [{ id: "pack_starter", name: "Starter", credits: 2000, amountMinor: 9900 }], email: 1, phone: null, expiry: { mode: "months", months: 12 } }, "hello@uaegtm.com");
    expect(v).toMatchObject({ "price:pack_starter": "AED 99", "credits:pack_starter": "2,000", "reveal:email": "1 credit", validity: "expire 12 months after purchase", contact: "hello@uaegtm.com" });
    expect(v["reveal:phone"]).toBeUndefined();
    expect(v["trial:credits"]).toBeUndefined();
    expect(v.packs).toContain("| Starter | 2,000 | AED 99 |");
  });

  it("accepts only raster images and uses the UAE day", () => {
    expect(sniffHelpImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))).toBe("image/png");
    expect(sniffHelpImage(new TextEncoder().encode("<svg onload=x>"))).toBeNull();
    expect(uaeDay(new Date("2026-12-24T21:00:00Z"))).toBe("2026-12-25");
  });
});
