"use client";

// Customer People and Companies search. Same behaviour as Local Business search (local-search.tsx):
// results first and counts separately, debounced keywords, every new search cancels the previous one,
// filters in the address bar, and a friendly retry state when search is busy. Contact values are
// never shown here: only whether something is on file.

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Notice } from "@/components/ui";
import { ExportButton } from "@/components/b2b/export";
import { BulkReveal } from "@/components/b2b/reveal";
import { AddToList, type ListOption } from "@/components/lists/list-controls";
import { FUNCTIONS, SENIORITY, SIZE_BANDS } from "@/lib/b2b/labels";
import { countLabel } from "./local-search";

type Option = { id: string; label: string };
type Count = { value: number; kind: "exact" | "estimate" | "at_least" };
type Counts = {
  total: Count;
  facets: Record<
    string,
    { kind: Count["kind"]; values: { value: string | null; count: number }[] }
  >;
};
type Problem = {
  kind: "busy" | "rate_limited" | "unavailable" | "invalid";
  message: string;
  retryAfter: number;
};
type Row = Record<string, unknown> & {
  id: string;
  name: string;
  flags: string[];
};
type Results = {
  items: Row[];
  nextCursor: string | null;
  partial: boolean;
  exhaustive: boolean;
};

const PEOPLE_HAS: Option[] = [
  { id: "email", label: "Email on file" },
  { id: "direct_phone", label: "Direct phone on file" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "company_phone", label: "Company phone" },
];
const COMPANY_HAS: Option[] = [
  { id: "website", label: "Website" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "phone", label: "Company phone" },
];

const capital = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());

export function B2BSearch({
  product,
  workspaceId,
  emirates,
  lists,
  access,
}: {
  product: "people" | "companies";
  workspaceId: string;
  emirates: Option[];
  lists: ListOption[];
  /** Which actions are switched on here (display only; the server re-checks every action). */
  access: { reveals: boolean; exports: boolean };
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const get = (k: string) => params.get(k) ?? "";
  const q = get("q");
  const has = get("has").split(",").filter(Boolean);
  const [text, setText] = useState(q);
  const [results, setResults] = useState<Results | null>(null);
  const [more, setMore] = useState<Row[]>([]);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [loading, setLoading] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [countsProblem, setCountsProblem] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const abort = useRef<AbortController | null>(null);
  const people = product === "people";
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [listNotice, setListNotice] = useState<string | null>(null);
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const setParam = useCallback(
    (key: string, value: string) => {
      const next = new URLSearchParams(params.toString());
      if (value) next.set(key, value);
      else next.delete(key);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    },
    [params, pathname, router],
  );

  useEffect(() => {
    if (text === q) return;
    const t = setTimeout(() => setParam("q", text.trim()), 350);
    return () => clearTimeout(t);
  }, [text, q, setParam]);

  const one = (k: string) => (get(k) ? { in: [get(k)] } : undefined);
  const queryJson = JSON.stringify(
    people
      ? {
          text: q || undefined,
          seniority: one("seniority"),
          function: one("function"),
          emirates: one("emirate"),
          industries: one("industry"),
          sizeBands: one("size"),
          flags: has.length ? { all: has } : undefined,
        }
      : {
          text: q || undefined,
          industries: one("industry"),
          sizeBands: one("size"),
          emirates: one("emirate"),
          countries: one("country"),
          flags: has.length ? { all: has } : undefined,
        },
  );
  const query = () => JSON.parse(queryJson) as Record<string, unknown>;
  const facets = people
    ? ["seniority", "function", "emirate", "industry", "size_band"]
    : ["industry", "size_band", "emirate", "country"];

  const post = useCallback(
    async (body: object, signal: AbortSignal) => {
      const res = await fetch("/api/app/b2b-search", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ workspaceId, product, ...body }),
        signal,
      });
      const j = (await res.json().catch(() => ({}))) as {
        data?: unknown;
        error?: string;
        message?: string;
        retryAfter?: number;
      };
      if (res.ok) return { ok: true as const, data: j.data };
      const kind =
        j.error === "busy" || j.error === "rate_limited"
          ? j.error
          : j.error === "invalid_query"
            ? "invalid"
            : "unavailable";
      return {
        ok: false as const,
        problem: {
          kind,
          message:
            j.message ??
            "Search is temporarily unavailable. Your filters are kept: try again in a moment.",
          retryAfter: j.retryAfter ?? 5,
        } as Problem,
      };
    },
    [workspaceId, product],
  );

  useEffect(() => {
    abort.current?.abort();
    const ctl = new AbortController();
    abort.current = ctl;
    (async () => {
      setLoading(true);
      setProblem(null);
      setMore([]);
      setSelected(new Set());
      try {
        const r = await post(
          { op: "results", query: { ...query(), limit: 25 } },
          ctl.signal,
        );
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
        const c = await post(
          { op: "counts", query: query(), facets },
          ctl.signal,
        );
        if (ctl.signal.aborted) return;
        if (c.ok) setCounts(c.data as Counts);
        else setCountsProblem(true);
      } catch (e) {
        if ((e as Error).name !== "AbortError")
          setProblem({
            kind: "unavailable",
            message:
              "We couldn't reach search. Check your connection; your filters are kept.",
            retryAfter: 5,
          });
      } finally {
        if (!ctl.signal.aborted) setLoading(false);
      }
    })();
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- query() and facets derive from queryJson and product
  }, [queryJson, post, attempt]);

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
    const r = await post(
      { op: "results", query: { ...query(), limit: 25, cursor: from } },
      new AbortController().signal,
    );
    if (r.ok) {
      const d = r.data as Results;
      setMore((m) => [...m, ...d.items]);
      setResults((x) =>
        x ? { ...x, nextCursor: d.nextCursor, partial: d.partial } : x,
      );
    } else setProblem(r.problem);
  };

  // Options with counts for the current search (each facet ignores its own filter).
  const counted = (
    facet: string,
    fixed: Option[] | null,
    labelOf: (v: string) => string = (v) => v,
  ): Option[] => {
    const vals = counts?.facets[facet];
    const n = new Map(
      (vals?.values ?? []).map((v) => [v.value ?? "", v.count]),
    );
    const base =
      fixed ??
      (vals?.values ?? [])
        .filter((v) => v.value)
        .map((v) => ({ id: v.value!, label: labelOf(v.value!) }));
    return base.map((o) => ({
      id: o.id,
      label: n.has(o.id)
        ? `${o.label} (${countLabel({ value: n.get(o.id)!, kind: vals!.kind })})`
        : o.label,
    }));
  };
  const labelOf = (opts: Option[], id: unknown) =>
    typeof id === "string" ? (opts.find((o) => o.id === id)?.label ?? id) : "—";
  const select = (key: string, label: string, all: string, opts: Option[]) => (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <select
        className="rounded border border-line px-3 py-2"
        value={get(key)}
        onChange={(e) => setParam(key, e.target.value)}
      >
        <option value="">{all}</option>
        {get(key) && !opts.some((o) => o.id === get(key)) && (
          <option value={get(key)}>{get(key)}</option>
        )}
        {opts.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
  const items = [...(results?.items ?? []), ...more];
  const noun = people ? "people" : "companies";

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
          <input
            className="rounded border border-line px-3 py-2"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              people ? "Name or job title" : "Company name or domain"
            }
            maxLength={200}
          />
        </label>
        {people &&
          select(
            "seniority",
            "Seniority",
            "Any seniority",
            counted("seniority", SENIORITY),
          )}
        {people &&
          select(
            "function",
            "Job function",
            "Any function",
            counted("function", FUNCTIONS),
          )}
        {select(
          "industry",
          "Industry",
          "All industries",
          counted("industry", null, capital),
        )}
        {select(
          "size",
          "Company size",
          "Any size",
          counted("size_band", SIZE_BANDS),
        )}
        {select(
          "emirate",
          people ? "Emirate" : "HQ emirate",
          "All emirates",
          counted("emirate", emirates),
        )}
        {!people &&
          select(
            "country",
            "HQ country",
            "All countries",
            counted("country", null),
          )}
        <fieldset className="flex flex-wrap gap-3 text-sm">
          <legend className="sr-only">Has</legend>
          {(people ? PEOPLE_HAS : COMPANY_HAS).map((o) => (
            <label key={o.id} className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={has.includes(o.id)}
                onChange={(e) =>
                  setParam(
                    "has",
                    (e.target.checked
                      ? [...has, o.id]
                      : has.filter((f) => f !== o.id)
                    ).join(","),
                  )
                }
              />
              {o.label}
            </label>
          ))}
        </fieldset>
      </form>

      {problem && (
        <Notice
          tone={problem.kind === "invalid" ? "error" : "warn"}
          title={
            problem.kind === "rate_limited"
              ? "Slow down a little"
              : problem.kind === "invalid"
                ? "Check the search"
                : "Search is busy"
          }
        >
          <p>{problem.message}</p>
          {problem.kind !== "invalid" && (
            <p className="mt-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={countdown > 0}
                onClick={() => setAttempt((a) => a + 1)}
              >
                {countdown > 0 ? `Try again in ${countdown} s` : "Try again"}
              </Button>
            </p>
          )}
        </Notice>
      )}

      <p className="text-sm text-muted" aria-live="polite">
        {loading
          ? "Searching…"
          : counts
            ? `${countLabel(counts.total)} ${noun}`
            : countsProblem
              ? "Counts are busy right now; results are complete below."
              : results
                ? "Counting…"
                : ""}
      </p>

      {results && !problem && (
        <>
          {!results.exhaustive && (
            <Notice tone="info">
              Many {noun} match these keywords. These results come from a large
              sample, sorted by name: add a word or a filter to narrow them.
            </Notice>
          )}
          {listNotice && selected.size === 0 && (
            <p role="status" className="text-sm text-muted">
              {listNotice}
            </p>
          )}
          {selected.size > 0 && (
            <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded border border-line bg-white px-4 py-2 text-sm">
              <span>{selected.size.toLocaleString("en-US")} selected</span>
              <AddToList
                compact
                workspaceId={workspaceId}
                kind={people ? "people" : "companies"}
                refs={[...selected].map((id) => `b2b:${id}`)}
                lists={lists}
                onDone={(m) => {
                  setSelected(new Set());
                  setListNotice(m);
                }}
              />
              {access.exports && (
                <ExportButton
                  workspaceId={workspaceId}
                  kind={people ? "people" : "companies"}
                  refs={[...selected].map((id) => `b2b:${id}`)}
                  label={`Export ${selected.size}`}
                />
              )}
              {access.reveals && (
                <BulkReveal
                  workspaceId={workspaceId}
                  refs={[...selected].map((id) => `b2b:${id}`)}
                  onDone={(m) => {
                    setSelected(new Set());
                    setListNotice(m);
                  }}
                />
              )}
              <Button
                size="sm"
                variant="quiet"
                onClick={() => setSelected(new Set())}
              >
                Clear
              </Button>
            </div>
          )}
          {items.length === 0 ? (
            <p className="text-sm">
              No {noun} match. Remove a filter or try other keywords.
            </p>
          ) : (
            <div className="overflow-x-auto rounded border border-line">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-white text-muted">
                  {people ? (
                    <tr>
                      <th className="w-8 px-3 py-2">
                        <span className="sr-only">Select</span>
                      </th>
                      <th className="px-4 py-2 font-medium">Name</th>
                      <th className="px-4 py-2 font-medium">Job title</th>
                      <th className="px-4 py-2 font-medium">Company</th>
                      <th className="px-4 py-2 font-medium">Seniority</th>
                      <th className="px-4 py-2 font-medium">Location</th>
                      <th className="px-4 py-2 font-medium">On file</th>
                    </tr>
                  ) : (
                    <tr>
                      <th className="w-8 px-3 py-2">
                        <span className="sr-only">Select</span>
                      </th>
                      <th className="px-4 py-2 font-medium">Company</th>
                      <th className="px-4 py-2 font-medium">Domain</th>
                      <th className="px-4 py-2 font-medium">Industry</th>
                      <th className="px-4 py-2 font-medium">Size</th>
                      <th className="px-4 py-2 font-medium">Headquarters</th>
                      <th className="px-4 py-2 text-right font-medium">
                        People
                      </th>
                    </tr>
                  )}
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((h) =>
                    people ? (
                      <tr key={h.id}>
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            aria-label={`Select ${h.name}`}
                            checked={selected.has(h.id)}
                            onChange={() => toggle(h.id)}
                          />
                        </td>
                        <td className="px-4 py-2 font-medium">
                          <Link
                            href={`/app/people/${h.id}`}
                            className="text-brand-green hover:underline"
                          >
                            {h.name}
                          </Link>
                        </td>
                        <td className="px-4 py-2">
                          {(h.title as string) ?? "—"}
                        </td>
                        <td className="px-4 py-2">
                          {h.companyId ? (
                            <Link
                              href={`/app/companies/${h.companyId as string}`}
                              className="hover:underline"
                            >
                              {(h.companyName as string) ?? "—"}
                            </Link>
                          ) : (
                            ((h.companyName as string) ?? "—")
                          )}
                        </td>
                        <td className="px-4 py-2">
                          {labelOf(SENIORITY, h.seniority)}
                        </td>
                        <td className="px-4 py-2">
                          {h.emirate
                            ? labelOf(emirates, h.emirate)
                            : ((h.country as string) ?? "—")}
                        </td>
                        <td className="px-4 py-2 text-muted">
                          {h.flags
                            .filter((f) => f !== "email_reported_verified")
                            .map((f) => labelOf(PEOPLE_HAS, f))
                            .join(", ") || "—"}
                        </td>
                      </tr>
                    ) : (
                      <tr key={h.id}>
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            aria-label={`Select ${h.name}`}
                            checked={selected.has(h.id)}
                            onChange={() => toggle(h.id)}
                          />
                        </td>
                        <td className="px-4 py-2 font-medium">
                          <Link
                            href={`/app/companies/${h.id}`}
                            className="text-brand-green hover:underline"
                          >
                            {h.name}
                          </Link>
                        </td>
                        <td className="px-4 py-2">
                          {(h.domain as string) ?? "—"}
                        </td>
                        <td className="px-4 py-2">
                          {h.industry ? capital(h.industry as string) : "—"}
                        </td>
                        <td className="px-4 py-2">
                          {(h.sizeBand as string) ?? "—"}
                        </td>
                        <td className="px-4 py-2">
                          {h.hqEmirate
                            ? labelOf(emirates, h.hqEmirate)
                            : ((h.hqCountry as string) ?? "—")}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">
                          {(h.people as number).toLocaleString("en-US")}
                        </td>
                      </tr>
                    ),
                  )}
                </tbody>
              </table>
            </div>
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
