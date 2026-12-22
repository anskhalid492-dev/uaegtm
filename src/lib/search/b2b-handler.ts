// One People / Companies search request, end to end: validate → protect (the same rate limits,
// breaker, de-duplication, cache and retries as Local Business search) → run → friendly errors.
import { metered, newMeter } from "@/lib/db/metered";
import type { Db } from "@/lib/db/types";
import { parseB2BOp } from "./b2b-request";
import { D1CompanySearch, D1PeopleSearch, type B2BLimits, type PlaceResolver } from "./d1-b2b";
import type { PrivacyGuard } from "./d1-local";
import { errorResponse, protect, type ProtectDeps } from "./protect";
import { opKey } from "./request";

/** `places` resolves typed People locations to reference areas (core DB); without it only emirate names match. */
export type B2BSearchCtx = { db: Db; guard: PrivacyGuard; protection: ProtectDeps; limits?: Partial<B2BLimits>; userId: string; workspaceId: string; places?: PlaceResolver };

export async function handleB2BSearch(body: unknown, ctx: B2BSearchCtx): Promise<Response> {
  const t0 = Date.now();
  const m = newMeter();
  const timed = (r: Response) => {
    r.headers.set("Server-Timing", `total;dur=${Date.now() - t0}, db;dur=${Math.round(m.d1Ms)}, rows;desc="${m.rowsRead}"`);
    return r;
  };
  try {
    const op = parseB2BOp(body);
    const db = metered(ctx.db, m);
    const value = await protect(
      // The product is part of the key, so People and Companies never share a cached answer.
      { kind: op.op, key: opKey(op as never), userId: ctx.userId, workspaceId: ctx.workspaceId },
      async () => {
        if (op.product === "people") {
          const s = new D1PeopleSearch(db, ctx.guard.begin?.() ?? ctx.guard, { limits: ctx.limits, places: ctx.places });
          return op.op === "results" ? s.search(op.query) : s.counts(op.query, op.facets);
        }
        const s = new D1CompanySearch(db, { limits: ctx.limits });
        return op.op === "results" ? s.search(op.query) : s.counts(op.query, op.facets);
      },
      ctx.protection,
    );
    return timed(Response.json({ ok: true, data: value }, { headers: { "Cache-Control": "no-store" } }));
  } catch (e) {
    return timed(errorResponse(e));
  }
}
