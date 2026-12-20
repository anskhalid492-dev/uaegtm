"use client";

// Local business search (W2.7), on the same frame, URL state and search hook as People and Companies.
// Local businesses have no reveal on the server; exports hold basic details only (C-91 A). Contact
// details are never shown here, only whether something is on file. The same component is the
// Opportunity Finder (`opportunity`): the same search with "doesn't have" filters, plus the reasons a
// business matches and factual counts of what's on file (founder, 2026-12-20).

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BulkBar } from "@/components/app/bulk-bar";
import { ExportButton } from "@/components/b2b/export";
import { AddToList, type ListOption } from "@/components/lists/list-controls";
import { Globe, Lightbulb, Map as MapIcon, MapPin, Phone, Store, Tag } from "lucide-react";
import { FilterChip, Icon, Notice, StatusBadge } from "@/components/ui";
import { Handles, type HandleKey } from "./handles";
import { publishSelection } from "./selection-store";
import { ResultCard, ResultCards } from "./result-cards";
import { Cell, ResultsTable, type ResultColumn } from "./results-table";
import { list, DEFAULT_PAGE_SIZE, perPage, toggleFacet } from "@/lib/search/url-state";
import type { LocalHit } from "@/lib/search/types";
import { countLabel, pageSummary, rangeLabel } from "./count-label";
import { FacetFilter, rankOptions } from "./filters";
import { SearchFrame } from "./search-frame";
import { ColumnsMenu, HabibiResearch, PerPageSelect, SavedSearchesMenu, SaveSearchButton, SortSelect, useColumns, type SearchProduct } from "./toolbar";
import { useRecordStatus } from "./use-record-status";
import { useSearch } from "./use-search";
import { useUrlFilters } from "./use-url-filters";
import { OpportunityPicker, OnFileCount, WhyItMatches } from "./opportunity";
import { completeness, reachability, reasons } from "@/lib/opportunities/model";

type Option = { id: string; label: string };

// Every "on file" fact the index keeps (local-index.ts FLAG_BITS), in plain words.
const SOCIAL: HandleKey[] = ["whatsapp", "instagram", "facebook", "linkedin", "x", "tiktok", "youtube", "telegram", "snapchat", "pinterest"];
const HAS: Option[] = [
  { id: "website", label: "Website" },
  { id: "email", label: "Email" },
  { id: "phone", label: "Phone" },
  { id: "whatsapp", label: "WhatsApp" },
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "x", label: "X" },
  { id: "youtube", label: "YouTube" },
  { id: "tiktok", label: "TikTok" },
  { id: "pinterest", label: "Pinterest" },
  { id: "snapchat", label: "Snapchat" },
  { id: "telegram", label: "Telegram" },
];
// Two filter groups (founder reference, 2026-12-18): ways to reach the business, and where it is online.
const CONTACT_HAS = ["phone", "email", "whatsapp", "telegram"];
const ONLINE_HAS = ["website", "instagram", "facebook", "linkedin", "x", "youtube", "tiktok", "pinterest", "snapchat"];

export function LocalSearch({
  workspaceId,
  emirates,
  categories,
  places = [],
  lists,
  embedded = false,
  headerEnd,
  habibi = false,
  defaultPer,
  canExport = false,
  opportunity,
}: {
  /** Exports switched on and this member may export (checked again on the server). */
  canExport?: boolean;
  /** Personal preference: rows per page when the URL doesn't say (Settings → Preferences). */
  defaultPer?: number | null;
  workspaceId: string;
  emirates: Option[];
  categories: Option[];
  /** Areas inside the emirates (reference data, C-72 data management), for the Area filter and column. */
  places?: Option[];
  /** Habibi is switched on (offers "Research with Habibi"; never on the embedded Home search). */
  habibi?: boolean;
  lists: ListOption[];
  /** Inside Habibi on Home (see SearchFrame). */
  embedded?: boolean;
  headerEnd?: React.ReactNode;
  /** Opportunity Finder: title, reasons and on-file counts; no export (founder boundary, 2026-12-20). */
  opportunity?: boolean;
}) {
  const { search, current, go, set, q, text, setText, clearFilters } = useUrlFilters();
  const facets = [
    {
      icon: Tag,
      key: "category",
      facet: "category",
      title: "Category",
      fixed: categories,
    },
    { icon: MapPin, key: "emirate", facet: "emirate", title: "Emirate", fixed: emirates },
    // Areas only where the page loaded their names (not on Home's embedded search).
    ...(places.length ? [{ icon: MapIcon, key: "area", facet: "place", title: "Area", fixed: places }] : []),
  ];
  const has = list(current.get("has")).filter((h) => HAS.some((o) => o.id === h));
  // "Doesn't have": details the business must NOT have on file. A detail can't be in both.
  const hasNot = list(current.get("has_not")).filter((h) => HAS.some((o) => o.id === h) && !has.includes(h));
  const per = perPage(current, defaultPer ?? DEFAULT_PAGE_SIZE);

  const query = useMemo(() => {
    const io = (k: string) => {
      const inc = list(current.get(k));
      const exc = list(current.get(`${k}_not`));
      return inc.length || exc.length
        ? {
            ...(inc.length ? { in: inc } : {}),
            ...(exc.length ? { out: exc } : {}),
          }
        : undefined;
    };
    return {
      text: q || undefined,
      categories: io("category"),
      emirates: io("emirate"),
      places: io("area"),
      flags: has.length || hasNot.length ? { ...(has.length ? { all: has } : {}), ...(hasNot.length ? { none: hasNot } : {}) } : undefined,
    } as Record<string, unknown>;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fully described by the URL
  }, [search]);
  const s = useSearch<LocalHit>({
    endpoint: "/api/app/search",
    base: { workspaceId },
    query,
    facets: places.length ? ["emirate", "category", "place"] : ["emirate", "category"],
    limit: per,
  });

  const [selected, setSelected] = useState<Set<string>>(new Set());
  useEffect(() => publishSelection([...selected].map((id) => `local:${id}`)), [selected]);
  const [notice, setNotice] = useState<string | null>(null);
  const [shownPage, setShownPage] = useState(s.page);
  if (s.page !== shownPage) {
    setShownPage(s.page);
    setSelected(new Set());
  }

  const name = (opts: Option[], id: string | null) => (id ? (opts.find((o) => o.id === id)?.label ?? id) : "—");
  // Areas are named only from the reference list; an id we can't name shows as unknown, never raw.
  const area = (id: string | null) => (id ? (places.find((o) => o.id === id)?.label ?? "—") : "—");
  const chips: React.ReactNode[] = [];
  for (const f of facets) {
    for (const v of list(current.get(f.key))) chips.push(<FilterChip key={`${f.key}+${v}`} label={f.title} value={name(f.fixed, v)} onRemove={() => go(toggleFacet(search, f.key, v, "off"))} />);
    for (const v of list(current.get(`${f.key}_not`)))
      chips.push(<FilterChip key={`${f.key}-${v}`} label={f.title} value={name(f.fixed, v)} mode="exclude" onRemove={() => go(toggleFacet(search, f.key, v, "off"))} />);
  }
  for (const h of has) chips.push(<FilterChip key={`has-${h}`} label="Has" value={name(HAS, h)} onRemove={() => set("has", has.filter((x) => x !== h).join(","))} />);
  for (const h of hasNot) chips.push(<FilterChip key={`hasnot-${h}`} label="Doesn't have" value={name(HAS, h)} mode="missing" onRemove={() => set("has_not", hasNot.filter((x) => x !== h).join(","))} />);

  // Each detail can be required ("has") or ruled out ("doesn't have"), in one URL change.
  const setFlag = (id: string, mode: "include" | "exclude" | "off") => {
    const p = new URLSearchParams(search);
    const nextHas = has.filter((x) => x !== id);
    const nextNot = hasNot.filter((x) => x !== id);
    if (mode === "include") nextHas.push(id);
    if (mode === "exclude") nextNot.push(id);
    for (const [k, v] of [["has", nextHas], ["has_not", nextNot]] as const) {
      if (v.length) p.set(k, v.join(","));
      else p.delete(k);
    }
    go(p.toString());
  };
  const flagGroup = (title: string, icon: typeof Phone, ids: string[], open = false) => (
    <FacetFilter
      key={title}
      defaultOpen={open}
      title={title}
      icon={icon}
      options={HAS.filter((o) => ids.includes(o.id))}
      include={has.filter((h) => ids.includes(h))}
      exclude={hasNot.filter((h) => ids.includes(h))}
      excludeWords={{ action: "Doesn't have", done: "Doesn't have", summary: "no" }}
      onChange={setFlag}
    />
  );
  const panel = (
    <>
      {facets.map((f, i) => (
        <FacetFilter
          key={f.key}
          icon={f.icon}
          defaultOpen={i < 2}
          title={f.title}
          options={rankOptions(f.fixed, s.counts?.facets[f.facet])}
          include={list(current.get(f.key))}
          exclude={list(current.get(`${f.key}_not`))}
          onChange={(v, mode) => go(toggleFacet(search, f.key, v, mode))}
        />
      ))}
      {flagGroup("Contact availability", Phone, CONTACT_HAS, true)}
      {flagGroup("Online presence", Globe, ONLINE_HAS)}
    </>
  );

  // Business status as the source reported it, in plain words.
  const status = (v: string) => {
    const k = v.toLowerCase();
    if (k === "operational" || k === "open") return { label: "Open", tone: "ok" as const };
    if (k.includes("temporar")) return { label: "Temporarily closed", tone: "warn" as const };
    if (k.includes("perman") || k === "closed") return { label: "Closed", tone: "neutral" as const };
    return { label: "Not reported", tone: "neutral" as const };
  };
  const channels = (h: LocalHit) => {
    const on = HAS.filter((o) => h.flags.includes(o.id as never));
    if (!on.length) return <span className="text-muted">Nothing on file</span>;
    const main = on.slice(0, 4).map((o) => o.label).join(", ");
    return <Cell title={on.map((o) => o.label).join(", ")}>{on.length > 4 ? `${main} +${on.length - 4}` : main}</Cell>;
  };
  const items = s.page?.items ?? [];
  // Which of the member's lists hold the rows on screen (local businesses have no contact unlocks).
  const { status: rowStatus, refresh } = useRecordStatus(workspaceId, items.map((h) => `local:${h.id}`), !embedded);
  const businessLink = (h: LocalHit) => {
    const inLists = rowStatus[`local:${h.id}`]?.lists ?? [];
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <Link href={`/app/search/${h.id}`} className="truncate font-semibold text-ink hover:underline" title={h.name}>
          {h.name}
        </Link>
        {inLists.length > 0 && (
          <span className="shrink-0 rounded-full bg-[#eaf1f8] px-1.5 text-[11px] font-semibold text-[#36506a]" title={`In ${inLists.map((l) => l.name).join(", ")}`}>
            {inLists.length === 1 ? "1 list" : `${inLists.length} lists`}
          </span>
        )}
      </span>
    );
  };
  const [shown, setShown] = useColumns("local", []);
  const has1 = (h: LocalHit, id: string) => h.flags.includes(id as never);
  // Website: whether one is on file (the address itself is a contact detail and is never listed here).
  const website = (h: LocalHit) =>
    has1(h, "website") ? (
      <span className="inline-flex items-center gap-1.5 text-[#0b5d2e]">
        <Icon icon={Globe} className="h-4 w-4" />
        On file
      </span>
    ) : (
      <span className="text-muted">—</span>
    );
  const onFile = (on: boolean) => (on ? <span className="text-[12.5px] text-ink">On file</span> : <span className="text-muted">—</span>);
  const opportunityColumns: ResultColumn<LocalHit>[] = [
    { key: "name", header: "Business", width: "14rem", render: businessLink },
    { key: "category", header: "Category", width: "10rem", render: (h) => <Cell title={name(categories, h.primaryNodeId)}>{name(categories, h.primaryNodeId)}</Cell> },
    { key: "where", header: "Location", render: (h) => <Cell title={[area(h.placeId), name(emirates, h.emirateCode)].filter((x) => x !== "—").join(", ")}>{[area(h.placeId), name(emirates, h.emirateCode)].filter((x) => x !== "—").join(", ") || "—"}</Cell> },
    { key: "why", header: "Why it matches", width: "18rem", render: (h) => <WhyItMatches reasons={reasons(h, has, hasNot)} compact /> },
    { key: "reach", header: "Reachability", render: (h) => <OnFileCount label="Contact channels" count={reachability(h)} /> },
    { key: "complete", header: "Listing completeness", render: (h) => <OnFileCount label="Listing details" count={completeness(h)} /> },
  ];
  const columns: ResultColumn<LocalHit>[] = opportunity ? opportunityColumns : [
    { key: "name", header: "Business", width: "14rem", render: businessLink },
    { key: "category", header: "Category", width: "10rem", render: (h) => <Cell title={name(categories, h.primaryNodeId)}>{name(categories, h.primaryNodeId)}</Cell> },
    { key: "emirate", header: "Emirate", render: (h) => name(emirates, h.emirateCode) },
    ...(places.length ? [{ key: "area", header: "Area", render: (h: LocalHit) => <Cell title={area(h.placeId)}>{area(h.placeId)}</Cell> }] : []),
    { key: "website", header: "Website", render: website },
    // Local businesses have no reveal on the server yet, so these say only whether a detail is on file.
    { key: "email", header: "Email", render: (h) => onFile(has1(h, "email")) },
    { key: "phone", header: "Phone", render: (h) => onFile(has1(h, "phone")) },
    { key: "handles", header: "Handles", render: (h) => { const on = SOCIAL.filter((k) => has1(h, k)); return <Handles items={on.slice(0, 4)} more={on.length > 4 ? on.length - 4 : undefined} />; } },
    ...(shown.has("status") ? [{ key: "status", header: "Status", render: (h: LocalHit) => <StatusBadge tone={status(h.businessStatus).tone}>{status(h.businessStatus).label}</StatusBadge> }] : []),
    ...(shown.has("channels") ? [{ key: "channels", header: "All channels on file", width: "14rem", render: channels }] : []),
  ];
  const card = (h: LocalHit) => (
    <ResultCard
      key={h.id}
      selected={selected.has(h.id)}
      onSelect={(on) => {
        const next = new Set(selected);
        if (on) next.add(h.id);
        else next.delete(h.id);
        setSelected(next);
      }}
      selectLabel={`Select ${h.name}`}
      title={businessLink(h)}
      lines={[[name(categories, h.primaryNodeId), [area(h.placeId), name(emirates, h.emirateCode)].filter((x) => x !== "—").join(", ")].filter((x) => x && x !== "—").join(" · ") || null, `Status: ${status(h.businessStatus).label}`]}
      footer={
        opportunity ? (
          <div className="space-y-2 text-sm">
            <WhyItMatches reasons={reasons(h, has, hasNot)} />
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span>Reachability: <OnFileCount label="Contact channels" count={reachability(h)} /></span>
              <span>Listing completeness: <OnFileCount label="Listing details" count={completeness(h)} /></span>
            </div>
          </div>
        ) : (
          <span className="text-sm">{channels(h)}</span>
        )
      }
    />
  );
  const start = (s.pageNumber - 1) * per + 1;
  const filtered = chips.length > 0 || !!q;
  const one = s.counts?.total.kind === "exact" && s.counts.total.value === 1;
  const total = s.counts?.total ?? null;
  const pages = total && total.kind === "exact" ? Math.max(1, Math.ceil(total.value / per)) : null;
  const range = rangeLabel(start, items.length, total, !!(s.page?.partial && s.hasNext));
  const router = useRouter();
  const PATH: Record<SearchProduct, string> = { people: "/app/people", companies: "/app/companies", local: "/app/search" };
  const filterParams = (() => {
    const p = new URLSearchParams(search);
    p.delete("sort");
    p.delete("per");
    return p.toString();
  })();
  const applyHabibi = (to: SearchProduct, params: string) => {
    const p = new URLSearchParams(params);
    if (to === "local") {
      const v = current.get("per");
      if (v) p.set("per", v);
      go(p.toString());
    } else router.push(`${PATH[to]}${p.toString() ? `?${p}` : ""}`);
  };

  return (
    <SearchFrame
      cards={
        <ResultCards label="Businesses matching the search" loading={s.loading} count={items.length} empty={filtered ? { title: "No businesses match", body: "Remove a filter or try other keywords." } : { title: "No businesses published yet", body: "Local businesses appear here once UAEGTM publishes them." }}>
          {items.map(card)}
        </ResultCards>
      }
      embedded={embedded}
      headerEnd={headerEnd}
      title={opportunity ? "Opportunity Finder" : "Find local businesses"}
      icon={opportunity ? Lightbulb : Store}
      banner={opportunity ? <OpportunityPicker search={search} has={has} hasNot={hasNot} onPick={(next) => go(next)} /> : undefined}
      savedMenu={!embedded && <SavedSearchesMenu workspaceId={workspaceId} product="local" onApply={(params) => go(params)} />}
      tools={
        !embedded && (
          <>
            {habibi && <HabibiResearch workspaceId={workspaceId} product="local" params={filterParams} onApply={applyHabibi} />}
            <SaveSearchButton workspaceId={workspaceId} product="local" params={filterParams} sort={undefined} />
            {canExport && !opportunity && <ExportButton workspaceId={workspaceId} kind="businesses" search={query} total={s.counts ? { value: s.counts.total.value, approximate: s.counts.total.kind !== "exact" } : null} label="Export" />}
            <SortSelect product="local" value={undefined} onChange={() => undefined} />
          </>
        )
      }
      resultsEnd={!embedded && !opportunity && <ColumnsMenu options={[
              { key: "status", label: "Status" },
              { key: "channels", label: "All channels on file" },
            ]} shown={shown} onChange={setShown} />}
      perPage={!embedded && <PerPageSelect value={per} onChange={(n) => set("per", n === (defaultPer ?? DEFAULT_PAGE_SIZE) ? "" : String(n))} />}
      label="Search local businesses"
      placeholder="Search businesses by name or category"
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
            <strong className="text-[15px] font-semibold text-ink tabular-nums">{countLabel(s.counts.total)}</strong> {one ? "business" : "businesses"}
            {" "}
            <span className="ms-1 text-xs">{s.counts.total.kind === "exact" ? "exact count" : "approximate count"}</span>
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
              kind="businesses"
              refs={[...selected].map((id) => `local:${id}`)}
              lists={lists}
              onDone={(m) => {
                setSelected(new Set());
                setNotice(m);
                refresh();
              }}
            />
            {canExport && !opportunity && <ExportButton workspaceId={workspaceId} kind="businesses" refs={[...selected].map((id) => `local:${id}`)} search={query} total={s.counts ? { value: s.counts.total.value, approximate: s.counts.total.kind !== "exact" } : null} label={`Export ${selected.size}`} />}
          </BulkBar>
        ) : undefined
      }
      problem={s.problem}
      countdown={s.countdown}
      onRetry={s.retry}
      notes={
        s.page && (
          <>
            {!s.page.exhaustive && <Notice tone="info">Many businesses match these keywords. These results are sorted by name from a large sample: add a word or a filter to narrow them.</Notice>}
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
      <ResultsTable<LocalHit>
        caption="Businesses matching the search"
        columns={columns}
        rows={items}
        rowKey={(h) => h.id}
        selection={{ selected, onChange: setSelected, label: (h) => `Select ${h.name}` }}
        loading={s.loading}
        empty={filtered ? { title: "No businesses match", body: "Remove a filter or try other keywords." } : { title: "No businesses published yet", body: "Local businesses appear here once UAEGTM publishes them." }}
      />
    </SearchFrame>
  );
}
