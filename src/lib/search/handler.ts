// One search request, end to end: validate → protect (rate limits, breaker, bounded concurrency,
// de-duplication, cache, bounded retries) → run on the D1 search service → friendly errors.
// Shared by the customer API and the staging benchmark API, so the benchmark measures exactly what
// customers get. Server timing (database time, rows read, queries) is measured per request.

import { metered, newMeter } from "@/lib/db/metered";
import type { Db } from "@/lib/db/types";
import type { CategoryMatcher } from "./category-words";
import { D1LocalSearch, type PrivacyGuard, type SearchLimits } from "./d1-local";
import { errorResponse, protect, type ProtectDeps } from "./protect";
import { opKey, parseOp } from "./request";

export type SearchCtx = {
  db: Db;
  guard: PrivacyGuard;
  categoryWords: CategoryMatcher;
  protection: ProtectDeps;
  limits?: Partial<SearchLimits>;
  userId: string;
  workspaceId: string;
};

/** guardMs: time in the privacy check; fresh: the first request this Worker instance served (a cold start). */
export type Timing = { totalMs: number; d1Ms: number; rowsRead: number; queries: number; guardMs: number; fresh: boolean };
let served = 0;

export async function handleSearch(body: unknown, ctx: SearchCtx): Promise<{ response: Response; timing: Timing; ok: boolean; error?: string }> {
  const t0 = Date.now();
  const fresh = served++ === 0;
  const m = newMeter();
  let guardMs = 0;
  let base: PrivacyGuard = ctx.guard;
  const guard: PrivacyGuard = async (rows) => {
    const g0 = Date.now();
    try {
      return await base(rows);
    } finally {
      guardMs += Date.now() - g0;
    }
  };
  const finish = (response: Response, ok: boolean, error?: string) => {
    const timing = { totalMs: Date.now() - t0, d1Ms: Math.round(m.d1Ms * 10) / 10, rowsRead: m.rowsRead, queries: m.queries, guardMs, fresh };
    response.headers.set("Server-Timing", `total;dur=${timing.totalMs}, db;dur=${timing.d1Ms}, privacy;dur=${guardMs}, rows;desc="${timing.rowsRead}"`);
    return { response, timing, ok, error };
  };
  try {
    const op = parseOp(body);
    const service = new D1LocalSearch(metered(ctx.db, m), guard, ctx.categoryWords, { limits: ctx.limits });
    const kind = op.op;
    const value = await protect(
      { kind, key: opKey(op), userId: ctx.userId, workspaceId: ctx.workspaceId },
      async () => {
        // Results and profiles are privacy-checked: start that check's storage read now, alongside
        // the search query (counts show no records and don't read it).
        if (op.op !== "counts") base = ctx.guard.begin?.() ?? ctx.guard;
        return op.op === "results" ? service.search(op.query) : op.op === "counts" ? service.counts(op.query, op.facets) : service.profile(op.id);
      },
      ctx.protection,
    );
    return finish(Response.json({ ok: true, data: value }, { headers: { "Cache-Control": "no-store" } }), true);
  } catch (e) {
    const r = errorResponse(e);
    return finish(r, false, (await r.clone().json().catch(() => ({ error: "unavailable" })) as { error: string }).error);
  }
}
