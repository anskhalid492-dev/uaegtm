"use client";

// Local business search (W2.7), on the same frame, URL state and search hook as People and Companies.
// Local businesses have no reveal or export on the server, so none is offered: only lists. Contact
// details are never shown here, only whether something is on file.

import Link from "next/link";
import { useMemo, useState } from "react";
import { BulkBar } from "@/components/app/bulk-bar";
import { AddToList, type ListOption } from "@/components/lists/list-controls";
import { DataTable, FilterChip, Notice, type Column } from "@/components/ui";
import { list, toggleFacet } from "@/lib/search/url-state";
import type { LocalHit } from "@/lib/search/types";
import { countLabel, rangeLabel } from "./count-label";
import { FacetFilter, FlagFilter, rankOptions } from "./filters";
import { SearchFrame } from "./search-frame";
import { PAGE_SIZE, useSearch } from "./use-search";
import { useUrlFilters } from "./use-url-filters";

type Option = { id: string; label: string };

// Every "on file" fact the index keeps (local-index.ts FLAG_BITS), in plain words.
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
const MAIN_HAS = ["website", "email", "phone", "whatsapp", "instagram"];

export function LocalSearch({ workspaceId, emirates, categories, lists }: { workspaceId: string; emirates: Option[]; categories: Option[]; lists: ListOption[] }) {
  const { search, current, go, set, q, text, setText, clearFilters } = useUrlFilters();
  const facets = [
    {
      key: "category",
      facet: "category",
      title: "Category",
      fixed: categories,
    },
    { key: "emirate", facet: "emirate", title: "Emirate", fixed: emirates },
  ];
  const has = list(current.get("has")).filter((h) => HAS.some((o) => o.id === h));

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
      flags: has.length ? { all: has } : undefined,
    } as Record<string, unknown>;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fully described by the URL
  }, [search]);
  const s = useSearch<LocalHit>({
    endpoint: "/api/app/search",
    base: { workspaceId },
    query,
    facets: ["emirate", "category"],
  });

  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);
  const [shownPage, setShownPage] = useState(s.page);
  if (s.page !== shownPage) {
    setShownPage(s.page);
    setSelected(new Set());
  }

  const name = (opts: Option[], id: string | null) => (id ? (opts.find((o) => o.id === id)?.label ?? id) : "—");
  const chips: React.ReactNode[] = [];
  for (const f of facets) {
    for (const v of list(current.get(f.key))) chips.push(<FilterChip key={`${f.key}+${v}`} label={f.title} value={name(f.fixed, v)} onRemove={() => go(toggleFacet(search, f.key, v, "off"))} />);
    for (const v of list(current.get(`${f.key}_not`)))
      chips.push(<FilterChip key={`${f.key}-${v}`} label={f.title} value={name(f.fixed, v)} mode="exclude" onRemove={() => go(toggleFacet(search, f.key, v, "off"))} />);
  }
  for (const h of has) chips.push(<FilterChip key={`has-${h}`} label="Has" value={name(HAS, h)} onRemove={() => set("has", has.filter((x) => x !== h).join(","))} />);

  // The main facts first, the rest after "Show all" (FacetFilter-style), so the panel stays short.
  const [allHas, setAllHas] = useState(false);
  const hasOptions = allHas ? HAS : HAS.filter((o) => MAIN_HAS.includes(o.id) || has.includes(o.id));
  const panel = (
    <>
      {facets.map((f) => (
        <FacetFilter
          key={f.key}
          defaultOpen
          title={f.title}
          options={rankOptions(f.fixed, s.counts?.facets[f.facet])}
          include={list(current.get(f.key))}
          exclude={list(current.get(`${f.key}_not`))}
          onChange={(v, mode) => go(toggleFacet(search, f.key, v, mode))}
        />
      ))}
      <FlagFilter defaultOpen title="Has" options={hasOptions} selected={has} onChange={(next) => set("has", next.join(","))} />
      <div className="px-4 py-2">
        <button type="button" onClick={() => setAllHas((a) => !a)} className="text-xs font-medium text-brand-green hover:underline">
          {allHas ? "Show fewer channels" : `Show all ${HAS.length} channels`}
        </button>
      </div>
    </>
  );

  const columns: Column<LocalHit>[] = [
    {
      key: "name",
      header: "Business",
      render: (h) => (
        <Link href={`/app/search/${h.id}`} className="font-medium text-brand-green hover:underline">
          {h.name}
        </Link>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (h) => name(categories, h.primaryNodeId),
    },
    {
      key: "emirate",
      header: "Emirate",
      render: (h) => name(emirates, h.emirateCode),
    },
    {
      key: "has",
      header: "On file",
      render: (h) => <span className="text-muted">{h.flags.map((f) => name(HAS, f)).join(", ") || "—"}</span>,
    },
  ];
  const items = s.page?.items ?? [];
  const start = (s.pageNumber - 1) * PAGE_SIZE + 1;
  const filtered = chips.length > 0 || !!q;
  const one = s.counts?.total.kind === "exact" && s.counts.total.value === 1;

  return (
    <SearchFrame
      title="Find local businesses"
      description="Published UAE businesses by name, category, emirate and what they have on file. Contact details are never shown here."
      label="Search local businesses"
      placeholder="Business name or category"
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
            <strong className="font-semibold text-ink tabular-nums">{countLabel(s.counts.total)}</strong> {one ? "business" : "businesses"}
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
              }}
            />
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
        summary: rangeLabel(start, items.length, s.counts?.total ?? null, !!(s.page?.partial && s.hasNext)),
        previous: { enabled: s.hasPrevious && !s.loading, onClick: s.previous },
        next: { enabled: s.hasNext && !s.loading, onClick: s.next },
      }}
    >
      <DataTable<LocalHit>
        caption="Businesses matching the search"
        columns={columns}
        rows={items}
        rowKey={(h) => h.id}
        selection={{
          selected,
          onChange: setSelected,
          label: (h) => `Select ${h.name}`,
        }}
        state={s.loading ? { kind: "loading" } : { kind: "ready" }}
        empty={
          filtered
            ? {
                title: "No businesses match",
                body: "Remove a filter or try other keywords.",
              }
            : {
                title: "No businesses published yet",
                body: "Local businesses appear here once UAEGTM publishes them.",
              }
        }
      />
    </SearchFrame>
  );
}
