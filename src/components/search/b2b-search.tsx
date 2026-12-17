"use client";

// People and Companies search (W2.2). Filters live in the URL (src/lib/search/url-state.ts), the
// shared hook runs the search (results, then counts), and the shared frame lays it out. Selection is
// per page (C-66). Bulk actions reuse the existing list, reveal and export flows, which quote first
// and are checked again on the server.

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { BulkBar } from "@/components/app/bulk-bar";
import { ExportButton } from "@/components/b2b/export";
import { BulkReveal } from "@/components/b2b/reveal";
import { AddToList, type ListOption } from "@/components/lists/list-controls";
import { DataTable, FilterChip, Notice, type Column } from "@/components/ui";
import { FUNCTIONS, SENIORITY, SIZE_BANDS } from "@/lib/b2b/labels";
import type { CompanyHit, PersonHit } from "@/lib/search/b2b-types";
import { companyQueryFromParams, formatRange, list, normalizeDomain, parseRange, peopleQueryFromParams, toggleFacet, withParam } from "@/lib/search/url-state";
import { countLabel } from "./count-label";
import { FacetFilter, FlagFilter, RangeFilter, TextFilter, type FacetOption } from "./filters";
import { SearchFrame } from "./search-frame";
import { PAGE_SIZE, useSearch } from "./use-search";

type Option = { id: string; label: string };
type Facet = { key: string; facet: string; title: string; fixed: Option[] | null; label?: (v: string) => string };
type Range = { key: string; title: string; hint?: string; limits: [number, number]; placeholder: [string, string]; unit?: string };

const PEOPLE_HAS = [
  { id: "email", label: "Email on file" },
  { id: "direct_phone", label: "Direct phone on file" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "company_phone", label: "Company phone" },
] as const;
const COMPANY_HAS = [
  { id: "website", label: "Website" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "phone", label: "Company phone" },
] as const;

const capital = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());
let regionNames: Intl.DisplayNames | null = null;
const country = (code: string) => {
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
};
const year = new Date().getUTCFullYear();

export function B2BSearch({
  product,
  workspaceId,
  emirates,
  lists,
  access,
  can,
  companyName = null,
}: {
  product: "people" | "companies";
  workspaceId: string;
  emirates: Option[];
  lists: ListOption[];
  /** Which actions are switched on here (display only; the server re-checks every action). */
  access: { reveals: boolean; exports: boolean };
  /** What this member's role allows (display only; the server re-checks). */
  can: { reveal: boolean; export: boolean };
  /** Name of the company in the `company` filter, for its chip (People only). */
  companyName?: string | null;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const people = product === "people";
  const noun = people ? "people" : "companies";
  // The filters as shown: updated at once on a change (so controls never lag), then confirmed by the
  // URL. A URL change from outside (back button, a link) replaces them.
  const fromUrl = params.toString();
  const [search, setSearch] = useState(fromUrl);
  const [seenUrl, setSeenUrl] = useState(fromUrl);
  if (fromUrl !== seenUrl) {
    setSeenUrl(fromUrl);
    setSearch(fromUrl);
  }
  const current = useMemo(() => new URLSearchParams(search), [search]);

  const go = useCallback(
    (next: string) => {
      setSearch(next);
      router.replace(next ? `${pathname}?${next}` : pathname, { scroll: false });
    },
    [router, pathname],
  );
  const set = (key: string, value: string) => go(withParam(search, key, value));

  // Keywords follow the URL 350 ms after the last keystroke.
  const q = current.get("q") ?? "";
  const [text, setText] = useState(q);
  // Follow the URL when it changes from outside (back button, "Clear filters", a dashboard link).
  const [urlQ, setUrlQ] = useState(q);
  if (q !== urlQ) {
    setUrlQ(q);
    setText(q);
  }
  useEffect(() => {
    if (text.trim() === q) return;
    const t = setTimeout(() => go(withParam(search, "q", text.trim())), 350);
    return () => clearTimeout(t);
  }, [text, q, search, go]);

  const facets: Facet[] = people
    ? [
        { key: "seniority", facet: "seniority", title: "Seniority", fixed: SENIORITY },
        { key: "function", facet: "function", title: "Job function", fixed: FUNCTIONS },
        { key: "emirate", facet: "emirate", title: "Emirate", fixed: emirates },
        { key: "industry", facet: "industry", title: "Company industry", fixed: null, label: capital },
        { key: "size", facet: "size_band", title: "Company size", fixed: SIZE_BANDS },
      ]
    : [
        { key: "industry", facet: "industry", title: "Industry", fixed: null, label: capital },
        { key: "size", facet: "size_band", title: "Company size", fixed: SIZE_BANDS },
        { key: "emirate", facet: "emirate", title: "HQ emirate", fixed: emirates },
        { key: "country", facet: "country", title: "HQ country", fixed: null, label: country },
      ];
  const ranges: Range[] = people
    ? []
    : [
        { key: "employees", title: "Employees", limits: [0, 10_000_000], placeholder: ["e.g. 10", "e.g. 500"] },
        { key: "revenue", title: "Annual revenue", hint: "As reported by the source. The currency isn't stated, so compare like with like.", limits: [0, 1e15], placeholder: ["Min", "Max"] },
        { key: "founded", title: "Founded", limits: [1800, year], placeholder: ["e.g. 1990", `e.g. ${year}`] },
      ];
  const hasOptions: readonly Option[] = people ? PEOPLE_HAS : COMPANY_HAS;
  const flagIds = hasOptions.map((o) => o.id);

  const query = useMemo(
    () => (people ? peopleQueryFromParams(current, flagIds) : companyQueryFromParams(current, flagIds)) as Record<string, unknown>,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the query is fully described by the URL
    [search, people],
  );
  const s = useSearch<PersonHit | CompanyHit>({ endpoint: "/api/app/b2b-search", base: { workspaceId, product }, query, facets: facets.map((f) => f.facet) });

  // Selection belongs to the page on screen: a new page or a new search clears it.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const [shownPage, setShownPage] = useState(s.page);
  if (s.page !== shownPage) {
    setShownPage(s.page);
    setSelected(new Set());
  }

  const optionsFor = (f: Facet): FacetOption[] => {
    const c = s.counts?.facets[f.facet];
    const n = new Map((c?.values ?? []).map((v) => [v.value ?? "", v.count]));
    const base = f.fixed ?? (c?.values ?? []).filter((v) => v.value).map((v) => ({ id: v.value!, label: (f.label ?? ((x: string) => x))(v.value!) }));
    // Values that match this search come first, most results first; the rest keep their order.
    const ranked = base.map((o, i) => ({ o, i, k: n.get(o.id) ?? -1 })).sort((x, y) => y.k - x.k || x.i - y.i);
    return ranked.map(({ o }) => ({ id: o.id, label: o.label, count: n.has(o.id) ? countLabel({ value: n.get(o.id)!, kind: c!.kind }) : undefined }));
  };
  const labelFor = (f: Facet, v: string) => f.fixed?.find((o) => o.id === v)?.label ?? (f.label ?? ((x: string) => x))(v);

  // Active filters, as chips that can each be removed.
  const chips: React.ReactNode[] = [];
  for (const f of facets) {
    for (const v of list(current.get(f.key))) chips.push(<FilterChip key={`${f.key}+${v}`} label={f.title} value={labelFor(f, v)} onRemove={() => go(toggleFacet(search, f.key, v, "off"))} />);
    for (const v of list(current.get(`${f.key}_not`))) chips.push(<FilterChip key={`${f.key}-${v}`} label={f.title} value={labelFor(f, v)} mode="exclude" onRemove={() => go(toggleFacet(search, f.key, v, "off"))} />);
  }
  for (const r of ranges) {
    const v = parseRange(current.get(r.key));
    if (v) chips.push(<FilterChip key={r.key} label={r.title} value={v.min !== undefined && v.max !== undefined ? `${v.min.toLocaleString("en-US")}–${v.max.toLocaleString("en-US")}` : v.min !== undefined ? `at least ${v.min.toLocaleString("en-US")}` : `at most ${v.max!.toLocaleString("en-US")}`} onRemove={() => set(r.key, "")} />);
  }
  const domain = people ? "" : normalizeDomain(current.get("domain") ?? "");
  if (domain) chips.push(<FilterChip key="domain" label="Domain" value={domain} onRemove={() => set("domain", "")} />);
  const has = list(current.get("has")).filter((h) => flagIds.includes(h));
  for (const h of has) chips.push(<FilterChip key={`has-${h}`} label="Has" value={hasOptions.find((o) => o.id === h)!.label} onRemove={() => set("has", has.filter((x) => x !== h).join(","))} />);
  const companyFilter = people ? current.get("company") : null;
  if (companyFilter) chips.push(<FilterChip key="company" label="Company" value={companyName ?? "selected company"} onRemove={() => set("company", "")} />);

  const panel = (
    <>
      {facets.map((f) => (
        <FacetFilter key={f.key} title={f.title} options={optionsFor(f)} include={list(current.get(f.key))} exclude={list(current.get(`${f.key}_not`))} onChange={(v, mode) => go(toggleFacet(search, f.key, v, mode))} emptyText={s.counts ? "No values for this search." : "Loading values…"} />
      ))}
      {ranges.map((r) => {
        const v = parseRange(current.get(r.key));
        return <RangeFilter key={r.key} title={r.title} hint={r.hint} min={v?.min} max={v?.max} limits={r.limits} placeholder={r.placeholder} onApply={(lo, hi) => set(r.key, formatRange(lo, hi))} />;
      })}
      {!people && <TextFilter title="Domain" value={domain} placeholder="example.com" normalize={normalizeDomain} invalid="Enter a domain like example.com." onApply={(v) => set("domain", v)} />}
      <FlagFilter title="Has" options={[...hasOptions]} selected={has} onChange={(next) => set("has", next.join(","))} />
    </>
  );

  const emirateName = (code: string | null) => (code ? (emirates.find((e) => e.id === code)?.label ?? code) : null);
  const seniority = (v: string | null) => (v ? (SENIORITY.find((o) => o.id === v)?.label ?? v) : "—");
  const flagLabels = (flags: string[]) => flags.map((f) => hasOptions.find((o) => o.id === f)?.label).filter(Boolean).join(", ") || "—";
  const peopleColumns: Column<PersonHit>[] = [
    { key: "name", header: "Name", render: (h) => <Link href={`/app/people/${h.id}`} className="font-medium text-brand-green hover:underline">{h.name}</Link> },
    { key: "title", header: "Job title", render: (h) => h.title ?? "—" },
    { key: "company", header: "Company", render: (h) => (h.companyId ? <Link href={`/app/companies/${h.companyId}`} className="hover:underline">{h.companyName ?? "—"}</Link> : (h.companyName ?? "—")) },
    { key: "seniority", header: "Seniority", render: (h) => seniority(h.seniority) },
    { key: "location", header: "Location", render: (h) => emirateName(h.emirate) ?? (h.country ? country(h.country) : "—") },
    { key: "flags", header: "On file", render: (h) => <span className="text-muted">{flagLabels(h.flags)}</span> },
  ];
  const companyColumns: Column<CompanyHit>[] = [
    { key: "name", header: "Company", render: (h) => <Link href={`/app/companies/${h.id}`} className="font-medium text-brand-green hover:underline">{h.name}</Link> },
    { key: "domain", header: "Domain", render: (h) => h.domain ?? "—" },
    { key: "industry", header: "Industry", render: (h) => (h.industry ? capital(h.industry) : "—") },
    { key: "employees", header: "Employees", align: "right", render: (h) => (h.employees !== null ? h.employees.toLocaleString("en-US") : "—") },
    { key: "hq", header: "Headquarters", render: (h) => emirateName(h.hqEmirate) ?? (h.hqCountry ? country(h.hqCountry) : "—") },
    { key: "people", header: "People", align: "right", render: (h) => h.people.toLocaleString("en-US") },
  ];

  const items = s.page?.items ?? [];
  const start = (s.pageNumber - 1) * PAGE_SIZE + 1;
  const filtered = chips.length > 0 || !!q;
  const refs = [...selected].map((id) => `b2b:${id}`);
  const kind = people ? "people" : "companies";

  return (
    <SearchFrame
      label={`Search ${noun}`}
      placeholder={people ? "Name or job title" : "Company name or domain"}
      text={text}
      onText={setText}
      pending={s.loading}
      panel={panel}
      chips={chips}
      activeFilters={chips.length}
      onClearAll={() => go(q ? `q=${encodeURIComponent(q)}` : "")}
      summary={s.loading && !s.page ? "Searching…" : s.counts ? `${countLabel(s.counts.total)} ${s.counts.total.kind === "exact" && s.counts.total.value === 1 ? (people ? "person" : "company") : noun}` : s.countsProblem ? "Counts are busy right now; the results below are complete." : s.page ? "Counting…" : ""}
      problem={s.problem}
      countdown={s.countdown}
      onRetry={s.retry}
      notes={
        s.page && (
          <>
            {!s.page.exhaustive && <Notice tone="info">Many {noun} match these keywords. These results come from a large sample, sorted by name: add a word or a filter to narrow them.</Notice>}
            {(s.page.withheld ?? 0) > 0 && <Notice tone="info">Some results were left out because they&apos;re no longer available.</Notice>}
            {notice && selected.size === 0 && (
              <p role="status" className="text-sm text-muted">
                {notice}
              </p>
            )}
          </>
        )
      }
      pagination={{
        summary: items.length ? `Showing ${start.toLocaleString("en-US")}–${(start + items.length - 1).toLocaleString("en-US")}${s.page?.partial && s.hasNext ? " (this page stopped early to stay fast)" : ""}` : "",
        previous: { enabled: s.hasPrevious && !s.loading, onClick: s.previous },
        next: { enabled: s.hasNext && !s.loading, onClick: s.next },
      }}
    >
      <BulkBar count={selected.size} onClear={() => setSelected(new Set())}>
        <AddToList
          compact
          workspaceId={workspaceId}
          kind={kind}
          refs={refs}
          lists={lists}
          onDone={(m) => {
            setSelected(new Set());
            setNotice(m);
          }}
        />
        {access.exports && can.export && <ExportButton workspaceId={workspaceId} kind={kind} refs={refs} label={`Export ${selected.size}`} />}
        {access.reveals && can.reveal && (
          <BulkReveal
            workspaceId={workspaceId}
            refs={refs}
            onDone={(m) => {
              setSelected(new Set());
              setNotice(m);
            }}
          />
        )}
      </BulkBar>
      {people ? (
        <DataTable<PersonHit>
          caption="People matching the search"
          columns={peopleColumns}
          rows={items as PersonHit[]}
          rowKey={(h) => h.id}
          selection={{ selected, onChange: setSelected, label: (h) => `Select ${h.name}` }}
          state={s.loading ? { kind: "loading" } : { kind: "ready" }}
          empty={filtered ? { title: "No people match", body: "Remove a filter or try other keywords." } : { title: "No people published yet", body: "People appear here once UAEGTM publishes them." }}
        />
      ) : (
        <DataTable<CompanyHit>
          caption="Companies matching the search"
          columns={companyColumns}
          rows={items as CompanyHit[]}
          rowKey={(h) => h.id}
          selection={{ selected, onChange: setSelected, label: (h) => `Select ${h.name}` }}
          state={s.loading ? { kind: "loading" } : { kind: "ready" }}
          empty={filtered ? { title: "No companies match", body: "Remove a filter or try other keywords." } : { title: "No companies published yet", body: "Companies appear here once UAEGTM publishes them." }}
        />
      )}
    </SearchFrame>
  );
}
