"use client";

// Saved lists page (founder brief, 2026-12-19): lists of selected records and saved searches in one
// table, kept apart as resources (their own icon and a "Saved search" / "List" label). Works on what the
// server returned for this person: their private items plus everything shared in the workspace. Tabs,
// filters, sorting and paging run in the browser; every change goes through POST /api/app/actions,
// which re-checks the session, the workspace and who may manage the item.

import {
  Bookmark,
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  LayoutGrid,
  List as ListIcon,
  ListChecks,
  Lock,
  MapPin,
  Search,
  SearchCheck,
  Trash2,
  UserRound,
  Users,
  UsersRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { act } from "@/components/app/act";
import { useTimeFormat } from "@/components/app/time-prefs";
import {
  Button,
  ConfirmDialog,
  cx,
  Dialog,
  Field,
  Icon,
  Input,
  Menu,
  Notice,
  Select,
  useToast,
} from "@/components/ui";
import { initialOf } from "@/components/search/cells";
import {
  ownersOf,
  tabCounts,
  visibleItems,
  type Filters,
  type Kind,
  type SavedItem,
  type Sort,
  type Tab,
} from "./saved-model";

const KIND: Record<Kind, { label: string; icon: typeof Users; tone: string }> =
  {
    people: {
      label: "People",
      icon: Users,
      tone: "bg-[#e3f1e8] text-[#0b5d2e]",
    },
    companies: {
      label: "Companies",
      icon: Building2,
      tone: "bg-[#e8effa] text-[#1f4f8f]",
    },
    businesses: {
      label: "Local businesses",
      icon: MapPin,
      tone: "bg-[#fdf1dc] text-[#8a4b00]",
    },
  };
const TABS: { id: Tab; label: string; icon: typeof Users }[] = [
  { id: "all", label: "All lists", icon: ListIcon },
  { id: "mine", label: "My lists", icon: UserRound },
  { id: "shared", label: "Shared with me", icon: UsersRound },
];
const SORTS: { id: Sort; label: string }[] = [
  { id: "updated_desc", label: "Updated (newest)" },
  { id: "updated_asc", label: "Updated (oldest)" },
  { id: "name_asc", label: "Name (A–Z)" },
  { id: "name_desc", label: "Name (Z–A)" },
  { id: "records_desc", label: "Most records" },
];
const SIZES = [10, 25, 50];
const noun = (i: SavedItem) =>
  i.resource === "search" ? "saved search" : "list";

function TypeBadge({ kind }: { kind: Kind }) {
  const k = KIND[kind];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12.5px] font-semibold",
        k.tone,
      )}
    >
      <Icon icon={k.icon} className="h-3.5 w-3.5" />
      {k.label}
    </span>
  );
}

function Sharing({ shared }: { shared: boolean }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[12.5px] font-semibold",
        shared
          ? "border-mint-line bg-[#eef8f2] text-[#0b5d2e]"
          : "border-line bg-[#f6f8f7] text-[#3c4340]",
      )}
    >
      <Icon icon={shared ? UsersRound : Lock} className="h-3.5 w-3.5" />
      {shared ? "Shared" : "Private"}
    </span>
  );
}

/** The item's icon: a list of records or a saved search, coloured by what it holds. */
function ResourceIcon({ item }: { item: SavedItem }) {
  return (
    <span
      aria-hidden
      className={cx(
        "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
        KIND[item.kind].tone,
      )}
    >
      <Icon
        icon={
          item.resource === "search"
            ? SearchCheck
            : item.system
              ? Bookmark
              : ListChecks
        }
        className="h-5 w-5"
      />
    </span>
  );
}

function Owner({ item }: { item: SavedItem }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      {item.ownerPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- private, member-only image route
        <img src={`/api/app/images/avatar/${item.ownerId}`} alt="" width={28} height={28} className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-line" />
      ) : (
        <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-forest text-[12px] font-bold text-white">
          {initialOf(item.ownerName)}
        </span>
      )}
      <span className="truncate">{item.mine ? "You" : item.ownerName}</span>
    </span>
  );
}

function Box({
  checked,
  label,
  onChange,
  disabled,
}: {
  checked: boolean | "mixed";
  label: string;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={cx(
        "relative inline-grid h-5 w-5 place-items-center",
        disabled ? "opacity-40" : "cursor-pointer",
      )}
    >
      <input
        type="checkbox"
        aria-label={label}
        disabled={disabled}
        checked={checked === true}
        ref={(el) => {
          if (el) el.indeterminate = checked === "mixed";
        }}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded border-[1.5px] border-line-strong bg-white checked:border-forest checked:bg-forest indeterminate:border-forest indeterminate:bg-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green disabled:cursor-not-allowed"
      />
      <Icon
        icon={Check}
        className="pointer-events-none relative hidden h-3.5 w-3.5 stroke-[3] text-white peer-checked:block"
      />
      <span
        aria-hidden
        className="pointer-events-none relative hidden h-0.5 w-2.5 rounded bg-white peer-indeterminate:block"
      />
    </label>
  );
}

const FILTER_SELECT =
  "h-10 rounded-xl border-line bg-white shadow-[0_1px_2px_rgb(16_40_28/0.05)]";

export function SavedListsBrowser({
  workspaceId,
  items,
  newList,
  now,
}: {
  workspaceId: string;
  items: SavedItem[];
  newList: React.ReactNode;
  now: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { toast } = useToast();
  const fmtTime = useTimeFormat();
  const tabParam = params.get("tab");
  const tab: Tab =
    tabParam === "mine" || tabParam === "shared" ? tabParam : "all";
  const [f, setF] = useState<Omit<Filters, "tab">>({
    query: "",
    kind: "all",
    resource: "all",
    owner: "all",
    updated: "any",
    sort: "updated_desc",
  });
  const [view, setView] = useState<"table" | "grid">("table");
  const [size, setSize] = useState(10);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [renaming, setRenaming] = useState<SavedItem | null>(null);
  const [newName, setNewName] = useState("");
  const [sharing, setSharing] = useState<SavedItem | null>(null);
  const [deleting, setDeleting] = useState<SavedItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const counts = useMemo(() => tabCounts(items), [items]);
  const owners = useMemo(() => ownersOf(items), [items]);
  const shown = useMemo(
    () => visibleItems(items, { ...f, tab }, now),
    [items, f, tab, now],
  );
  const pages = Math.max(1, Math.ceil(shown.length / size));
  const at = Math.min(page, pages - 1);
  const rows = shown.slice(at * size, at * size + size);
  const pickable = rows.filter((i) => i.canManage && !i.system);
  const chosen = items.filter(
    (i) => selected.has(i.key) && i.canManage && !i.system,
  );
  const allOnPage =
    pickable.length > 0 && pickable.every((i) => selected.has(i.key));
  const someOnPage = pickable.some((i) => selected.has(i.key));
  const filtered =
    f.query.trim() !== "" ||
    f.kind !== "all" ||
    f.resource !== "all" ||
    f.owner !== "all" ||
    f.updated !== "any";

  const change = (patch: Partial<typeof f>) => {
    setF((x) => ({ ...x, ...patch }));
    setPage(0);
    setSelected(new Set());
  };
  const goTab = (t: Tab) => {
    setPage(0);
    setSelected(new Set());
    router.replace(t === "all" ? pathname : `${pathname}?tab=${t}`, {
      scroll: false,
    });
  };
  const toggle = (key: string, on: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      if (on) n.add(key);
      else n.delete(key);
      return n;
    });

  async function rename() {
    if (!renaming) return;
    setBusy(true);
    setErr(null);
    const r =
      renaming.resource === "list"
        ? await act({
            action: "list.rename",
            workspaceId,
            listId: renaming.id,
            name: newName,
          })
        : await act({
            action: "saved_search.rename",
            workspaceId,
            searchId: renaming.id,
            name: newName,
          });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setRenaming(null);
    toast({ title: "Renamed" });
    router.refresh();
  }
  async function share() {
    if (!sharing) return;
    const visibility = sharing.shared ? "private" : "workspace";
    setBusy(true);
    setErr(null);
    const r =
      sharing.resource === "list"
        ? await act({
            action: "list.set_visibility",
            workspaceId,
            listId: sharing.id,
            visibility,
          })
        : await act({
            action: "saved_search.set_visibility",
            workspaceId,
            searchId: sharing.id,
            visibility,
          });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setSharing(null);
    toast({
      title:
        visibility === "workspace"
          ? "Shared with the workspace"
          : "Made private",
    });
    router.refresh();
  }
  async function remove() {
    if (!deleting) return;
    setBusy(true);
    setErr(null);
    let done = 0;
    let failed = 0;
    for (const i of deleting) {
      const r =
        i.resource === "list"
          ? await act({ action: "list.delete", workspaceId, listId: i.id })
          : await act({
              action: "saved_search.delete",
              workspaceId,
              searchId: i.id,
            });
      if (r.ok) done++;
      else failed++;
    }
    setBusy(false);
    if (failed)
      setErr(
        `${failed} couldn't be deleted.${done ? ` ${done} deleted.` : ""}`,
      );
    else setDeleting(null);
    setSelected(new Set());
    if (done) toast({ title: done === 1 ? "Deleted" : `${done} deleted` });
    router.refresh();
  }

  const actions = (i: SavedItem) => (
    <Menu
      label={`Actions for ${i.name}`}
      trigger={<Icon icon={Ellipsis} className="h-5 w-5" />}
      buttonClassName="h-9 w-9 border border-line bg-white text-ink hover:border-mint-line hover:bg-mint"
      items={[
        {
          label: i.resource === "search" ? "Open search" : "Open list",
          href: i.href,
        },
        ...(i.canManage && !i.system
          ? [
              {
                label: "Rename",
                onSelect: () => (
                  setErr(null),
                  setNewName(i.name),
                  setRenaming(i)
                ),
              },
              {
                label: i.shared ? "Make private" : "Share with workspace",
                onSelect: () => (setErr(null), setSharing(i)),
              },
              {
                label:
                  i.resource === "search"
                    ? "Delete saved search"
                    : "Delete list",
                danger: true,
                onSelect: () => (setErr(null), setDeleting([i])),
              },
            ]
          : []),
      ]}
    />
  );
  const title = (i: SavedItem) => (
    <span className="flex min-w-0 items-center gap-3">
      <ResourceIcon item={i} />
      <span className="min-w-0">
        <Link
          href={i.href}
          className="block truncate font-semibold text-ink hover:underline"
          title={i.name}
        >
          {i.name}
        </Link>
        <span
          className="block truncate text-[12.5px] text-muted"
          title={i.summary}
        >
          <span className="font-semibold text-[#4a524e]">
            {i.resource === "search"
              ? "Saved search"
              : i.system
                ? "Saved records"
                : "List"}
          </span>{" "}
          · {i.summary}
        </span>
      </span>
    </span>
  );
  const records = (i: SavedItem) =>
    i.records === null ? (
      <span
        className="whitespace-nowrap text-muted"
        title="A saved search runs again when you open it, so it has no stored count."
      >
        Runs live
      </span>
    ) : (
      i.records.toLocaleString("en-US")
    );
  const card = (i: SavedItem, flat = false) => (
    <div
      key={i.key}
      className={cx(
        "bg-white px-4 py-3.5",
        flat
          ? "border-b border-[#edf0ee] last:border-b-0"
          : "rounded-xl border border-line",
      )}
    >
      <div className="flex items-center gap-3">
        <Box
          checked={selected.has(i.key)}
          disabled={!i.canManage || i.system}
          label={`Select ${i.name}`}
          onChange={(v) => toggle(i.key, v)}
        />
        <div className="min-w-0 flex-1">{title(i)}</div>
        {actions(i)}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-muted">
        <TypeBadge kind={i.kind} />
        <span className="tabular-nums">
          {i.records === null
            ? "Runs live"
            : `${i.records.toLocaleString("en-US")} records`}
        </span>
        <Sharing shared={i.shared} />
        <span>{i.mine ? "You" : i.ownerName}</span>
        <span>Updated {fmtTime(i.updatedAt)}</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <div
          role="tablist"
          aria-label="Which lists"
          className="flex min-w-0 max-w-full gap-2 overflow-x-auto pb-0.5"
        >
          {TABS.map((t) => {
            const on = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => goTab(t.id)}
                className={cx(
                  "inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border px-4 text-[14px] font-semibold transition-colors motion-reduce:transition-none",
                  on
                    ? "border-forest bg-forest text-white shadow-[0_6px_16px_-10px_rgb(11_107_58/0.9)]"
                    : "border-line bg-white text-ink hover:border-mint-line hover:bg-mint",
                )}
              >
                <Icon icon={t.icon} className="h-[18px] w-[18px]" />
                {t.label}
                <span
                  className={cx(
                    "grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[12px] font-bold tabular-nums",
                    on ? "bg-white text-forest" : "bg-[#eef1ef] text-[#3c4340]",
                  )}
                >
                  {counts[t.id].toLocaleString("en-US")}
                </span>
              </button>
            );
          })}
        </div>
        <div className="ms-auto max-sm:w-full [&_button]:h-11 [&_button]:rounded-xl [&_button]:px-5 max-sm:[&_button]:w-full">
          {newList}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-white px-3 shadow-[0_1px_2px_rgb(16_40_28/0.05)] focus-within:border-brand-green">
          <Icon icon={Search} className="text-muted" />
          <span className="sr-only">Search by name or keywords</span>
          <input
            type="search"
            value={f.query}
            onChange={(e) => change({ query: e.target.value })}
            placeholder="Search by name or keywords"
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
        <div
          role="group"
          aria-label="View"
          className="hidden shrink-0 overflow-hidden rounded-xl border border-line sm:flex"
        >
          {(
            [
              ["table", "Table view", ListIcon],
              ["grid", "Grid view", LayoutGrid],
            ] as const
          ).map(([v, label, icon]) => (
            <button
              key={v}
              type="button"
              aria-label={label}
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cx(
                "grid h-10 w-11 place-items-center",
                view === v
                  ? "bg-forest text-white"
                  : "bg-white text-[#4a524e] hover:bg-mint",
              )}
            >
              <Icon icon={icon} />
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="sr-only" htmlFor="saved-type">
          Type
        </label>
        <div className="w-[calc(50%-0.3125rem)] sm:w-48">
          <Select
            id="saved-type"
            value={f.kind}
            onChange={(e) =>
              change({ kind: e.target.value as Filters["kind"] })
            }
            className={FILTER_SELECT}
          >
            <option value="all">All types</option>
            <option value="people">People</option>
            <option value="companies">Companies</option>
            <option value="businesses">Local businesses</option>
          </Select>
        </div>
        <label className="sr-only" htmlFor="saved-resource">
          Lists or searches
        </label>
        <div className="w-[calc(50%-0.3125rem)] sm:w-48">
          <Select
            id="saved-resource"
            value={f.resource}
            onChange={(e) =>
              change({ resource: e.target.value as Filters["resource"] })
            }
            className={FILTER_SELECT}
          >
            <option value="all">Lists and searches</option>
            <option value="list">Lists of records</option>
            <option value="search">Saved searches</option>
          </Select>
        </div>
        <label className="sr-only" htmlFor="saved-owner">
          Owner
        </label>
        <div className="w-[calc(50%-0.3125rem)] sm:w-48">
          <Select
            id="saved-owner"
            value={f.owner}
            onChange={(e) => change({ owner: e.target.value })}
            className={FILTER_SELECT}
          >
            <option value="all">All owners</option>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </Select>
        </div>
        <label className="sr-only" htmlFor="saved-updated">
          Last updated
        </label>
        <div className="w-[calc(50%-0.3125rem)] sm:w-48">
          <Select
            id="saved-updated"
            value={f.updated}
            onChange={(e) =>
              change({ updated: e.target.value as Filters["updated"] })
            }
            className={FILTER_SELECT}
          >
            <option value="any">Updated any time</option>
            <option value="7">Updated in the last 7 days</option>
            <option value="30">Updated in the last 30 days</option>
            <option value="90">Updated in the last 90 days</option>
          </Select>
        </div>
        <label className="sr-only" htmlFor="saved-sort">
          Sort lists
        </label>
        <div className="w-[calc(50%-0.3125rem)] sm:w-48">
          <Select
            id="saved-sort"
            value={f.sort}
            onChange={(e) => change({ sort: e.target.value as Sort })}
            className={FILTER_SELECT}
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-white px-6 py-10 text-center">
          <p className="font-semibold">Nothing saved yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">
            Use Save search on People, Companies or Local businesses to keep a
            search, or select results and add them to a list. Create list makes
            an empty one.
          </p>
        </div>
      ) : (
        <section
          aria-label="Saved lists and searches"
          className="overflow-hidden rounded-2xl border border-line bg-white shadow-[0_1px_3px_rgb(16_40_28/0.06)]"
        >
          {chosen.length > 0 && (
            <div
              className="flex flex-wrap items-center gap-3 border-b border-mint-line bg-[#f2f8f4] px-4 py-2.5 text-sm"
              role="region"
              aria-label="Selected lists"
            >
              <span className="font-semibold">{chosen.length} selected</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => (setErr(null), setDeleting(chosen))}
              >
                <Icon icon={Trash2} />
                Delete
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setSelected(new Set())}
              >
                Clear
              </Button>
            </div>
          )}
          {shown.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm">
              <p className="font-semibold">
                {filtered
                  ? "Nothing matches"
                  : tab === "shared"
                    ? "Nothing shared with you yet"
                    : "Nothing here yet"}
              </p>
              <p className="mt-1 text-muted">
                {filtered
                  ? "Try another name, type, owner or date."
                  : tab === "shared"
                    ? "Lists and searches your colleagues share with the workspace appear here."
                    : "Lists and searches you make appear here."}
              </p>
            </div>
          ) : view === "grid" ? (
            <div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((i) => card(i))}
            </div>
          ) : (
            <>
              <div className="sm:hidden">{rows.map((i) => card(i, true))}</div>
              <div
                className="hidden overflow-x-auto sm:block"
                role="region"
                aria-label="Saved lists table"
                tabIndex={0}
              >
                <table className="w-full border-separate border-spacing-0 text-[14px]">
                  <caption className="sr-only">
                    Saved lists and searches
                  </caption>
                  <thead>
                    <tr className="text-[12.5px] text-[#2f3633]">
                      <th
                        scope="col"
                        className="w-12 border-b border-line bg-[#f6faf7] px-4 py-2.5 text-start"
                      >
                        <Box
                          checked={
                            allOnPage ? true : someOnPage ? "mixed" : false
                          }
                          disabled={pickable.length === 0}
                          label="Select all on this page"
                          onChange={(v) =>
                            setSelected((s) => {
                              const n = new Set(s);
                              for (const i of pickable) {
                                if (v) n.add(i.key);
                                else n.delete(i.key);
                              }
                              return n;
                            })
                          }
                        />
                      </th>
                      <th
                        scope="col"
                        className="border-b border-line bg-[#f6faf7] px-3 py-2.5 text-start font-semibold"
                      >
                        Name
                      </th>
                      <th
                        scope="col"
                        className="border-b border-line bg-[#f6faf7] px-3 py-2.5 text-start font-semibold"
                      >
                        Type
                      </th>
                      <th
                        scope="col"
                        className="border-b border-line bg-[#f6faf7] px-3 py-2.5 text-end font-semibold"
                      >
                        Records
                      </th>
                      <th
                        scope="col"
                        className="hidden border-b border-line bg-[#f6faf7] px-3 py-2.5 text-start font-semibold md:table-cell"
                      >
                        Owner
                      </th>
                      <th
                        scope="col"
                        className="border-b border-line bg-[#f6faf7] px-3 py-2.5 text-start font-semibold"
                      >
                        Sharing
                      </th>
                      <th
                        scope="col"
                        className="hidden border-b border-line bg-[#f6faf7] px-3 py-2.5 text-start font-semibold lg:table-cell"
                      >
                        Last updated
                      </th>
                      <th
                        scope="col"
                        className="w-16 border-b border-line bg-[#f6faf7] px-3 py-2.5 text-end font-semibold"
                      >
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((i) => (
                      <tr key={i.key} className="hover:bg-mint">
                        <td className="border-b border-[#edf0ee] px-4 py-2.5">
                          <Box
                            checked={selected.has(i.key)}
                            disabled={!i.canManage || i.system}
                            label={`Select ${i.name}`}
                            onChange={(v) => toggle(i.key, v)}
                          />
                        </td>
                        <td className="max-w-[380px] border-b border-[#edf0ee] px-3 py-2.5">
                          {title(i)}
                        </td>
                        <td className="border-b border-[#edf0ee] px-3 py-2.5">
                          <TypeBadge kind={i.kind} />
                        </td>
                        <td className="border-b border-[#edf0ee] px-3 py-2.5 text-end tabular-nums">
                          {records(i)}
                        </td>
                        <td className="hidden max-w-[160px] border-b border-[#edf0ee] px-3 py-2.5 md:table-cell">
                          <Owner item={i} />
                        </td>
                        <td className="border-b border-[#edf0ee] px-3 py-2.5">
                          <Sharing shared={i.shared} />
                        </td>
                        <td className="hidden whitespace-nowrap border-b border-[#edf0ee] px-3 py-2.5 text-[#3c4340] lg:table-cell">
                          <span className="inline-flex items-center gap-1.5">
                            <Icon
                              icon={Calendar}
                              className="h-3.5 w-3.5 text-muted"
                            />
                            {fmtTime(i.updatedAt)}
                          </span>
                        </td>
                        <td className="border-b border-[#edf0ee] px-3 py-2 text-end">
                          {actions(i)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {shown.length > 0 && (
            <nav
              aria-label="Pagination"
              className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-[13px]"
            >
              <span className="text-[#4a524e]">
                Showing {(at * size + 1).toLocaleString("en-US")}–
                {(at * size + rows.length).toLocaleString("en-US")} of{" "}
                {shown.length.toLocaleString("en-US")}
              </span>
              <span className="ms-auto flex items-center gap-3">
                <label className="flex items-center gap-2 whitespace-nowrap text-[#4a524e]">
                  Rows per page
                  <span className="w-24">
                    <Select
                      value={String(size)}
                      onChange={(e) => (
                        setSize(Number(e.target.value)),
                        setPage(0)
                      )}
                      className="h-9 rounded-xl"
                    >
                      {SIZES.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </Select>
                  </span>
                </label>
                {pages > 1 && (
                  <span className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Previous page"
                      disabled={at === 0}
                      onClick={() => setPage(at - 1)}
                      className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-white hover:bg-mint disabled:opacity-40"
                    >
                      <Icon icon={ChevronLeft} />
                    </button>
                    {Array.from({ length: pages }, (_, n) => (
                      <button
                        key={n}
                        type="button"
                        aria-label={`Page ${n + 1}`}
                        aria-current={n === at ? "page" : undefined}
                        onClick={() => setPage(n)}
                        className={cx(
                          "grid h-9 min-w-9 place-items-center rounded-xl border px-2 font-semibold",
                          n === at
                            ? "border-forest bg-forest text-white"
                            : "border-line bg-white hover:bg-mint",
                        )}
                      >
                        {n + 1}
                      </button>
                    ))}
                    <button
                      type="button"
                      aria-label="Next page"
                      disabled={at >= pages - 1}
                      onClick={() => setPage(at + 1)}
                      className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-white hover:bg-mint disabled:opacity-40"
                    >
                      <Icon icon={ChevronRight} />
                    </button>
                  </span>
                )}
              </span>
            </nav>
          )}
        </section>
      )}

      <Dialog
        open={renaming !== null}
        title={
          renaming?.resource === "search"
            ? "Rename saved search"
            : "Rename list"
        }
        onClose={() => setRenaming(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenaming(null)}>
              Cancel
            </Button>
            <Button
              busy={busy}
              disabled={!newName.trim()}
              onClick={() => void rename()}
            >
              Save name
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Name">
            <Input
              value={newName}
              maxLength={80}
              onChange={(e) => setNewName(e.target.value)}
            />
          </Field>
          {err && <Notice tone="error">{err}</Notice>}
        </div>
      </Dialog>
      <ConfirmDialog
        open={sharing !== null}
        title={
          sharing?.shared
            ? `Make "${sharing?.name}" private?`
            : `Share "${sharing?.name}" with the workspace?`
        }
        confirmLabel={sharing?.shared ? "Make private" : "Share"}
        busy={busy}
        onCancel={() => setSharing(null)}
        onConfirm={() => void share()}
      >
        <p>
          {sharing?.shared
            ? `Only ${sharing.mine ? "you" : sharing.ownerName} will see this ${sharing ? noun(sharing) : ""}. Nothing in it is deleted.`
            : `Everyone in this workspace will be able to see and open this ${sharing ? noun(sharing) : ""}.`}
        </p>
        {err && <Notice tone="error">{err}</Notice>}
      </ConfirmDialog>
      <ConfirmDialog
        open={deleting !== null}
        title={
          deleting?.length === 1
            ? `Delete "${deleting[0].name}"?`
            : `Delete ${deleting?.length ?? 0} items?`
        }
        confirmLabel={
          deleting?.length === 1
            ? deleting[0].resource === "search"
              ? "Delete saved search"
              : "Delete list"
            : "Delete"
        }
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void remove()}
      >
        <p>
          {deleting?.length === 1 ? "It disappears" : "They disappear"} for
          everyone who can see {deleting?.length === 1 ? "it" : "them"}. The
          records themselves aren&rsquo;t affected.
        </p>
        {err && <Notice tone="error">{err}</Notice>}
      </ConfirmDialog>
    </div>
  );
}
