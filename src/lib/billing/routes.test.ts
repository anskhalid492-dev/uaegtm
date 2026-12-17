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

  it("nothing else under /api/billing, and no billing page before W0 (P4-4)", () => {
    expect(readdirSync(join(APP, "api/billing"))).toEqual(["webhooks"]);
    const pages = walk(APP).filter((f) => /page\.tsx$/.test(f) && /billing/i.test(relative(APP, f)));
    expect(pages).toEqual([]);
  });
});
