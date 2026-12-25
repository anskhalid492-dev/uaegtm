import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { copyFor } from "./inventory";
import { PRODUCTS } from "./products";
import { LIVE_PATHS, PRODUCT_PAGES } from "./site-map";

describe("core product pages (C-105)", () => {
  it("every live site-map page has a route file and an inventory entry", () => {
    const dynamic: Record<string, string> = { industries: "[industry]", professionals: "[role]", uae: "[emirate]", "use-cases": "[useCase]", compare: "[competitor]" };
    for (const path of LIVE_PATHS.filter((p) => p !== "/")) {
      const [, group] = path.split("/");
      const file = dynamic[group] ? join("src/app", group, dynamic[group], "page.tsx") : join("src/app", path, "page.tsx");
      expect(existsSync(join(process.cwd(), file)), path).toBe(true);
    }
    for (const p of PRODUCT_PAGES) expect(PRODUCTS.some((c) => copyFor(c.key).path === p.path), p.path).toBe(true);
  });

  it("every highlight paints a phrase that is really in its headline", () => {
    for (const c of PRODUCTS) {
      expect(copyFor(c.key).h1, c.key).toContain(c.mark);
      for (const s of [c.discover, c.users, c.filters, c.final]) expect(s.title, c.key).toContain(s.mark);
    }
  });

  it("pages don't repeat each other", () => {
    for (const field of ["caption", "intro"] as const) {
      const v = PRODUCTS.map((c) => (field === "caption" ? c.sample.caption : c.discover.intro));
      expect(new Set(v).size, field).toBe(v.length);
    }
    const qs = PRODUCTS.flatMap((c) => c.faqs.map((f) => f.q));
    expect(new Set(qs).size).toBe(qs.length);
    for (const c of PRODUCTS) expect(c.related, c.key).not.toContain(c.key);
  });

  it("stays honest: fictional samples, no counts, no claims of data for sale", () => {
    for (const c of PRODUCTS) {
      const text = JSON.stringify(c);
      expect(text, c.key).not.toMatch(/@|\+971|\b\d{3}[ -]?\d{4}\b/); // no email addresses or phone numbers
      expect(text, c.key).not.toMatch(/\b(million|thousands of|\d+[,.]?\d*k\+?)\b.*(compan|record|contact)/i);
      expect(text, c.key).not.toMatch(/buy (an? )?(email|contact) list|email list for sale|verified (emails|contacts)/i);
      for (const r of c.sample.rows) {
        // Anything shaped like a web address must be a reserved example domain.
        for (const cell of r) if (typeof cell === "string" && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(cell) && !/^\d+\.\d+$/.test(cell)) expect(cell, c.key).toMatch(/\.example$/);
      }
    }
  });
});
