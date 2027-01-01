"use client";

// People and Companies search (W2.2). Filters live in the URL (src/lib/search/url-state.ts), the
// shared hook runs the search (results, then counts), and the shared frame lays it out. Selection is
// per page (C-66). Bulk actions reuse the existing list, reveal and export flows, which quote first
// and are checked again on the server.

import { AtSign, Briefcase, Building2, CalendarDays, CircleCheck, Cpu, Gauge, Globe, Landmark, Mail, MapPin, Network, Phone, Tag, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BulkBar } from "@/components/app/bulk-bar";
import { ExportButton } from "@/components/b2b/export";
import { AddToList, type ListOption } from "@/components/lists/list-controls";
import { cx, FilterChip, Icon, Notice } from "@/components/ui";
import { BulkReveal, FieldReveal, RowReveal, useContactValues } from "@/components/b2b/reveal";
import { Handles, type HandleKey } from "./handles";
import { IndustryPill, Monogram, Place } from "./cells";
import { publishSelection } from "./selection-store";
import { AvailabilityIcons, COMPANY_AVAILABILITY } from "./availability";
import { ResultCard, ResultCards } from "./result-cards";
import { Cell, ResultsTable, type ResultColumn } from "./results-table";
import { FUNCTIONS, SENIORITY, SIZE_BANDS } from "@/lib/b2b/labels";
import type { CompanyHit, PersonHit } from "@/lib/search/b2b-types";
import { companyQueryFromParams, formatRange, keywordsOf, list, MAX_TITLES, normalizeDomain, DEFAULT_PAGE_SIZE, parseRange, peopleQueryFromParams, perPage, sortOf, titlesOf, toggleFacet } from "@/lib/search/url-state";
import { countLabel, pageSummary, rangeLabel } from "./count-label";
import { FacetFilter, FlagFilter, RangeFilter, rankOptions, TextFilter, TitlesFilter, type FacetOption } from "./filters";
import { SearchFrame } from "./search-frame";
import { ColumnsMenu, HabibiResearch, PerPageSelect, SavedSearchesMenu, SaveSearchButton, SortSelect, useColumns, type SearchProduct } from "./toolbar";
import { useRecordStatus } from "./use-record-status";
import { useSearch } from "./use-search";
import { useUrlFilters } from "./use-url-filters";

type Option = { id: string; label: string };
type Facet = {
  icon?: LucideIcon;
  key: string;
  facet: string;
  title: string;
  fixed: Option[] | null;
  label?: (v: string) => string;
};
type Range = {
  icon?: LucideIcon;
  key: string;
  title: string;
  limits: [number, number];
  placeholder: [string, string];
  unit?: string;
};

// People "has" flags, in two groups. work_email: a business email by the C-54 domain rule (unknown
// types are never counted as business); email_reported_verified: the source's own claim, never ours.
const PEOPLE_EMAIL: Option[] = [
  { id: "work_email", label: "Business email" },
  { id: "email", label: "Any email on file" },
  { id: "email_reported_verified", label: "Source reports email verified" },
];
const PEOPLE_CONTACT: Option[] = [
  { id: "direct_phone", label: "Direct phone on file" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "company_phone", label: "Office phone" },
];
const PEOPLE_HAS = [...PEOPLE_EMAIL, ...PEOPLE_CONTACT];
const COMPANY_EMAIL: Option[] = [{ id: "generic_email", label: "General email on file" }];
const COMPANY_CONTACT: Option[] = [{ id: "phone", label: "Main phone on file" }];
const COMPANY_HANDLES: Option[] = [
  { id: "website", label: "Website" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "facebook", label: "Facebook" },
  { id: "x", label: "X" },
];
const COMPANY_HAS = [...COMPANY_EMAIL, ...COMPANY_CONTACT, ...COMPANY_HANDLES];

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
  habibi = false,
  defaultPer,
}: {
  /** Personal preference: rows per page when the URL doesn't say (Settings → Preferences). */
  defaultPer?: number | null;
  /** Habibi is switched on (offers "Research with Habibi"; never on the embedded Home search). */
  habibi?: boolean;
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
          icon: Gauge,
          key: "seniority",
          facet: "seniority",
          title: "Seniority",
          fixed: SENIORITY,
        },
        {
          icon: Network,
          key: "function",
          facet: "function",
          title: "Job function",
          fixed: FUNCTIONS,
        },
        {
          icon: Users,
          key: "size",
          facet: "size_band",
          title: "Employer size",
          fixed: SIZE_BANDS,
        },
      ]
    : [
        {
          icon: Tag,
          key: "industry",
          facet: "industry",
          title: "Industry",
          fixed: null,
          label: capital,
        },
        {
          icon: Users,
          key: "size",
          facet: "size_band",
          title: "Company size",
          fixed: SIZE_BANDS,
        },
        {
          icon: MapPin,
          key: "emirate",
          facet: "emirate",
          title: "HQ emirate",
          fixed: emirates,
        },
        {
          icon: Globe,
          key: "country",
          facet: "country",
          title: "HQ country",
          fixed: null,
          label: country,
        },
      ];
  const ranges: Range[] = people
    ? [
        {
          icon: Building2,
          key: "employees",
          title: "Headcount",
          limits: [0, 10_000_000],
          placeholder: ["e.g. 50", "e.g. 1000"],
        },
      ]
    : [
        {
          icon: Building2,
          key: "employees",
          title: "Employees",
          limits: [0, 10_000_000],
          placeholder: ["e.g. 10", "e.g. 500"],
        },
        {
          icon: Landmark,
          key: "revenue",
          title: "Annual revenue",
          limits: [0, 1e15],
          placeholder: ["Min", "Max"],
        },
        {
          icon: CalendarDays,
          key: "founded",
          title: "Founded",
          limits: [1800, year],
          placeholder: ["e.g. 1990", `e.g. ${year}`],
        },
      ];
  const hasOptions: readonly Option[] = people ? PEOPLE_HAS : COMPANY_HAS;
  const flagIds = hasOptions.map((o) => o.id);

  const sort = sortOf(current);
  const per = perPage(current, defaultPer ?? DEFAULT_PAGE_SIZE);
  const query = useMemo(
    () => ({ ...(people ? peopleQueryFromParams(current, flagIds) : companyQueryFromParams(current, flagIds)), ...(sort ? { sort } : {}) }) as Record<string, unknown>,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the query is fully described by the URL
    [search, people],
  );
  const s = useSearch<PersonHit | CompanyHit>({
    endpoint: "/api/app/b2b-search",
    base: { workspaceId, product },
    query,
    facets: facets.map((f) => f.facet),
    limit: per,
  });

  // Selection belongs to the page on screen: a new page or a new search clears it.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  useEffect(() => publishSelection([...selected].map((id) => `b2b:${id}`)), [selected]);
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
  const titles = people ? (titlesOf(current) ?? []) : [];
  for (const t of titles) chips.push(<FilterChip key={`title-${t}`} label="Job title" value={t} onRemove={() => set("title", titles.filter((x) => x !== t).join(","))} />);
  // Typed keywords (People): industry, location, technologies. Exact matches, any of up to 5 each.
  const typedKeys = people ? ([["industry", "Industry"], ["location", "Location"], ["tech", "Technology"]] as const) : [];
  const typedValues = (key: string) => keywordsOf(current, key) ?? [];
  // Emirate codes still arrive from Habibi and links (?emirate=AE-DU): shown and removable here too.
  const emirateCodes = people ? list(current.get("emirate")) : [];
  for (const code of emirateCodes) chips.push(<FilterChip key={`emirate-${code}`} label="Location" value={emirates.find((e) => e.id === code)?.label ?? code} onRemove={() => set("emirate", emirateCodes.filter((x) => x !== code).join(","))} />);
  // Exclusions arrive from Habibi ("not in Sharjah") and saved searches; the server applies them, so show them.
  for (const [key, label] of people ? ([["emirate_not", "Location"], ["industry_not", "Industry"]] as const) : []) {
    const out = list(current.get(key));
    for (const v of out) chips.push(<FilterChip key={`${key}-${v}`} label={label} mode="exclude" value={key === "emirate_not" ? emirates.find((e) => e.id === v)?.label ?? v : capital(v)} onRemove={() => set(key, out.filter((x) => x !== v).join(","))} />);
  }
  for (const [key, label] of typedKeys) {
    const vs = typedValues(key);
    for (const v of vs) chips.push(<FilterChip key={`${key}-${v}`} label={label} value={key === "industry" ? capital(v) : v} onRemove={() => set(key, vs.filter((x) => x !== v).join(","))} />);
  }
  const has = list(current.get("has")).filter((h) => flagIds.includes(h));
  for (const h of has) chips.push(<FilterChip key={`has-${h}`} label="Has" value={hasOptions.find((o) => o.id === h)!.label} onRemove={() => set("has", has.filter((x) => x !== h).join(","))} />);
  const companyFilter = people ? current.get("company") : null;
  if (companyFilter) chips.push(<FilterChip key="company" label="Company" value={companyName ?? "selected company"} onRemove={() => set("company", "")} />);

  const facetFilter = (f: Facet, open = false) => (
    <FacetFilter
      key={f.key}
      icon={f.icon}
      defaultOpen={open}
      title={f.title}
      options={optionsFor(f)}
      include={list(current.get(f.key))}
      exclude={list(current.get(`${f.key}_not`))}
      onChange={(v, mode) => go(toggleFacet(search, f.key, v, mode))}
      emptyText={s.counts ? "No values for this search." : "Loading values…"}
    />
  );
  const rangeFilter = (r: Range) => {
    const v = parseRange(current.get(r.key));
    return <RangeFilter key={r.key} icon={r.icon} title={r.title} min={v?.min} max={v?.max} limits={r.limits} placeholder={r.placeholder} onApply={(lo, hi) => set(r.key, formatRange(lo, hi))} />;
  };
  const flagGroup = (title: string, icon: LucideIcon, options: Option[]) => (
    <FlagFilter
      key={title}
      title={title}
      icon={icon}
      options={options}
      selected={has.filter((h) => options.some((o) => o.id === h))}
      onChange={(next) => set("has", [...has.filter((h) => !options.some((o) => o.id === h)), ...next].join(","))}
    />
  );
  const panel = people ? (
    <>
      <TitlesFilter title="Job titles" icon={Briefcase} values={titles} max={MAX_TITLES} defaultOpen onChange={(next) => set("title", next.join(","))} />
      {facets.slice(0, 2).map((f, i) => facetFilter(f, i === 0))}
      <TitlesFilter title="Location" icon={MapPin} noun="location" example="e.g. Dubai or Business Bay" values={typedValues("location")} max={MAX_TITLES} onChange={(next) => set("location", next.join(","))} />
      {facets.slice(2).map((f) => facetFilter(f))}
      {ranges.map(rangeFilter)}
      <TitlesFilter title="Industry" icon={Tag} noun="industry" example="e.g. Real estate" values={typedValues("industry")} max={MAX_TITLES} onChange={(next) => set("industry", next.join(","))} />
      <TitlesFilter title="Technologies" icon={Cpu} noun="technology" example="e.g. Salesforce" values={typedValues("tech")} max={MAX_TITLES} onChange={(next) => set("tech", next.join(","))} />
      {flagGroup("Email", Mail, PEOPLE_EMAIL)}
      {flagGroup("Contact details", Phone, PEOPLE_CONTACT)}
    </>
  ) : (
    <>
      {facets.map((f, i) => facetFilter(f, i < 2))}
      {ranges.map(rangeFilter)}
      <TextFilter title="Domain" icon={Globe} value={domain} placeholder="example.com" normalize={normalizeDomain} invalid="Enter a domain like example.com." onApply={(v) => set("domain", v)} />
      {flagGroup("Email", Mail, COMPANY_EMAIL)}
      {flagGroup("Contact details", Phone, COMPANY_CONTACT)}
      {flagGroup("Handles", AtSign, COMPANY_HANDLES)}
    </>
  );

  const emirateName = (code: string | null) => (code ? (emirates.find((e) => e.id === code)?.label ?? code) : null);
  const seniority = (v: string | null) => (v ? (SENIORITY.find((o) => o.id === v)?.label ?? v) : "—");
  const fn = (v: string | null) => (v ? (FUNCTIONS.find((o) => o.id === v)?.label ?? v) : "—");
  const location = (emirate: string | null, c: string | null) => emirateName(emirate) ?? (c ? country(c) : "—");
  const place = (emirate: string | null, c: string | null, city?: string | null) => <Place emirate={emirateName(emirate)} countryCode={c} countryName={c ? country(c) : null} city={city} />;
  const techCell = (t: string[] | undefined) => (t?.length ? <Cell title={t.join(", ")}>{t.slice(0, 3).join(", ")}{t.length > 3 ? ` +${t.length - 3}` : ""}</Cell> : <span className="text-muted">—</span>);
  const money = (v: number | null | undefined) => (v !== null && v !== undefined ? v.toLocaleString("en-US") : "—");
  const canReveal = access.reveals && can.reveal;

  const items = s.page?.items ?? [];
  const kind = people ? "people" : "companies";
  // Workspace status of the rows on screen: lists that hold them, fields already unlocked here.
  const { status, refresh } = useRecordStatus(workspaceId, items.map((h) => `b2b:${h.id}`), !embedded);

  const nameLink = (href: string, label: string, id: string) => {
    const inLists = status[`b2b:${id}`]?.lists ?? [];
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <Link href={href} className="truncate font-semibold text-ink hover:underline" title={label}>
          {label}
        </Link>
        {inLists.length > 0 && (
          <span className="shrink-0 rounded-full bg-[#eaf1f8] px-1.5 text-[11px] font-semibold text-[#36506a]" title={`In ${inLists.map((l) => l.name).join(", ")}`}>
            {inLists.length === 1 ? "1 list" : `${inLists.length} lists`}
          </span>
        )}
      </span>
    );
  };
  const companyLink = (id: string | null, label: string | null) =>
    id ? (
      <Link href={`/app/companies/${id}`} className="hover:underline" title={label ?? undefined}>
        {label ?? "—"}
      </Link>
    ) : (
      <Cell title={label}>{label ?? "—"}</Cell>
    );
  /** Email or phone: on file or not, and "revealed" once this workspace has unlocked it. */
  const mark = (on: boolean, what: string, icon: LucideIcon, unlocked: boolean) => (
    <span role="img" aria-label={on ? `${what[0].toUpperCase()}${what.slice(1)} on file${unlocked ? ", revealed" : ""}` : `No ${what} on file`} title={on ? `${what[0].toUpperCase()}${what.slice(1)} on file${unlocked ? " (revealed)" : ""}` : `No ${what} on file`} className={on ? "text-brand-green" : "text-[#c5cbc8]"}>
      <Icon icon={icon} className="h-4 w-4" />
    </span>
  );
  // Values of the fields this workspace already unlocked, for the rows on screen (server-checked).
  const unlockedRefs = items.map((h) => `b2b:${h.id}`).filter((r) => status[r]?.contact?.email === "unlocked" || status[r]?.contact?.phone === "unlocked");
  const values = useContactValues(workspaceId, unlockedRefs, !embedded);
  /** One field of one row: the value once unlocked, a "Reveal" button while locked, "—" if not on file. */
  const fieldCell = (id: string, field: "email" | "phone", what: string, onFile: boolean) => (
    <FieldReveal
      workspaceId={workspaceId}
      refId={`b2b:${id}`}
      field={field}
      what={what}
      onFile={onFile}
      unlocked={status[`b2b:${id}`]?.contact?.[field] === "unlocked"}
      value={values[`b2b:${id}`]?.[field]}
      status={field === "email" && values[`b2b:${id}`]?.email ? values[`b2b:${id}`]?.emailStatus : undefined}
      canReveal={canReveal}
      onDone={refresh}
    />
  );
  const contactAction = (id: string, name: string, email: boolean, phone: boolean, href: string) => {
    const c = status[`b2b:${id}`]?.contact ?? null;
    const lockedEmail = email && c?.email !== "unlocked";
    const lockedPhone = phone && c?.phone !== "unlocked";
    if ((email || phone) && c && !lockedEmail && !lockedPhone)
      return (
        <Link href={href} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand-green-hover hover:underline">
          <Icon icon={CircleCheck} className="h-3.5 w-3.5" />
          Revealed
        </Link>
      );
    return <RowReveal workspaceId={workspaceId} kind={kind} refId={`b2b:${id}`} name={name} email={lockedEmail} phone={lockedPhone} onDone={refresh} />;
  };

  const peopleOptional = [
    { key: "seniority", label: "Seniority" },
    { key: "function", label: "Job function" },
    { key: "department", label: "Department" },
    { key: "revenue", label: "Company revenue" },
    { key: "tech", label: "Technologies" },
  ];
  const companyOptional = [
    { key: "size", label: "Size" },
    { key: "founded", label: "Founded" },
    { key: "revenue", label: "Annual revenue" },
    { key: "type", label: "Company type" },
    { key: "tech", label: "Technologies" },
  ];
  // Shown unless the customer hides them (founder, 2027-01-01): department, revenue and technologies.
  const [shown, setShown] = useColumns(kind as SearchProduct, people ? ["department", "revenue", "tech"] : ["revenue", "tech"]);
  const peopleColumns: ResultColumn<PersonHit>[] = [
    { key: "name", header: "Name", width: "11rem", render: (h) => nameLink(`/app/people/${h.id}`, h.name, h.id) },
    { key: "title", header: "Job title", width: "12rem", render: (h) => <Cell title={h.title}>{h.title ?? "—"}</Cell> },
    { key: "company", header: "Company", width: "11rem", render: (h) => companyLink(h.companyId, h.companyName) },
    { key: "headcount", header: "Headcount", align: "right", render: (h) => (h.companyEmployees !== null ? h.companyEmployees.toLocaleString("en-US") : "—") },
    { key: "location", header: "Location", width: "10rem", render: (h) => place(h.emirate, h.country, h.city) },
    ...(shown.has("seniority") ? [{ key: "seniority", header: "Seniority", render: (h: PersonHit) => seniority(h.seniority) }] : []),
    ...(shown.has("function") ? [{ key: "function", header: "Job function", render: (h: PersonHit) => fn(h.function) }] : []),
    ...(shown.has("department") ? [{ key: "department", header: "Department", render: (h: PersonHit) => <Cell title={h.department}>{h.department ?? "—"}</Cell> }] : []),
    ...(shown.has("revenue") ? [{ key: "revenue", header: "Company revenue", align: "right" as const, render: (h: PersonHit) => money(h.companyRevenue) }] : []),
    ...(shown.has("tech") ? [{ key: "tech", header: "Technologies", width: "11rem", render: (h: PersonHit) => techCell(h.technologies) }] : []),
    { key: "email", header: "Email", render: (h) => fieldCell(h.id, "email", `email of ${h.name}`, h.flags.includes("email")) },
    { key: "phone", header: "Phone", render: (h) => fieldCell(h.id, "phone", `direct phone of ${h.name}`, h.flags.includes("direct_phone")) },
    { key: "handles", header: "Handles", render: (h) => <Handles items={h.flags.includes("linkedin") ? ["linkedin"] : []} /> },
  ];
  const personCard = (h: PersonHit) => (
    <ResultCard
      key={h.id}
      selected={selected.has(h.id)}
      onSelect={(on) => toggleOne(h.id, on)}
      selectLabel={`Select ${h.name}`}
      title={nameLink(`/app/people/${h.id}`, h.name, h.id)}
      lines={[
        [h.title, h.companyName].filter(Boolean).join(" · ") || null,
        [h.companyEmployees !== null ? `${h.companyEmployees.toLocaleString("en-US")} employees` : null, location(h.emirate, h.country)].filter((x) => x && x !== "—").join(" · ") || null,
      ]}
      footer={
        <>
          <span className="flex items-center gap-3">
            {mark(h.flags.includes("email"), "email", Mail, status[`b2b:${h.id}`]?.contact?.email === "unlocked")}
            {mark(h.flags.includes("direct_phone"), "direct phone", Phone, status[`b2b:${h.id}`]?.contact?.phone === "unlocked")}
          </span>
          {canReveal && contactAction(h.id, h.name, h.flags.includes("email"), h.flags.includes("direct_phone"), `/app/people/${h.id}`)}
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
  const companyNameCell = (h: CompanyHit) => (
    <span className="flex min-w-0 items-center gap-2.5">
      <Monogram name={h.name} />
      <span className="block min-w-0">
        {nameLink(`/app/companies/${h.id}`, h.name, h.id)}
        {h.domain && <span className="block truncate text-[12px] text-muted">{h.domain}</span>}
      </span>
    </span>
  );
  const companyColumns: ResultColumn<CompanyHit>[] = [
    { key: "name", header: "Company", width: "14rem", render: companyNameCell },
    { key: "industry", header: "Industry", width: "9rem", render: (h) => (h.industry ? <IndustryPill label={capital(h.industry)} /> : <span className="text-muted">—</span>) },
    { key: "employees", header: "Employees", align: "right", render: (h) => (h.employees !== null ? h.employees.toLocaleString("en-US") : "—") },
    ...(shown.has("size") ? [{ key: "size", header: "Size", render: (h: CompanyHit) => size(h.sizeBand) }] : []),
    ...(shown.has("founded") ? [{ key: "founded", header: "Founded", align: "right" as const, render: (h: CompanyHit) => (h.foundedYear !== null ? String(h.foundedYear) : "—") }] : []),
    ...(shown.has("revenue") ? [{ key: "revenue", header: "Annual revenue", align: "right" as const, render: (h: CompanyHit) => (h.annualRevenue !== null ? h.annualRevenue.toLocaleString("en-US") : "—") }] : []),
    ...(shown.has("type") ? [{ key: "type", header: "Company type", render: (h: CompanyHit) => <Cell title={h.companyType}>{h.companyType ? capital(h.companyType) : "—"}</Cell> }] : []),
    ...(shown.has("tech") ? [{ key: "tech", header: "Technologies", width: "11rem", render: (h: CompanyHit) => techCell(h.technologies) }] : []),
    { key: "hq", header: "Headquarters", width: "10rem", render: (h) => place(h.hqEmirate, h.hqCountry, h.hqCity) },
    { key: "people", header: "People", align: "right", render: peopleAt },
    {
      key: "email",
      header: "Email",
      // A general (info@) email when the company has one; otherwise its people's work emails (C-164).
      render: (h) =>
        h.flags.includes("generic_email") || !h.peopleWithEmail ? (
          fieldCell(h.id, "email", `general email of ${h.name}`, h.flags.includes("generic_email"))
        ) : (
          <Link href={`/app/people?company=${h.id}&has=email`} className="text-[12.5px] font-semibold text-brand-green-hover hover:underline" aria-label={`${h.peopleWithEmail.toLocaleString("en-US")} people with email at ${h.name}`}>
            {h.peopleWithEmail.toLocaleString("en-US")} {h.peopleWithEmail === 1 ? "person" : "people"} with email
          </Link>
        ),
    },
    { key: "phone", header: "Phone", render: (h) => fieldCell(h.id, "phone", `main phone of ${h.name}`, h.flags.includes("phone")) },
    { key: "handles", header: "Handles", render: (h) => <Handles items={(["website", "linkedin", "facebook", "x"] as const).filter((k) => h.flags.includes(k)) as HandleKey[]} /> },
  ];
  const companyCard = (h: CompanyHit) => (
    <ResultCard
      key={h.id}
      selected={selected.has(h.id)}
      onSelect={(on) => toggleOne(h.id, on)}
      selectLabel={`Select ${h.name}`}
      title={nameLink(`/app/companies/${h.id}`, h.name, h.id)}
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
            {canReveal && contactAction(h.id, h.name, h.flags.includes("generic_email"), h.flags.includes("phone"), `/app/companies/${h.id}`)}
          </span>
        </>
      }
    />
  );

  const start = (s.pageNumber - 1) * per + 1;
  const filtered = chips.length > 0 || !!q;
  const refs = [...selected].map((id) => `b2b:${id}`);
  const total = s.counts?.total ?? null;
  const pages = total && total.kind === "exact" ? Math.max(1, Math.ceil(total.value / per)) : null;
  const range = rangeLabel(start, items.length, total, !!(s.page?.partial && s.hasNext));
  const router = useRouter();
  const searchProduct: SearchProduct = people ? "people" : "companies";
  const PATH: Record<SearchProduct, string> = { people: "/app/people", companies: "/app/companies", local: "/app/search" };
  const applySaved = (params: string, savedSort: string | null) => {
    const p = new URLSearchParams(params);
    if (savedSort) p.set("sort", savedSort);
    go(p.toString());
  };
  const applyHabibi = (to: SearchProduct, params: string) => {
    const p = new URLSearchParams(params);
    if (to === searchProduct) {
      // Keep this page's sort and page size; Habibi only sets filters.
      for (const k of ["sort", "per"]) {
        const v = current.get(k);
        if (v) p.set(k, v);
      }
      go(p.toString());
    } else router.push(`${PATH[to]}${p.toString() ? `?${p}` : ""}`);
  };
  const filterParams = (() => {
    const p = new URLSearchParams(search);
    p.delete("sort");
    p.delete("per");
    return p.toString();
  })();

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
      icon={people ? Users : Building2}
      banner={banner}
      embedded={embedded}
      headerEnd={headerEnd}
      label={`Search ${noun}`}
      placeholder={people ? "Search people by name or job title" : "Search companies by name or domain"}
      text={text}
      onText={setText}
      pending={s.loading}
      panel={panel}
      chips={chips}
      activeFilters={chips.length}
      onClearAll={clearFilters}
      savedMenu={!embedded && <SavedSearchesMenu workspaceId={workspaceId} product={searchProduct} onApply={applySaved} />}
      tools={
        !embedded && (
          <>
            {habibi && <HabibiResearch workspaceId={workspaceId} product={searchProduct} params={filterParams} onApply={applyHabibi} />}
            <SaveSearchButton workspaceId={workspaceId} product={searchProduct} params={filterParams} sort={sort} />
            <SortSelect product={searchProduct} value={sort} onChange={(v) => set("sort", v === "name_asc" ? "" : v)} />
          </>
        )
      }
      resultsEnd={!embedded && <ColumnsMenu options={people ? peopleOptional : companyOptional} shown={shown} onChange={setShown} />}
      perPage={!embedded && <PerPageSelect value={per} onChange={(n) => set("per", n === (defaultPer ?? DEFAULT_PAGE_SIZE) ? "" : String(n))} />}
      onResetSort={() => set("sort", "")}
      summary={
        s.loading && !s.page ? (
          "Searching…"
        ) : s.counts ? (
          <>
            <strong className="text-[18px] font-bold tracking-[-0.01em] text-ink tabular-nums">{countLabel(s.counts.total)}</strong>{" "}
            <span className="text-[15px] font-semibold text-ink">{s.counts.total.kind === "exact" && s.counts.total.value === 1 ? (people ? "person" : "company") : noun}</span>{" "}
            <span className={cx("ms-1.5 inline-block rounded-full px-2 py-0.5 align-[2px] text-[11.5px] font-semibold", s.counts.total.kind === "exact" ? "bg-[#e3f1e8] text-[#0b5d2e]" : "bg-warn-tint text-warn")}>{s.counts.total.kind === "exact" ? "exact count" : "approximate count"}</span>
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
                refresh();
              }}
            />
            {access.exports && can.export && <ExportButton workspaceId={workspaceId} kind={kind} refs={refs} search={query} total={s.counts ? { value: s.counts.total.value, approximate: s.counts.total.kind !== "exact" } : null} label={`Export ${selected.size}`} />}
            {access.reveals && can.reveal && (
              <BulkReveal
                workspaceId={workspaceId}
                kind={kind}
                refs={refs}
                onDone={() => {
                  setSelected(new Set());
                  refresh();
                }}
              />
            )}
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
        summary: pageSummary(range, s.pageNumber, pages),
        current: s.page ? s.pageNumber : undefined,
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
