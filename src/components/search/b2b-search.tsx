"use client";

// People and Companies search (W2.2). Filters live in the URL (src/lib/search/url-state.ts), the
// shared hook runs the search (results, then counts), and the shared frame lays it out. Selection is
// per page (C-66). Bulk actions reuse the existing list, reveal and export flows, which quote first
// and are checked again on the server.

import Link from "next/link";
import { useMemo, useState } from "react";
import { BulkBar } from "@/components/app/bulk-bar";
import { ExportButton } from "@/components/b2b/export";
import { AddToList, type ListOption } from "@/components/lists/list-controls";
import { FilterChip, Notice } from "@/components/ui";
import { BulkReveal, RowReveal } from "@/components/b2b/reveal";
import { AvailabilityIcons, COMPANY_AVAILABILITY, PEOPLE_AVAILABILITY } from "./availability";
import { ResultCard, ResultCards } from "./result-cards";
import { Cell, ResultsTable, type ResultColumn } from "./results-table";
import { FUNCTIONS, SENIORITY, SIZE_BANDS } from "@/lib/b2b/labels";
import type { CompanyHit, PersonHit } from "@/lib/search/b2b-types";
import { companyQueryFromParams, formatRange, list, normalizeDomain, parseRange, peopleQueryFromParams, toggleFacet } from "@/lib/search/url-state";
import { countLabel, rangeLabel } from "./count-label";
import { FacetFilter, FlagFilter, RangeFilter, rankOptions, TextFilter, type FacetOption } from "./filters";
import { SearchFrame } from "./search-frame";
import { PAGE_SIZE, useSearch } from "./use-search";
import { useUrlFilters } from "./use-url-filters";

type Option = { id: string; label: string };
type Facet = {
  key: string;
  facet: string;
  title: string;
  fixed: Option[] | null;
  label?: (v: string) => string;
};
type Range = {
  key: string;
  title: string;
  hint?: string;
  limits: [number, number];
  placeholder: [string, string];
  unit?: string;
};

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
  banner,
  embedded = false,
  headerEnd,
}: {
  /** Inside Habibi on Home (see SearchFrame). */
  embedded?: boolean;
  headerEnd?: React.ReactNode;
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
  /** A notice for the whole page (e.g. reveals or exports switched off). */
  banner?: React.ReactNode;
}) {
  const { search, current, go, set, q, text, setText, clearFilters } = useUrlFilters();
  const people = product === "people";
  const noun = people ? "people" : "companies";

  const facets: Facet[] = people
    ? [
        {
          key: "seniority",
          facet: "seniority",
          title: "Seniority",
          fixed: SENIORITY,
        },
        {
          key: "function",
          facet: "function",
          title: "Job function",
          fixed: FUNCTIONS,
        },
        { key: "emirate", facet: "emirate", title: "Emirate", fixed: emirates },
        {
          key: "industry",
          facet: "industry",
          title: "Company industry",
          fixed: null,
          label: capital,
        },
        {
          key: "size",
          facet: "size_band",
          title: "Company size",
          fixed: SIZE_BANDS,
        },
      ]
    : [
        {
          key: "industry",
          facet: "industry",
          title: "Industry",
          fixed: null,
          label: capital,
        },
        {
          key: "size",
          facet: "size_band",
          title: "Company size",
          fixed: SIZE_BANDS,
        },
        {
          key: "emirate",
          facet: "emirate",
          title: "HQ emirate",
          fixed: emirates,
        },
        {
          key: "country",
          facet: "country",
          title: "HQ country",
          fixed: null,
          label: country,
        },
      ];
  const ranges: Range[] = people
    ? []
    : [
        {
          key: "employees",
          title: "Employees",
          limits: [0, 10_000_000],
          placeholder: ["e.g. 10", "e.g. 500"],
        },
        {
          key: "revenue",
          title: "Annual revenue",
          hint: "As reported by the source. The currency isn't stated, so compare like with like.",
          limits: [0, 1e15],
          placeholder: ["Min", "Max"],
        },
        {
          key: "founded",
          title: "Founded",
          limits: [1800, year],
          placeholder: ["e.g. 1990", `e.g. ${year}`],
        },
      ];
  const hasOptions: readonly Option[] = people ? PEOPLE_HAS : COMPANY_HAS;
  const flagIds = hasOptions.map((o) => o.id);

  const query = useMemo(
    () => (people ? peopleQueryFromParams(current, flagIds) : companyQueryFromParams(current, flagIds)) as Record<string, unknown>,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the query is fully described by the URL
    [search, people],
  );
  const s = useSearch<PersonHit | CompanyHit>({
    endpoint: "/api/app/b2b-search",
    base: { workspaceId, product },
    query,
    facets: facets.map((f) => f.facet),
  });

  // Selection belongs to the page on screen: a new page or a new search clears it.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const toggleOne = (id: string, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    setSelected(next);
  };
  const [shownPage, setShownPage] = useState(s.page);
  if (s.page !== shownPage) {
    setShownPage(s.page);
    setSelected(new Set());
  }

  const optionsFor = (f: Facet): FacetOption[] => rankOptions(f.fixed, s.counts?.facets[f.facet], f.label);
  const labelFor = (f: Facet, v: string) => f.fixed?.find((o) => o.id === v)?.label ?? (f.label ?? ((x: string) => x))(v);

  // Active filters, as chips that can each be removed.
  const chips: React.ReactNode[] = [];
  for (const f of facets) {
    for (const v of list(current.get(f.key))) chips.push(<FilterChip key={`${f.key}+${v}`} label={f.title} value={labelFor(f, v)} onRemove={() => go(toggleFacet(search, f.key, v, "off"))} />);
    for (const v of list(current.get(`${f.key}_not`)))
      chips.push(<FilterChip key={`${f.key}-${v}`} label={f.title} value={labelFor(f, v)} mode="exclude" onRemove={() => go(toggleFacet(search, f.key, v, "off"))} />);
  }
  for (const r of ranges) {
    const v = parseRange(current.get(r.key));
    if (v)
      chips.push(
        <FilterChip
          key={r.key}
          label={r.title}
          value={
            v.min !== undefined && v.max !== undefined
              ? `${v.min.toLocaleString("en-US")}–${v.max.toLocaleString("en-US")}`
              : v.min !== undefined
                ? `at least ${v.min.toLocaleString("en-US")}`
                : `at most ${v.max!.toLocaleString("en-US")}`
          }
          onRemove={() => set(r.key, "")}
        />,
      );
  }
  const domain = people ? "" : normalizeDomain(current.get("domain") ?? "");
  if (domain) chips.push(<FilterChip key="domain" label="Domain" value={domain} onRemove={() => set("domain", "")} />);
  const has = list(current.get("has")).filter((h) => flagIds.includes(h));
  for (const h of has) chips.push(<FilterChip key={`has-${h}`} label="Has" value={hasOptions.find((o) => o.id === h)!.label} onRemove={() => set("has", has.filter((x) => x !== h).join(","))} />);
  const companyFilter = people ? current.get("company") : null;
  if (companyFilter) chips.push(<FilterChip key="company" label="Company" value={companyName ?? "selected company"} onRemove={() => set("company", "")} />);

  const panel = (
    <>
      {facets.map((f, i) => (
        <FacetFilter
          key={f.key}
          defaultOpen={i < 3}
          title={f.title}
          options={optionsFor(f)}
          include={list(current.get(f.key))}
          exclude={list(current.get(`${f.key}_not`))}
          onChange={(v, mode) => go(toggleFacet(search, f.key, v, mode))}
          emptyText={s.counts ? "No values for this search." : "Loading values…"}
        />
      ))}
      {ranges.map((r) => {
        const v = parseRange(current.get(r.key));
        return <RangeFilter key={r.key} title={r.title} hint={r.hint} min={v?.min} max={v?.max} limits={r.limits} placeholder={r.placeholder} onApply={(lo, hi) => set(r.key, formatRange(lo, hi))} />;
      })}
      {!people && <TextFilter title="Domain" value={domain} placeholder="example.com" normalize={normalizeDomain} invalid="Enter a domain like example.com." onApply={(v) => set("domain", v)} />}
      <FlagFilter defaultOpen title="Has" options={[...hasOptions]} selected={has} onChange={(next) => set("has", next.join(","))} />
    </>
  );

  const emirateName = (code: string | null) => (code ? (emirates.find((e) => e.id === code)?.label ?? code) : null);
  const seniority = (v: string | null) => (v ? (SENIORITY.find((o) => o.id === v)?.label ?? v) : "—");
  const fn = (v: string | null) => (v ? (FUNCTIONS.find((o) => o.id === v)?.label ?? v) : "—");
  const location = (emirate: string | null, c: string | null) => emirateName(emirate) ?? (c ? country(c) : "—");
  const personFlags = (h: PersonHit) => {
    const items = PEOPLE_AVAILABILITY(h.flags);
    // The source's own email status, labelled as the source's claim, never as our verification.
    if (h.flags.includes("email_reported_verified")) items[0] = { ...items[0], label: "email (source reports verified)" };
    return items;
  };
  const canReveal = access.reveals && can.reveal;
  const nameLink = (href: string, label: string) => (
    <Link href={href} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink" title={label}>
      {label}
    </Link>
  );
  const companyLink = (id: string | null, label: string | null) =>
    id ? (
      <Link href={`/app/companies/${id}`} className="hover:underline" title={label ?? undefined}>
        {label ?? "—"}
      </Link>
    ) : (
      <Cell title={label}>{label ?? "—"}</Cell>
    );
  const peopleColumns: ResultColumn<PersonHit>[] = [
    { key: "name", header: "Name", width: "12rem", render: (h) => nameLink(`/app/people/${h.id}`, h.name) },
    { key: "title", header: "Job title", width: "14rem", render: (h) => <Cell title={h.title}>{h.title ?? "—"}</Cell> },
    { key: "company", header: "Company", width: "12rem", render: (h) => companyLink(h.companyId, h.companyName) },
    { key: "seniority", header: "Seniority", render: (h) => seniority(h.seniority) },
    { key: "function", header: "Function", render: (h) => fn(h.function) },
    { key: "location", header: "Location", render: (h) => location(h.emirate, h.country) },
    { key: "flags", header: "On file", render: (h) => <AvailabilityIcons items={personFlags(h)} /> },
    ...(canReveal
      ? [{ key: "actions", header: "Contact", render: (h: PersonHit) => <RowReveal workspaceId={workspaceId} kind="people" refId={`b2b:${h.id}`} name={h.name} email={h.flags.includes("email")} phone={h.flags.includes("direct_phone")} /> }]
      : []),
  ];
  const personCard = (h: PersonHit) => (
    <ResultCard
      key={h.id}
      selected={selected.has(h.id)}
      onSelect={(on) => toggleOne(h.id, on)}
      selectLabel={`Select ${h.name}`}
      title={nameLink(`/app/people/${h.id}`, h.name)}
      lines={[h.title ?? null, [h.companyName, location(h.emirate, h.country)].filter((x) => x && x !== "—").join(" · ") || null]}
      footer={
        <>
          <AvailabilityIcons items={personFlags(h)} />
          {canReveal && <RowReveal workspaceId={workspaceId} kind="people" refId={`b2b:${h.id}`} name={h.name} email={h.flags.includes("email")} phone={h.flags.includes("direct_phone")} />}
        </>
      }
    />
  );
  const size = (v: string | null) => (v ? (SIZE_BANDS.find((o) => o.id === v)?.label ?? v) : "—");
  const companyFlags = (h: CompanyHit) => COMPANY_AVAILABILITY(h.flags);
  const peopleAt = (h: CompanyHit) =>
    h.people > 0 ? (
      <Link href={`/app/people?company=${h.id}`} className="hover:underline" aria-label={`${h.people.toLocaleString("en-US")} people at ${h.name}`}>
        {h.people.toLocaleString("en-US")}
      </Link>
    ) : (
      "0"
    );
  const companyReveal = (h: CompanyHit) => <RowReveal workspaceId={workspaceId} kind="companies" refId={`b2b:${h.id}`} name={h.name} email={h.flags.includes("generic_email")} phone={h.flags.includes("phone")} />;
  const companyColumns: ResultColumn<CompanyHit>[] = [
    { key: "name", header: "Company", width: "13rem", render: (h) => nameLink(`/app/companies/${h.id}`, h.name) },
    { key: "domain", header: "Domain", render: (h) => <Cell title={h.domain}>{h.domain ?? "—"}</Cell> },
    { key: "industry", header: "Industry", width: "10rem", render: (h) => <Cell title={h.industry ? capital(h.industry) : null}>{h.industry ? capital(h.industry) : "—"}</Cell> },
    { key: "employees", header: "Employees", align: "right", render: (h) => (h.employees !== null ? h.employees.toLocaleString("en-US") : "—") },
    { key: "size", header: "Size", render: (h) => size(h.sizeBand) },
    { key: "hq", header: "Headquarters", render: (h) => location(h.hqEmirate, h.hqCountry) },
    { key: "people", header: "People", align: "right", render: peopleAt },
    { key: "flags", header: "On file", render: (h) => <AvailabilityIcons items={companyFlags(h)} /> },
    ...(canReveal ? [{ key: "actions", header: "Contact", render: companyReveal }] : []),
  ];
  const companyCard = (h: CompanyHit) => (
    <ResultCard
      key={h.id}
      selected={selected.has(h.id)}
      onSelect={(on) => toggleOne(h.id, on)}
      selectLabel={`Select ${h.name}`}
      title={nameLink(`/app/companies/${h.id}`, h.name)}
      lines={[[h.domain, h.industry ? capital(h.industry) : null].filter(Boolean).join(" · ") || null, [h.employees !== null ? `${h.employees.toLocaleString("en-US")} employees` : null, location(h.hqEmirate, h.hqCountry)].filter((x) => x && x !== "—").join(" · ") || null]}
      footer={
        <>
          <AvailabilityIcons items={companyFlags(h)} />
          <span className="flex items-center gap-3 text-sm">
            {h.people > 0 ? (
              <Link href={`/app/people?company=${h.id}`} className="underline underline-offset-4">
                {h.people.toLocaleString("en-US")} {h.people === 1 ? "person" : "people"}
              </Link>
            ) : (
              <span className="text-muted">No people yet</span>
            )}
            {canReveal && companyReveal(h)}
          </span>
        </>
      }
    />
  );

  const items = s.page?.items ?? [];
  const start = (s.pageNumber - 1) * PAGE_SIZE + 1;
  const filtered = chips.length > 0 || !!q;
  const refs = [...selected].map((id) => `b2b:${id}`);
  const kind = people ? "people" : "companies";

  return (
    <SearchFrame
      cards={
        people ? (
          <ResultCards label="People matching the search" loading={s.loading} count={items.length} empty={filtered ? { title: "No people match", body: "Remove a filter or try other keywords." } : { title: "No people published yet", body: "People appear here once UAEGTM publishes them." }}>
            {(items as PersonHit[]).map(personCard)}
          </ResultCards>
        ) : (
          <ResultCards label="Companies matching the search" loading={s.loading} count={items.length} empty={filtered ? { title: "No companies match", body: "Remove a filter or try other keywords." } : { title: "No companies published yet", body: "Companies appear here once UAEGTM publishes them." }}>
            {(items as CompanyHit[]).map(companyCard)}
          </ResultCards>
        )
      }
      title={people ? "Find people" : "Find companies"}
      description={
        people
          ? "Published UAE professionals. Contact details stay masked until your workspace reveals them."
          : "Published companies with UAE presence: industry, size, headcount, revenue, founding year and headquarters."
      }
      banner={banner}
      embedded={embedded}
      headerEnd={headerEnd}
      label={`Search ${noun}`}
      placeholder={people ? "Name or job title" : "Company name or domain"}
      text={text}
      onText={setText}
      pending={s.loading}
      panel={panel}
      chips={chips}
      activeFilters={chips.length}
      onClearAll={clearFilters}
      summary={
        s.loading && !s.page ? (
          "Searching…"
        ) : s.counts ? (
          <>
            <strong className="font-semibold text-ink tabular-nums">{countLabel(s.counts.total)}</strong>{" "}
            {s.counts.total.kind === "exact" && s.counts.total.value === 1 ? (people ? "person" : "company") : noun}
          </>
        ) : s.countsProblem ? (
          "Counts are busy right now; the results below are complete."
        ) : s.page ? (
          "Counting…"
        ) : (
          ""
        )
      }
      selection={
        selected.size > 0 ? (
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
            {access.reveals && can.reveal && <BulkReveal workspaceId={workspaceId} kind={kind} refs={refs} onDone={() => setSelected(new Set())} />}
          </BulkBar>
        ) : undefined
      }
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
        summary: rangeLabel(start, items.length, s.counts?.total ?? null, !!(s.page?.partial && s.hasNext)),
        previous: { enabled: s.hasPrevious && !s.loading, onClick: s.previous },
        next: { enabled: s.hasNext && !s.loading, onClick: s.next },
      }}
    >
      {people ? (
        <ResultsTable<PersonHit>
          caption="People matching the search"
          columns={peopleColumns}
          rows={items as PersonHit[]}
          rowKey={(h) => h.id}
          selection={{ selected, onChange: setSelected, label: (h) => `Select ${h.name}` }}
          loading={s.loading}
          empty={filtered ? { title: "No people match", body: "Remove a filter or try other keywords." } : { title: "No people published yet", body: "People appear here once UAEGTM publishes them." }}
        />
      ) : (
        <ResultsTable<CompanyHit>
          caption="Companies matching the search"
          columns={companyColumns}
          rows={items as CompanyHit[]}
          rowKey={(h) => h.id}
          selection={{ selected, onChange: setSelected, label: (h) => `Select ${h.name}` }}
          loading={s.loading}
          empty={filtered ? { title: "No companies match", body: "Remove a filter or try other keywords." } : { title: "No companies published yet", body: "Companies appear here once UAEGTM publishes them." }}
        />
      )}
    </SearchFrame>
  );
}
