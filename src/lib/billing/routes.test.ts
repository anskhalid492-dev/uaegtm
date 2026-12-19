// Guards for the staging Access bypass (C-61 §4) and P4-4: the only things under the public webhook
// path are the provider webhook routes, each accepting POST only; no billing screen exists before W0.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const APP = resolve(__dirname, "../../app");
const WEBHOOKS = join(APP, "api/billing/webhooks");
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));

describe("billing routes", () => {
  it("only provider webhook routes live under /api/billing/webhooks", () => {
    const files = walk(WEBHOOKS).map((f) => relative(WEBHOOKS, f));
    for (const f of files) expect(f).toMatch(/^(stripe|dodo)\/route\.ts$/);
    expect(files).toContain("stripe/route.ts");
  });

  it("each webhook route handles POST and answers 405 to everything else", () => {
    for (const f of walk(WEBHOOKS)) {
      const src = readFileSync(f, "utf8");
      expect(src).toMatch(/export async function POST\(/);
      for (const m of ["GET", "PUT", "PATCH", "DELETE"]) expect(src).toMatch(new RegExp(`export const ${m} = notAllowed`));
    }
  });

  // C-81 (founder, 2026-12-19) replaces C-67's "no customer billing page": customers get exactly one,
  // Settings → Billing, which only uses the existing checkout action (owner only, gated, test mode).
  it("nothing else under /api/billing; billing pages only in the admin panel and Settings → Billing", () => {
    expect(readdirSync(join(APP, "api/billing"))).toEqual(["webhooks"]);
    const pages = walk(APP).filter((f) => /page\.tsx$/.test(f) && /billing/i.test(relative(APP, f)));
    expect(pages.length).toBeGreaterThan(0);
    for (const f of pages) expect([["admin", "(panel)", "billing"], ["app", "settings", "billing"]]).toContainEqual(relative(APP, f).split(/[\\/]/).slice(0, 3));
  });

  // C-86 (founder, 2026-12-19): the Pricing page sells the same one-time packs through the same
  // checkout action as Settings → Billing; it never grants credits itself.
  it("the Pricing page buys only through the existing checkout and never grants credits", () => {
    const src = ["app/pricing/page.tsx", "app/pricing/top-ups.tsx"].map((f) => readFileSync(join(APP, f), "utf8")).join("\n");
    expect(src).toMatch(/BuyPack/);
    expect(src).not.toMatch(/grant\(|credit_ledger|credit_lots\s+SET|INSERT INTO/);
  });
});
