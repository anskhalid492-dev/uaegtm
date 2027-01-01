"use client";

// Local business search (W2.7), on the same frame, URL state and search hook as People and Companies.
// Contact values are revealed through the shared reveal service; exports hold every field, with email
// and phone charged like reveals (C-163). Results show only whether something is on file. The same component is the
// Opportunity Finder (`opportunity`): the same search with "has" / "doesn't have" filters, on a page
// that scrolls as a whole, with contact-channel indicators and row actions (founder layout, 2026-12-20).
// No ratings or reviews: that content is Google-sourced and not cleared for display (C-09).

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BulkBar } from "@/components/app/bulk-bar";
import { ExportButton } from "@/components/b2b/export";
import { AddToList, type ListOption } from "@/components/lists/list-controls";
import {
  Globe,
  KeyRound,
  Mail,
  Lightbulb,
  Map as MapIcon,
  MapPin,
  MoreHorizontal,
  Phone,
  Star,
  Store,
  Tag,
  Zap,
} from "lucide-react";
import { FieldReveal, useContactValues } from "@/components/b2b/reveal";
import { cx, FilterChip, Icon, Notice, StatusBadge } from "@/components/ui";
import { Handles, type HandleKey } from "./handles";
import { publishSelection } from "./selection-store";
import { ResultCard, ResultCards } from "./result-cards";
import { Cell, ResultsTable, type ResultColumn } from "./results-table";
import {
  list,
  DEFAULT_PAGE_SIZE,
  perPage,
  sortOf,
  toggleFacet,
} from "@/lib/search/url-state";
import type { LocalHit } from "@/lib/search/types";
import { countLabel, pageSummary, rangeLabel } from "./count-label";
import { FacetFilter, FilterGroup, TitlesFilter, rankOptions } from "./filters";

/** Keywords the sidebar takes (the search service allows eight words in all) and custom categories (C-163). */
const MAX_KEYWORDS = 3;
const MAX_CUSTOM_CATEGORIES = 5;
import { SearchFrame } from "./search-frame";
import {
  ColumnsMenu,
  HabibiResearch,
  PerPageSelect,
  SavedSearchesMenu,
  SaveSearchButton,
  SortSelect,
  useColumns,
  type SearchProduct,
} from "./toolbar";
import { useRecordStatus } from "./use-record-status";
import { useSearch } from "./use-search";
import { useUrlFilters } from "./use-url-filters";
import { Menu } from "@/components/ui";

type Option = { id: string; label: string };

// Every "on file" fact the index keeps (local-index.ts FLAG_BITS), in plain words.
const SOCIAL: HandleKey[] = [
  "whatsapp",
  "instagram",
  "facebook",
  "linkedin",
  "x",
  "tiktok",
  "youtube",
  "telegram",
  "snapchat",
  "pinterest",
];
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
const RATING_STEPS = [3, 3.5, 4, 4.5] as const;
const REVIEW_STEPS = [10, 50, 100, 500, 1000] as const;
// Two filter groups (founder reference, 2026-12-18): ways to reach the business, and where it is online.
const CONTACT_HAS = ["phone", "email", "whatsapp", "telegram"];
/** Type of the main email (C-164): any of the ticked ones matches; excluded ones never. */
const EMAIL_TYPES: Option[] = [
  { id: "email_company", label: "Company domain" },
  { id: "email_gmail", label: "Gmail" },
  { id: "email_yahoo", label: "Yahoo" },
  { id: "email_outlook", label: "Outlook / Hotmail" },
  { id: "email_icloud", label: "iCloud" },
  { id: "email_free", label: "Other free providers" },
];
const ONLINE_HAS = [
  "website",
  "instagram",
  "facebook",
  "linkedin",
  "x",
  "youtube",
  "tiktok",
  "pinterest",
  "snapchat",
];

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
  canReveal = false,
  opportunity,
}: {
  /** Reveals switched on and this member may spend credits (checked again on the server). */
  canReveal?: boolean;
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
  /** Opportunity Finder page (C-92, redesigned 2026-12-20). */
  opportunity?: boolean;
}) {
  const { search, current, go, set, q, text, setText, clearFilters } =
    useUrlFilters();
  const facets = [
    {
      icon: Tag,
      key: "category",
      facet: "category",
      title: opportunity ? "Business category" : "Category",
      fixed: categories,
    },
    {
      icon: MapPin,
      key: "emirate",
      facet: "emirate",
      title: "Emirate",
      fixed: emirates,
    },
    // Areas only where the page loaded their names (not on Home's embedded search).
    ...(places.length
      ? [
          {
            icon: MapIcon,
            key: "area",
            facet: "place",
            title: "Area",
            fixed: places,
          },
        ]
      : []),
  ];
  const has = list(current.get("has")).filter((h) =>
    HAS.some((o) => o.id === h),
  );
  // "Doesn't have": details the business must NOT have on file. A detail can't be in both.
  const hasNot = list(current.get("has_not")).filter(
    (h) => HAS.some((o) => o.id === h) && !has.includes(h),
  );
  // Rating and reviews: minimums from the URL (only the offered steps are accepted).
  const ratingMin =
    RATING_STEPS.find((v) => String(v) === current.get("rating_min")) ?? null;
  const reviewsMin =
    REVIEW_STEPS.find((v) => String(v) === current.get("reviews_min")) ?? null;
  // The customer's own words (C-163): keywords (every one must match the name or a category) and
  // custom categories (any of them; matched by the server to the closest categories).
  const keywords = list(current.get("kw")).slice(0, MAX_KEYWORDS);
  const emailTypes = list(current.get("email_type")).filter((t) => EMAIL_TYPES.some((o) => o.id === t));
  const emailTypesNot = list(current.get("email_type_not")).filter((t) => EMAIL_TYPES.some((o) => o.id === t) && !emailTypes.includes(t));
  const customCats = list(current.get("category_text")).slice(0, MAX_CUSTOM_CATEGORIES);
  const per = perPage(current, defaultPer ?? DEFAULT_PAGE_SIZE);
  const sort = sortOf(current);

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
      text: [q, ...keywords].filter(Boolean).join(" ") || undefined,
      categories: io("category"),
      ...(customCats.length ? { categoryText: customCats } : {}),
      emirates: io("emirate"),
      places: io("area"),
      flags:
        has.length || hasNot.length || emailTypes.length || emailTypesNot.length
          ? {
              ...(has.length ? { all: has } : {}),
              ...(hasNot.length || emailTypesNot.length ? { none: [...hasNot, ...emailTypesNot] } : {}),
              ...(emailTypes.length ? { any: emailTypes } : {}),
            }
          : undefined,
      ...(ratingMin !== null ? { ratingMin } : {}),
      ...(reviewsMin !== null ? { reviewsMin } : {}),
    } as Record<string, unknown>;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fully described by the URL
  }, [search]);
  // Results follow the chosen sort; exports and counts use the filters only.
  const searchQuery = useMemo(
    () => (sort ? { ...query, sort } : query),
    [query, sort],
  );
  const s = useSearch<LocalHit>({
    endpoint: "/api/app/search",
    base: { workspaceId },
    query: searchQuery,
    facets: places.length
      ? ["emirate", "category", "place", "flags"]
      : ["emirate", "category", "flags"],
    limit: per,
  });

  const [selected, setSelected] = useState<Set<string>>(new Set());
  useEffect(
    () => publishSelection([...selected].map((id) => `local:${id}`)),
    [selected],
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [shownPage, setShownPage] = useState(s.page);
  if (s.page !== shownPage) {
    setShownPage(s.page);
    setSelected(new Set());
  }

  const name = (opts: Option[], id: string | null) =>
    id ? (opts.find((o) => o.id === id)?.label ?? id) : "—";
  // Areas are named only from the reference list; an id we can't name shows as unknown, never raw.
  const area = (id: string | null) =>
    id ? (places.find((o) => o.id === id)?.label ?? "—") : "—";
  const chips: React.ReactNode[] = [];
  for (const f of facets) {
    for (const v of list(current.get(f.key)))
      chips.push(
        <FilterChip
          key={`${f.key}+${v}`}
          label={f.title}
          value={name(f.fixed, v)}
          onRemove={() => go(toggleFacet(search, f.key, v, "off"))}
        />,
      );
    for (const v of list(current.get(`${f.key}_not`)))
      chips.push(
        <FilterChip
          key={`${f.key}-${v}`}
          label={f.title}
          value={name(f.fixed, v)}
          mode="exclude"
          onRemove={() => go(toggleFacet(search, f.key, v, "off"))}
        />,
      );
  }
  for (const t of emailTypes)
    chips.push(<FilterChip key={`et-${t}`} label="Email type" value={name(EMAIL_TYPES, t)} onRemove={() => go(toggleFacet(search, "email_type", t, "off"))} />);
  for (const t of emailTypesNot)
    chips.push(<FilterChip key={`etn-${t}`} label="Email type" value={name(EMAIL_TYPES, t)} mode="exclude" onRemove={() => go(toggleFacet(search, "email_type", t, "off"))} />);
  for (const k of keywords)
    chips.push(
      <FilterChip
        key={`kw-${k}`}
        label="Keyword"
        value={k}
        onRemove={() => set("kw", keywords.filter((x) => x !== k).join(","))}
      />,
    );
  for (const c of customCats)
    chips.push(
      <FilterChip
        key={`ccat-${c}`}
        label={opportunity ? "Business category" : "Category"}
        value={`“${c}”`}
        onRemove={() => set("category_text", customCats.filter((x) => x !== c).join(","))}
      />,
    );
  for (const h of has)
    chips.push(
      <FilterChip
        key={`has-${h}`}
        label="Has"
        value={name(HAS, h)}
        onRemove={() => set("has", has.filter((x) => x !== h).join(","))}
      />,
    );
  if (ratingMin !== null)
    chips.push(
      <FilterChip
        key="rating"
        label="Rating"
        value={`${ratingMin}+`}
        onRemove={() => set("rating_min", "")}
      />,
    );
  if (reviewsMin !== null)
    chips.push(
      <FilterChip
        key="reviews"
        label="Reviews"
        value={`${reviewsMin.toLocaleString("en-US")}+`}
        onRemove={() => set("reviews_min", "")}
      />,
    );
  for (const h of hasNot)
    chips.push(
      <FilterChip
        key={`hasnot-${h}`}
        label="Doesn't have"
        value={name(HAS, h)}
        mode="missing"
        onRemove={() => set("has_not", hasNot.filter((x) => x !== h).join(","))}
      />,
    );

  // Each detail can be required ("has") or ruled out ("doesn't have"), in one URL change.
  const setFlag = (id: string, mode: "include" | "exclude" | "off") => {
    const p = new URLSearchParams(search);
    const nextHas = has.filter((x) => x !== id);
    const nextNot = hasNot.filter((x) => x !== id);
    if (mode === "include") nextHas.push(id);
    if (mode === "exclude") nextNot.push(id);
    for (const [k, v] of [
      ["has", nextHas],
      ["has_not", nextNot],
    ] as const) {
      if (v.length) p.set(k, v.join(","));
      else p.delete(k);
    }
    go(p.toString());
  };
  const flagGroup = (
    title: string,
    icon: typeof Phone,
    ids: string[],
    open = false,
  ) => (
    <FacetFilter
      key={title}
      defaultOpen={open}
      title={title}
      icon={icon}
      options={HAS.filter((o) => ids.includes(o.id))}
      include={has.filter((h) => ids.includes(h))}
      exclude={hasNot.filter((h) => ids.includes(h))}
      excludeWords={{
        action: "Doesn't have",
        done: "Doesn't have",
        summary: "no",
      }}
      onChange={setFlag}
    />
  );
  const panel = (
    <>
      <TitlesFilter
        title="Keywords"
        icon={KeyRound}
        noun="keyword"
        example="e.g. organic, 24 hours, kids"
        values={keywords}
        max={MAX_KEYWORDS}
        defaultOpen={keywords.length > 0}
        onChange={(next) => set("kw", next.join(","))}
      />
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
          custom={
            f.key === "category"
              ? {
                  values: customCats,
                  max: MAX_CUSTOM_CATEGORIES,
                  onAdd: (t) => set("category_text", [...customCats, t.replace(/,/g, " ")].join(",")),
                  onRemove: (t) => set("category_text", customCats.filter((x) => x !== t).join(",")),
                }
              : undefined
          }
        />
      ))}
      {flagGroup("Contact availability", Phone, CONTACT_HAS, true)}
      <FacetFilter
        title="Email type"
        icon={Mail}
        options={rankOptions(EMAIL_TYPES, s.counts?.facets.flags)}
        include={emailTypes}
        exclude={emailTypesNot}
        onChange={(v, mode) => go(toggleFacet(search, "email_type", v, mode))}
      />
      {flagGroup("Online presence", Globe, ONLINE_HAS)}
      <FilterGroup
        title="Rating & reviews"
        icon={Star}
        active={(ratingMin !== null ? 1 : 0) + (reviewsMin !== null ? 1 : 0)}
        chosen={[
          ratingMin !== null ? `${ratingMin}+ stars` : "",
          reviewsMin !== null
            ? `${reviewsMin.toLocaleString("en-US")}+ reviews`
            : "",
        ]
          .filter(Boolean)
          .join(", ")}
      >
        <div className="space-y-3 px-1 pb-1">
          <label className="block text-[13px]">
            <span className="mb-1 block font-medium">Minimum rating</span>
            <select
              className="h-9 w-full rounded-lg border border-line bg-white px-2 text-[13px]"
              value={ratingMin ?? ""}
              onChange={(e) => set("rating_min", e.target.value)}
            >
              <option value="">Any rating</option>
              {RATING_STEPS.map((v) => (
                <option key={v} value={v}>
                  {v}+ stars
                </option>
              ))}
            </select>
          </label>
          <label className="block text-[13px]">
            <span className="mb-1 block font-medium">Minimum reviews</span>
            <select
              className="h-9 w-full rounded-lg border border-line bg-white px-2 text-[13px]"
              value={reviewsMin ?? ""}
              onChange={(e) => set("reviews_min", e.target.value)}
            >
              <option value="">Any number</option>
              {REVIEW_STEPS.map((v) => (
                <option key={v} value={v}>
                  {v.toLocaleString("en-US")}+ reviews
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs text-muted">
            As published by the listing source. Businesses without a rating or
            review count are left out when a minimum is set.
          </p>
        </div>
      </FilterGroup>
    </>
  );

  // Business status as the source reported it, in plain words.
  const status = (v: string) => {
    const k = v.toLowerCase();
    if (k === "operational" || k === "open")
      return { label: "Open", tone: "ok" as const };
    if (k.includes("temporar"))
      return { label: "Temporarily closed", tone: "warn" as const };
    if (k.includes("perman") || k === "closed")
      return { label: "Closed", tone: "neutral" as const };
    return { label: "Not reported", tone: "neutral" as const };
  };
  const channels = (h: LocalHit) => {
    const on = HAS.filter((o) => h.flags.includes(o.id as never));
    if (!on.length) return <span className="text-muted">Nothing on file</span>;
    const main = on
      .slice(0, 4)
      .map((o) => o.label)
      .join(", ");
    return (
      <Cell title={on.map((o) => o.label).join(", ")}>
        {on.length > 4 ? `${main} +${on.length - 4}` : main}
      </Cell>
    );
  };
  const items = s.page?.items ?? [];
  // Which of the member's lists hold the rows on screen (local businesses have no contact unlocks).
  const { status: rowStatus, refresh } = useRecordStatus(
    workspaceId,
    items.map((h) => `local:${h.id}`),
    !embedded,
  );
  const businessLink = (h: LocalHit) => {
    const inLists = rowStatus[`local:${h.id}`]?.lists ?? [];
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <Link
          href={`/app/search/${h.id}`}
          className="truncate font-semibold text-ink hover:underline"
          title={h.name}
        >
          {h.name}
        </Link>
        {inLists.length > 0 && (
          <span
            className="shrink-0 rounded-full bg-[#eaf1f8] px-1.5 text-[11px] font-semibold text-[#36506a]"
            title={`In ${inLists.map((l) => l.name).join(", ")}`}
          >
            {inLists.length === 1 ? "1 list" : `${inLists.length} lists`}
          </span>
        )}
      </span>
    );
  };
  const [shown, setShown] = useColumns("local", []);
  const has1 = (h: LocalHit, id: string) => h.flags.includes(id as never);
  // Website: whether one is on file (the address itself is a contact detail and is never listed here).
  // Website: the business's own address (business information, shown in full and linked).
  const website = (h: LocalHit) => {
    if (!h.website)
      return has1(h, "website") ? (
        <span className="text-muted">On file</span>
      ) : (
        <span className="text-muted">—</span>
      );
    const shown = h.website
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .replace(/\/$/, "");
    const href = /^https?:\/\//i.test(h.website)
      ? h.website
      : `https://${h.website}`;
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="inline-flex max-w-[10rem] items-center gap-1.5 truncate text-[#0b5d2e] hover:underline"
        title={h.website}
      >
        <Icon icon={Globe} className="h-4 w-4 shrink-0" />
        <span className="truncate">{shown}</span>
      </a>
    );
  };
  // Email and phone: "Reveal" while locked (credits, quote first), the value once this workspace unlocked it.
  const unlockedRefs = items
    .map((h) => `local:${h.id}`)
    .filter(
      (r) =>
        rowStatus[r]?.contact?.email === "unlocked" ||
        rowStatus[r]?.contact?.phone === "unlocked",
    );
  const values = useContactValues(workspaceId, unlockedRefs, !embedded);
  const fieldCell = (h: LocalHit, field: "email" | "phone") => (
    <div className="max-w-[11rem] min-w-0 overflow-hidden">
      <FieldReveal
        workspaceId={workspaceId}
        refId={`local:${h.id}`}
        field={field}
        what={field === "email" ? "email" : "phone"}
        onFile={has1(h, field)}
        unlocked={rowStatus[`local:${h.id}`]?.contact?.[field] === "unlocked"}
        value={values[`local:${h.id}`]?.[field]}
        status={
          field === "email" && values[`local:${h.id}`]?.email
            ? (values[`local:${h.id}`]?.emailStatus as never)
            : undefined
        }
        canReveal={canReveal}
        onDone={refresh}
      />
    </div>
  );
  const ratingCell = (h: LocalHit) =>
    h.rating !== null ? (
      <span className="inline-flex items-center gap-1 tabular-nums">
        <Icon
          icon={Star}
          className="h-3.5 w-3.5 fill-[#f5b301] text-[#f5b301]"
        />
        {h.rating.toFixed(1)}
      </span>
    ) : (
      <span className="text-muted">—</span>
    );
  const reviewsCell = (h: LocalHit) =>
    h.reviews !== null ? (
      <span className="tabular-nums">{h.reviews.toLocaleString("en-US")}</span>
    ) : (
      <span className="text-muted">—</span>
    );
  // Opportunity Finder columns: who, what, where, and which channels are on file (never the values).
  const pill = (text: string, tone: "green" | "grey") => (
    <span
      className={cx(
        "inline-flex max-w-full items-center truncate rounded-md px-2 py-0.5 text-[12px] font-medium",
        tone === "green"
          ? "bg-[#eaf5ee] text-[#0b5d2e]"
          : "bg-[#f1f3f2] text-[#3c4440]",
      )}
    >
      {text}
    </span>
  );
  const rowActions = (h: LocalHit) => (
    <Menu
      label={`Actions for ${h.name}`}
      trigger={<Icon icon={MoreHorizontal} className="h-4 w-4" />}
      buttonClassName="grid h-8 w-8 place-items-center rounded-lg text-[#4a524e] hover:bg-mint"
      items={[
        { label: "View profile", href: `/app/search/${h.id}` },
        {
          label: "Select to add to a list",
          onSelect: () => setSelected(new Set([...selected, h.id])),
        },
      ]}
    />
  );
  const opportunityColumns: ResultColumn<LocalHit>[] = [
    {
      key: "name",
      header: "Business",
      width: "12rem",
      render: (h) => (
        <span className="block min-w-0">
          {businessLink(h)}
          <span className="block truncate text-[12px] text-muted">
            {[area(h.placeId), name(emirates, h.emirateCode)]
              .filter((x) => x !== "—")
              .join(", ") || "Location not on file"}
          </span>
        </span>
      ),
    },
    {
      key: "category",
      header: "Category",
      width: "8.5rem",
      render: (h) =>
        h.primaryNodeId ? (
          <span
            className="block max-w-[8.5rem]"
            title={name(categories, h.primaryNodeId)}
          >
            {pill(name(categories, h.primaryNodeId), "green")}
          </span>
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    {
      key: "emirate",
      header: "Location",
      render: (h) =>
        h.emirateCode ? (
          pill(name(emirates, h.emirateCode), "grey")
        ) : (
          <span className="text-muted">—</span>
        ),
    },
    { key: "website", header: "Website", render: website },
    {
      key: "email",
      header: "Email",
      width: "7.5rem",
      render: (h) => fieldCell(h, "email"),
    },
    {
      key: "phone",
      header: "Phone",
      width: "7.5rem",
      render: (h) => fieldCell(h, "phone"),
    },
    {
      key: "social",
      header: "Social media",
      render: (h) => {
        const on = SOCIAL.filter(
          (k) => k !== "whatsapp" && k !== "telegram" && has1(h, k),
        );
        return (
          <Handles
            items={on.slice(0, 3)}
            more={on.length > 3 ? on.length - 3 : undefined}
          />
        );
      },
    },
    { key: "rating", header: "Rating", render: ratingCell },
    { key: "reviews", header: "Reviews", align: "right", render: reviewsCell },
    { key: "actions", header: "", render: rowActions },
  ];
  const columns: ResultColumn<LocalHit>[] = opportunity
    ? opportunityColumns
    : [
        {
          key: "name",
          header: "Business",
          width: "14rem",
          render: businessLink,
        },
        {
          key: "category",
          header: "Category",
          width: "10rem",
          render: (h) => (
            <Cell title={name(categories, h.primaryNodeId)}>
              {name(categories, h.primaryNodeId)}
            </Cell>
          ),
        },
        {
          key: "emirate",
          header: "Emirate",
          render: (h) => name(emirates, h.emirateCode),
        },
        ...(places.length
          ? [
              {
                key: "area",
                header: "Area",
                render: (h: LocalHit) => (
                  <Cell title={area(h.placeId)}>{area(h.placeId)}</Cell>
                ),
              },
            ]
          : []),
        { key: "website", header: "Website", render: website },
        {
          key: "email",
          header: "Email",
          width: "7.5rem",
          render: (h) => fieldCell(h, "email"),
        },
        {
          key: "phone",
          header: "Phone",
          width: "7.5rem",
          render: (h) => fieldCell(h, "phone"),
        },
        {
          key: "handles",
          header: "Handles",
          render: (h) => {
            const on = SOCIAL.filter((k) => has1(h, k));
            return (
              <Handles
                items={on.slice(0, 4)}
                more={on.length > 4 ? on.length - 4 : undefined}
              />
            );
          },
        },
        { key: "rating", header: "Rating", render: ratingCell },
        {
          key: "reviews",
          header: "Reviews",
          align: "right",
          render: reviewsCell,
        },
        ...(shown.has("status")
          ? [
              {
                key: "status",
                header: "Status",
                render: (h: LocalHit) => (
                  <StatusBadge tone={status(h.businessStatus).tone}>
                    {status(h.businessStatus).label}
                  </StatusBadge>
                ),
              },
            ]
          : []),
        ...(shown.has("channels")
          ? [
              {
                key: "channels",
                header: "All channels on file",
                width: "14rem",
                render: channels,
              },
            ]
          : []),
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
      lines={[
        [
          name(categories, h.primaryNodeId),
          [area(h.placeId), name(emirates, h.emirateCode)]
            .filter((x) => x !== "—")
            .join(", "),
        ]
          .filter((x) => x && x !== "—")
          .join(" · ") || null,
        `Status: ${status(h.businessStatus).label}`,
      ]}
      footer={<span className="text-sm">{channels(h)}</span>}
    />
  );
  const start = (s.pageNumber - 1) * per + 1;
  const filtered = chips.length > 0 || !!q;
  const one = s.counts?.total.kind === "exact" && s.counts.total.value === 1;
  const total = s.counts?.total ?? null;
  const pages =
    total && total.kind === "exact"
      ? Math.max(1, Math.ceil(total.value / per))
      : null;
  const range = rangeLabel(
    start,
    items.length,
    total,
    !!(s.page?.partial && s.hasNext),
  );
  const router = useRouter();
  const PATH: Record<SearchProduct, string> = {
    people: "/app/people",
    companies: "/app/companies",
    local: "/app/search",
  };
  const filterParams = (() => {
    const p = new URLSearchParams(search);
    p.delete("sort");
    p.delete("per");
    return p.toString();
  })();
  const applySaved = (params: string, savedSort: string | null) => {
    const p = new URLSearchParams(params);
    if (savedSort) p.set("sort", savedSort);
    go(p.toString());
  };
  const applyHabibi = (to: SearchProduct, params: string) => {
    const p = new URLSearchParams(params);
    if (to === "local") {
      // Keep this page's sort and page size; Habibi only sets filters.
      for (const k of ["sort", "per"]) {
        const v = current.get(k);
        if (v) p.set(k, v);
      }
      go(p.toString());
    } else router.push(`${PATH[to]}${p.toString() ? `?${p}` : ""}`);
  };

  return (
    <SearchFrame
      cards={
        <ResultCards
          label="Businesses matching the search"
          loading={s.loading}
          count={items.length}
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
        >
          {items.map(card)}
        </ResultCards>
      }
      embedded={embedded}
      headerEnd={headerEnd}
      title={
        opportunity
          ? "Find Business Opportunities in the UAE"
          : "Find local businesses"
      }
      icon={opportunity ? Lightbulb : Store}
      layout={opportunity ? "page" : "workspace"}
      eyebrow={
        opportunity ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e3f1e8] px-3 py-1 text-[13px] font-semibold text-[#0b5d2e]">
            <Icon icon={Zap} className="h-3.5 w-3.5" />
            Opportunity Finder
          </span>
        ) : undefined
      }
      savedMenu={
        !embedded &&
        !opportunity && (
          <SavedSearchesMenu
            workspaceId={workspaceId}
            product="local"
            onApply={applySaved}
          />
        )
      }
      tools={
        !embedded && opportunity ? (
          <>
            {habibi && (
              <HabibiResearch
                workspaceId={workspaceId}
                product="local"
                params={filterParams}
                onApply={applyHabibi}
              />
            )}
            <SavedSearchesMenu
              workspaceId={workspaceId}
              product="local"
              onApply={applySaved}
            />
            <SaveSearchButton
              workspaceId={workspaceId}
              product="local"
              params={filterParams}
              sort={sort}
            />
          </>
        ) : (
          !embedded && (
            <>
              {habibi && (
                <HabibiResearch
                  workspaceId={workspaceId}
                  product="local"
                  params={filterParams}
                  onApply={applyHabibi}
                />
              )}
              <SaveSearchButton
                workspaceId={workspaceId}
                product="local"
                params={filterParams}
                sort={sort}
              />
              <SortSelect
                product="local"
                value={sort}
                hide={q ? [] : ["relevance"]}
                onChange={(v) => set("sort", v === "name_asc" ? "" : v)}
              />
            </>
          )
        )
      }
      resultsEnd={
        opportunity ? (
          <SortSelect
            product="local"
            value={sort}
            hide={q ? [] : ["relevance"]}
            onChange={(v) => set("sort", v === "name_asc" ? "" : v)}
          />
        ) : (
          !embedded && (
            <ColumnsMenu
              options={[
                { key: "status", label: "Status" },
                { key: "channels", label: "All channels on file" },
              ]}
              shown={shown}
              onChange={setShown}
            />
          )
        )
      }
      onResetSort={() => set("sort", "")}
      perPage={
        !embedded && (
          <PerPageSelect
            value={per}
            onChange={(n) =>
              set(
                "per",
                n === (defaultPer ?? DEFAULT_PAGE_SIZE) ? "" : String(n),
              )
            }
          />
        )
      }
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
            <strong className="text-[15px] font-semibold text-ink tabular-nums">
              {countLabel(s.counts.total)}
            </strong>{" "}
            {one ? "business" : "businesses"}{" "}
            <span className="ms-1 text-xs">
              {s.counts.total.kind === "exact"
                ? "exact count"
                : "approximate count"}
            </span>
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
            {canExport && (
              <ExportButton
                workspaceId={workspaceId}
                kind="businesses"
                refs={[...selected].map((id) => `local:${id}`)}
                search={query}
                total={
                  s.counts
                    ? {
                        value: s.counts.total.value,
                        approximate: s.counts.total.kind !== "exact",
                      }
                    : null
                }
                label={`Export ${selected.size}`}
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
            {!s.page.exhaustive && (
              <Notice tone="info">
                Many businesses match these keywords. These results are sorted
                by name from a large sample: add a word or a filter to narrow
                them.
              </Notice>
            )}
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
        selection={{
          selected,
          onChange: setSelected,
          label: (h) => `Select ${h.name}`,
        }}
        loading={s.loading}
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
