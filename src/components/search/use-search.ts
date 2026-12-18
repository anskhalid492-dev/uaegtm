"use client";

// Shared search behaviour for People, Companies and Local businesses (moved out of the two search
// components so they behave the same):
// - results first, counts separately (results never wait for counts; counts are optional);
// - a new search cancels the one in flight;
// - cursor pages (Previous / Next) with the cursors kept in memory, page 1 again after any filter change;
// - busy / rate limited / unavailable / invalid problems with a countdown and one automatic retry.
// The server checks the workspace and validates the query on every request.

import { useCallback, useEffect, useRef, useState } from "react";
import type { Count, CountKind } from "@/lib/search/types";

export type SearchProblem = { kind: "busy" | "rate_limited" | "unavailable" | "invalid" | "sort"; message: string; retryAfter: number };
export type SearchCounts = { total: Count; facets: Record<string, { kind: CountKind; values: { value: string | null; count: number }[] }> };
export type SearchPage<T> = { items: T[]; nextCursor: string | null; partial: boolean; exhaustive: boolean; withheld?: number };

export const PAGE_SIZE = 50;

async function post(endpoint: string, body: object, signal: AbortSignal): Promise<{ ok: true; data: unknown } | { ok: false; problem: SearchProblem }> {
  const res = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
  const j = (await res.json().catch(() => ({}))) as { data?: unknown; error?: string; message?: string; retryAfter?: number };
  if (res.ok) return { ok: true, data: j.data };
  const kind = j.error === "busy" || j.error === "rate_limited" ? j.error : j.error === "invalid_query" ? "invalid" : j.error === "sort_unavailable" ? "sort" : "unavailable";
  return { ok: false, problem: { kind, message: j.message ?? "Search is temporarily unavailable. Your filters are kept: try again in a moment.", retryAfter: j.retryAfter ?? 5 } };
}

export function useSearch<T>({ endpoint, base, query, facets, limit = PAGE_SIZE }: { endpoint: string; base: Record<string, unknown>; query: Record<string, unknown>; facets: string[]; /** Results per page (25, 50 or 100). */ limit?: number }) {
  // Stable keys: effects run when the search really changes, not on every render.
  const baseKey = JSON.stringify(base);
  const queryKey = JSON.stringify(query);
  const facetsKey = facets.join(",");
  // Cursors of the pages visited, for this search only: a different search starts at page 1.
  const searchKey = `${baseKey}|${queryKey}|${limit}`;
  const [nav, setNav] = useState<{ key: string; cursors: (string | undefined)[] }>({ key: searchKey, cursors: [undefined] });
  const cursors = nav.key === searchKey ? nav.cursors : [undefined];
  const [page, setPage] = useState<SearchPage<T> | null>(null);
  const [counts, setCounts] = useState<SearchCounts | null>(null);
  const [countsProblem, setCountsProblem] = useState(false);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState<SearchProblem | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const current = useRef<AbortController | null>(null);

  const cursor = cursors[cursors.length - 1];

  const run = useCallback(
    async (ctl: AbortController, withCounts: boolean) => {
      const b = JSON.parse(baseKey) as Record<string, unknown>;
      const q = JSON.parse(queryKey) as Record<string, unknown>;
      setLoading(true);
      setProblem(null);
      try {
        const r = await post(endpoint, { ...b, op: "results", query: { ...q, limit, ...(cursor ? { cursor } : {}) } }, ctl.signal);
        if (ctl.signal.aborted) return;
        if (!r.ok) {
          setProblem(r.problem);
          setCountdown(r.problem.retryAfter);
          return;
        }
        setPage(r.data as SearchPage<T>);
        setLoading(false);
        if (!withCounts) return;
        setCounts(null);
        setCountsProblem(false);
        // Counts take no sort (the server ignores it there).
        const { sort: _sort, ...countQuery } = q;
        void _sort;
        const c = await post(endpoint, { ...b, op: "counts", query: countQuery, facets: facetsKey ? facetsKey.split(",") : [] }, ctl.signal);
        if (ctl.signal.aborted) return;
        if (c.ok) setCounts(c.data as SearchCounts);
        else setCountsProblem(true); // counts are optional: results stay on screen
      } catch (e) {
        if ((e as Error).name !== "AbortError") setProblem({ kind: "unavailable", message: "We couldn't reach search. Check your connection; your filters are kept.", retryAfter: 5 });
      } finally {
        if (!ctl.signal.aborted) setLoading(false);
      }
    },
    [endpoint, baseKey, queryKey, facetsKey, cursor, limit],
  );

  // Counts belong to the search, not the page: fetched again only when the search changes or after a failure.
  const countedKey = useRef<string | null>(null);
  const countedAttempt = useRef(0);
  useEffect(() => {
    current.current?.abort();
    const ctl = new AbortController();
    current.current = ctl;
    const key = `${baseKey}|${queryKey}|${facetsKey}`;
    const withCounts = countedKey.current !== key || countedAttempt.current !== attempt;
    countedKey.current = key;
    countedAttempt.current = attempt;
    void run(ctl, withCounts);
    return () => ctl.abort();
  }, [run, baseKey, queryKey, facetsKey, attempt]);

  // Retry countdown: one automatic retry when it reaches zero, then the customer decides (no loops).
  const autoRetried = useRef(false);
  useEffect(() => {
    autoRetried.current = false;
  }, [queryKey]);
  useEffect(() => {
    if (!problem || problem.kind === "invalid" || problem.kind === "sort" || countdown <= 0) return;
    const t = setTimeout(() => {
      if (countdown === 1 && !autoRetried.current) {
        autoRetried.current = true;
        setAttempt((a) => a + 1);
      }
      setCountdown((c) => c - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [problem, countdown]);

  const pageNumber = cursors.length;
  return {
    page,
    counts,
    countsProblem,
    loading,
    problem,
    countdown,
    pageNumber,
    retry: () => setAttempt((a) => a + 1),
    hasPrevious: pageNumber > 1,
    hasNext: !!page?.nextCursor,
    next: () => {
      if (page?.nextCursor) setNav({ key: searchKey, cursors: [...cursors, page.nextCursor] });
    },
    previous: () => setNav({ key: searchKey, cursors: cursors.length > 1 ? cursors.slice(0, -1) : cursors }),
  };
}
