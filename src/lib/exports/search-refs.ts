// Whole-result exports (C-91 D): re-runs the customer's search on the server, through the same search
// services the app uses (same filters, same privacy guard, published records only), and collects
// every matching record ref. Never silently partial: if the search can't list its whole result
// exactly (a keyword too broad to sort completely), or it's larger than the export limit, the export
// is refused with a clear message instead.

import { creditFail, type CreditFail } from "@/lib/credits/model";
import type { Db } from "@/lib/db/types";
import { D1CompanySearch, D1PeopleSearch } from "@/lib/search/d1-b2b";
import { D1LocalSearch } from "@/lib/search/d1-local";
import type { CategoryMatcher } from "@/lib/search/category-words";
import type { PrivacyGuard } from "@/lib/search/d1-local";
import { parseCompanyQuery, parsePeopleQuery } from "@/lib/search/b2b-request";
import { parseQuery } from "@/lib/search/request";
import { InvalidQuery } from "@/lib/search/types";
import type { ExportKind } from "@/lib/b2b/exports";

const PAGE = 100;
type PageOf = { items: { id: string }[]; nextCursor: string | null; exhaustive: boolean };

export type SearchRefsDeps = { b2b: Db; local: Db; guard: PrivacyGuard; categoryWords: CategoryMatcher };

const tooBroad = () => creditFail("invalid", "This keyword matches too many records to export the whole result exactly. Add a filter or a more specific keyword, or select records instead.");

export function searchRefsFor(d: SearchRefsDeps) {
  return async (kind: ExportKind, raw: unknown, max: number): Promise<string[] | CreditFail> => {
    let run: (cursor: string | undefined) => Promise<PageOf>;
    let prefix: string;
    try {
      if (kind === "people") {
        const q = parsePeopleQuery(raw);
        const s = new D1PeopleSearch(d.b2b, d.guard);
        run = (cursor) => s.search({ ...q, sort: undefined, cursor, limit: PAGE }); // exports page in name order
        prefix = "b2b:";
      } else if (kind === "companies") {
        const q = parseCompanyQuery(raw);
        const s = new D1CompanySearch(d.b2b);
        run = (cursor) => s.search({ ...q, sort: undefined, cursor, limit: PAGE }); // exports page in name order
        prefix = "b2b:";
      } else {
        const q = parseQuery(raw);
        const s = new D1LocalSearch(d.local, d.guard, d.categoryWords);
        run = (cursor) => s.search({ ...q, sort: undefined, cursor, limit: PAGE }); // exports page in name order
        prefix = "local:";
      }
    } catch (e) {
      if (e instanceof InvalidQuery) return creditFail("invalid", "These filters can't be exported. Check them and try again.");
      throw e;
    }
    const out = new Set<string>();
    let cursor: string | undefined;
    // Pages can stop early at the scan budget, so allow more pages than max / PAGE, but never unbounded.
    for (let pages = 0; pages < Math.ceil(max / PAGE) * 4 + 10; pages++) {
      let page: PageOf;
      try {
        page = await run(cursor);
      } catch (e) {
        if (e instanceof InvalidQuery) return tooBroad();
        throw e;
      }
      if (!page.exhaustive) return tooBroad();
      for (const h of page.items) out.add(prefix + h.id);
      // One more than the limit is enough to say "too many".
      if (out.size > max) return [...out];
      if (!page.nextCursor) return [...out];
      cursor = page.nextCursor;
    }
    return tooBroad();
  };
}
