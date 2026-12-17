// W3.8: every admin page checks access itself, and every admin API handler checks the admin session
// (and same origin for changes) before doing anything. Static checks over the source tree, so a new
// page or route can't ship without them. The browser suite checks the same routes at runtime.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const APP = join(__dirname, "../../app");
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const METHODS = /export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE|HEAD)\s*\(([^)]*)\)\s*\{([\s\S]*?)\n\}/g;

describe("admin access checks (W3.8)", () => {
  it("every admin page calls getAdminAccess() before rendering", () => {
    const pages = walk(join(APP, "admin")).filter((f) => /page\.tsx$/.test(f) && !/\/admin\/\(auth\)\//.test(f));
    expect(pages.length).toBeGreaterThan(40);
    const missing = pages.filter((f) => !/const access = await getAdminAccess\(\);\s*if \(!access\.ok\)/.test(readFileSync(f, "utf8")));
    expect(missing.map((f) => relative(APP, f))).toEqual([]);
  });

  it("every admin API handler calls requireAdminApi() first (sign-in and sign-out excepted)", () => {
    const routes = walk(join(APP, "api/admin")).filter((f) => f.endsWith("route.ts") && !/api\/admin\/auth\//.test(f));
    expect(routes.length).toBeGreaterThan(35);
    const problems: string[] = [];
    for (const f of routes) {
      const src = readFileSync(f, "utf8");
      const handlers = [...src.matchAll(METHODS)];
      if (!handlers.length) problems.push(`${relative(APP, f)}: no handler found`);
      for (const [, method, , body] of handlers) {
        // The first statement that does anything must be the admin check.
        const first = body.trim().split("\n")[0];
        if (!/requireAdminApi\(/.test(first)) problems.push(`${relative(APP, f)} ${method}: starts with "${first.trim()}"`);
      }
    }
    expect(problems).toEqual([]);
  });
});
