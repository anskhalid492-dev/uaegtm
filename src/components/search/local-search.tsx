"use client";

// Customer Local Business search (founder, 2026-12-15, customer experience):
// - Results load first; counts load separately and never hold the results back.
// - Keywords are debounced (350 ms) and every new search cancels the one before it.
// - Filters live in the address bar, so they survive a reload, a retry and the back button.
// - When search is busy or rate-limited the page stays usable: a friendly retry state with a
//   countdown, the filters kept, and no internal error text.

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Notice } from "@/components/ui";

type Option = { id: string; label: string };
type Hit = { id: string; name: string; emirateCode: string | null; placeId: string | null; primaryNodeId: string | null; flags: string[]; businessStatus: string };
type Results = { items: Hit[]; nextCursor: string | null; partial: boolean; exhaustive: boolean };
type Count = { value: number; kind: "exact" | "estimate" | "at_least" };
type Counts = { total: Count; facets: Record<string, { kind: Count["kind"]; values: { value: string | null; count: number }[] }> };
type Problem = { kind: "busy" | "rate_limited" | "unavailable" | "invalid"; message: string; retryAfter: number };

const FLAG_LABELS: Record<string, string> = { website: "Website", email: "Email", phone: "Phone", whatsapp: "WhatsApp", instagram: "Instagram" };

/** "about 12,000" (2 significant figures) for estimates; "12,000+" for lower bounds. */
export function countLabel(c: Count): string {
  if (c.kind === "exact") return c.value.toLocaleString("en-US");
  if (c.kind === "at_least") return `${c.value.toLocaleString("en-US")}+`;
  const mag = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(c.value, 1))) - 1);
  return `about ${(Math.round(c.value / mag) * mag).toLocaleString("en-US")}`;
}

export function LocalSearch({ workspaceId, emirates, categories }: { workspaceId: string; emirates: Option[]; categories: Option[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const q = params.get("q") ?? "";
  const emirate = params.get("emirate") ?? "";
  const category = params.get("category") ?? "";
  const has = params.get("has") ?? "";
  const flags = has.split(",").filter(Boolean);
  const [text, setText] = useState(q);
  const [results, setResults] = useState<Results | null>(null);
  const [more, setMore] = useState<Hit[]>([]);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [countsProblem, setCountsProblem] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const abort = useRef<AbortController | null>(null);

  const setParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(params.toString());
      if (value) next.set(key, value);
      else next.delete(key);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  // Debounce typing: the address bar (and the search) follow 350 ms after the last keystroke.
  useEffect(() => {
    if (text === q) return;
    const t = setTimeout(() => setParam("q", text.trim()), 350);
    return () => clearTimeout(t);
  }, [text, q, setParam]);

  // The search as a string: a stable dependency for the effects below.
  const queryJson = JSON.stringify({
    text: q || undefined,
    emirates: emirate ? { in: [emirate] } : undefined,
    categories: category ? { in: [category] } : undefined,
    flags: has ? { all: flags } : undefined,
  });
  const query = () => JSON.parse(queryJson) as Record<string, unknown>;

  const post = useCallback(
    async (body: object, signal: AbortSignal) => {
      const res = await fetch("/api/app/search", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ workspaceId, ...body }), signal });
      const j = (await res.json().catch(() => ({}))) as { data?: unknown; error?: string; message?: string; retryAfter?: number };
      if (res.ok) return { ok: true as const, data: j.data };
      const kind = j.error === "busy" || j.error === "rate_limited" || j.error === "invalid_query" ? (j.error === "invalid_query" ? "invalid" : j.error) : "unavailable";
      return { ok: false as const, problem: { kind, message: j.message ?? "Search is temporarily unavailable. Your filters are kept: try again in a moment.", retryAfter: j.retryAfter ?? 5 } as Problem };
    },
    [workspaceId],
  );

  // Results first; counts after, separately. A new search cancels the previous one.
  useEffect(() => {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    (async () => {
      setLoading(true);
      setProblem(null);
      setMore([]);
      try {
        const r = await post({ op: "results", query: { ...query(), limit: 25 } }, ctl.signal);
        if (ctl.signal.aborted) return;
        if (!r.ok) {
          setProblem(r.problem);
          setCountdown(r.problem.retryAfter);
          return;
        }
        setResults(r.data as Results);
        setLoading(false);
        setCounts(null);
        setCountsProblem(false);
        const c = await post({ op: "counts", query: query(), facets: ["emirate", "category", "flags"] }, ctl.signal);
        if (ctl.signal.aborted) return;
        if (c.ok) setCounts(c.data as Counts);
        else setCountsProblem(true); // counts are optional: results stay on screen
      } catch (e) {
        if ((e as Error).name !== "AbortError") setProblem({ kind: "unavailable", message: "We couldn't reach search. Check your connection; your filters are kept.", retryAfter: 5 });
      } finally {
        if (!ctl.signal.aborted) setLoading(false);
      }
    })();
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- query() is derived from queryJson
  }, [queryJson, post, attempt]);

  // Retry countdown: one automatic retry when it reaches zero, then the customer decides (no loops).
  const autoRetried = useRef(false);
  useEffect(() => {
    autoRetried.current = false;
  }, [queryJson]);
  useEffect(() => {
    if (!problem || problem.kind === "invalid" || countdown <= 0) return;
    const t = setTimeout(() => {
      if (countdown === 1 && !autoRetried.current) {
        autoRetried.current = true;
        setAttempt((a) => a + 1);
      }
      setCountdown((c) => c - 1);
    }, 1000);
    return () => clearTimeout(t);
  }, [problem, countdown]);

  const loadMore = async () => {
    const from = results?.nextCursor;
    if (!from) return;
    const ctl = new AbortController();
    const r = await post({ op: "results", query: { ...query(), limit: 25, cursor: from } }, ctl.signal);
    if (r.ok) {
      const d = r.data as Results;
      setMore((m) => [...m, ...d.items]);
      setResults((x) => (x ? { ...x, nextCursor: d.nextCursor, partial: d.partial } : x));
    } else setProblem(r.problem);
  };

  const label = (opts: Option[], id: string | null) => opts.find((o) => o.id === id)?.label ?? id ?? "—";
  const items = [...(results?.items ?? []), ...more];

  return (
    <div className="space-y-4">
      <form
        role="search"
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          setParam("q", text.trim());
        }}
      >
        <label className="flex min-w-60 flex-1 flex-col gap-1 text-sm">
          Keywords
          <input className="rounded border border-line px-3 py-2" value={text} onChange={(e) => setText(e.target.value)} placeholder="Business name or category" maxLength={200} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Emirate
          <select className="rounded border border-line px-3 py-2" value={emirate} onChange={(e) => setParam("emirate", e.target.value)}>
            <option value="">All emirates</option>
            {emirates.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Category
          <select className="rounded border border-line px-3 py-2" value={category} onChange={(e) => setParam("category", e.target.value)}>
            <option value="">All categories</option>
            {categories.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <fieldset className="flex flex-wrap gap-3 text-sm">
          <legend className="sr-only">Has</legend>
          {Object.entries(FLAG_LABELS).map(([k, l]) => (
            <label key={k} className="flex items-center gap-1.5">
              <input type="checkbox" checked={flags.includes(k)} onChange={(e) => setParam("has", (e.target.checked ? [...flags, k] : flags.filter((f) => f !== k)).join(","))} />
              Has {l.toLowerCase()}
            </label>
          ))}
        </fieldset>
      </form>

      {problem && (
        <Notice tone={problem.kind === "invalid" ? "error" : "warn"} title={problem.kind === "rate_limited" ? "Slow down a little" : problem.kind === "invalid" ? "Check the search" : "Search is busy"}>
          <p>{problem.message}</p>
          {problem.kind !== "invalid" && (
            <p className="mt-2 flex items-center gap-3">
              <Button size="sm" variant="secondary" disabled={countdown > 0} onClick={() => setAttempt((a) => a + 1)}>
                {countdown > 0 ? `Try again in ${countdown} s` : "Try again"}
              </Button>
            </p>
          )}
        </Notice>
      )}

      <p className="text-sm text-muted" aria-live="polite">
        {loading ? "Searching…" : counts ? `${countLabel(counts.total)} businesses` : countsProblem ? "Counts are busy right now; results are complete below." : results ? "Counting…" : ""}
      </p>

      {results && !problem && (
        <>
          {!results.exhaustive && <Notice tone="info">Many businesses match these keywords. These results are sorted by name from a large sample: add a word or a filter to narrow them.</Notice>}
          {items.length === 0 ? (
            <p className="text-sm">No businesses match. Remove a filter or try other keywords.</p>
          ) : (
            <ul className="divide-y divide-line rounded border border-line">
              {items.map((h) => (
                <li key={h.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2.5 text-sm">
                  <Link href={`/app/search/${h.id}`} className="font-medium text-brand-green hover:underline">
                    {h.name}
                  </Link>
                  <span className="text-muted">
                    {label(categories, h.primaryNodeId)} · {label(emirates, h.emirateCode)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {results.nextCursor && (
            <Button size="sm" variant="secondary" onClick={loadMore}>
              {results.partial ? "Keep searching" : "Show more"}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
