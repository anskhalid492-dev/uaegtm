"use client";

// Lists page browser (founder-approved preview, 2026-12-18). Works on the lists the server already
// returned for this person (their private lists + every shared list, at most 200 per workspace), so
// search, type filters, sorting and paging run in the browser. Every change still goes through
// POST /api/app/actions, which re-checks the session, workspace membership and who may manage a list.

import { Check, Ellipsis, LayoutGrid, List as ListIcon, Lock, MapPin, Search, Trash2, Users, UsersRound, Building2, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { act } from "@/components/app/act";
import { Button, ConfirmDialog, cx, Dialog, Field, Icon, Input, Menu, Notice, Select, useToast } from "@/components/ui";
import { useTimeFormat } from "@/components/app/time-prefs";

export type ListCard = { id: string; name: string; kind: "people" | "companies" | "businesses"; shared: boolean; saved: boolean; mine: boolean; canManage: boolean; items: number; updatedAt: string };
type Kind = ListCard["kind"];
type Filter = "all" | Kind;
type Sort = "updated_desc" | "updated_asc" | "name_asc" | "name_desc" | "records_desc";

const KIND: Record<Kind, { label: string; plural: string; icon: typeof Users; tone: string }> = {
  people: { label: "People", plural: "People lists", icon: Users, tone: "bg-brand-green-tint text-[#0b5d2e]" },
  companies: { label: "Companies", plural: "Company lists", icon: Building2, tone: "bg-[#e9f0f8] text-[#234a73]" },
  businesses: { label: "Local businesses", plural: "Local business lists", icon: MapPin, tone: "bg-[#f1ecf7] text-[#573b7a]" },
};
const SORTS: { id: Sort; label: string }[] = [
  { id: "updated_desc", label: "Updated (newest)" },
  { id: "updated_asc", label: "Updated (oldest)" },
  { id: "name_asc", label: "Name (A–Z)" },
  { id: "name_desc", label: "Name (Z–A)" },
  { id: "records_desc", label: "Most records" },
];
const PAGE = 25;

const compare: Record<Sort, (a: ListCard, b: ListCard) => number> = {
  updated_desc: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  updated_asc: (a, b) => a.updatedAt.localeCompare(b.updatedAt),
  name_asc: (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  name_desc: (a, b) => b.name.localeCompare(a.name, "en", { sensitivity: "base" }),
  records_desc: (a, b) => b.items - a.items,
};

/** Pure: the lists to show for a filter, search text and sort (exported for unit tests). */
export function visibleLists(lists: ListCard[], filter: Filter, query: string, sort: Sort): ListCard[] {
  const q = query.trim().toLowerCase();
  return lists.filter((l) => (filter === "all" || l.kind === filter) && (!q || l.name.toLowerCase().includes(q))).sort((a, b) => compare[sort](a, b) || a.id.localeCompare(b.id));
}

function TypeBadge({ kind }: { kind: Kind }) {
  const k = KIND[kind];
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[13px] font-semibold", k.tone)}>
      <Icon icon={k.icon} className="h-[15px] w-[15px]" />
      {k.label}
    </span>
  );
}

function Who({ l }: { l: ListCard }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[#2b302e]">
      <Icon icon={l.shared ? UsersRound : Lock} className="h-4 w-4 text-muted" />
      {l.shared ? (l.mine ? "Workspace (made by you)" : "Workspace") : "Only you"}
    </span>
  );
}

function Box({ checked, label, onChange, disabled }: { checked: boolean | "mixed"; label: string; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={cx("relative inline-grid h-5 w-5 place-items-center", disabled ? "opacity-40" : "cursor-pointer")}>
      <input
        type="checkbox"
        aria-label={label}
        disabled={disabled}
        checked={checked === true}
        ref={(el) => {
          if (el) el.indeterminate = checked === "mixed";
        }}
        onChange={(e) => onChange(e.target.checked)}
        className="peer absolute inset-0 h-full w-full cursor-pointer appearance-none rounded border-[1.5px] border-line-strong bg-white checked:border-brand-green checked:bg-brand-green indeterminate:border-brand-green indeterminate:bg-brand-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green disabled:cursor-not-allowed"
      />
      <Icon icon={Check} className="pointer-events-none relative hidden h-3.5 w-3.5 stroke-[3] text-white peer-checked:block" />
      <span aria-hidden className="pointer-events-none relative hidden h-0.5 w-2.5 rounded bg-white peer-indeterminate:block" />
    </label>
  );
}

export function ListsBrowser({ workspaceId, lists, newList }: { workspaceId: string; lists: ListCard[]; newList: React.ReactNode }) {
  const router = useRouter();
  const { toast } = useToast();
  const fmtTime = useTimeFormat();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("updated_desc");
  const [view, setView] = useState<"table" | "grid">("table");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [renaming, setRenaming] = useState<ListCard | null>(null);
  const [newName, setNewName] = useState("");
  const [deleting, setDeleting] = useState<ListCard[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const counts = useMemo(() => ({ all: lists.length, people: lists.filter((l) => l.kind === "people").length, companies: lists.filter((l) => l.kind === "companies").length, businesses: lists.filter((l) => l.kind === "businesses").length }), [lists]);
  const shown = useMemo(() => visibleLists(lists, filter, query, sort), [lists, filter, query, sort]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const at = Math.min(page, pages - 1);
  const rows = shown.slice(at * PAGE, at * PAGE + PAGE);
  // Selection only ever holds lists that are still shown and that this person may delete.
  const pickable = rows.filter((l) => l.canManage);
  const chosen = lists.filter((l) => selected.has(l.id) && l.canManage);
  const allOnPage = pickable.length > 0 && pickable.every((l) => selected.has(l.id));
  const someOnPage = pickable.some((l) => selected.has(l.id));

  const reset = (fn: () => void) => {
    fn();
    setPage(0);
    setSelected(new Set());
  };
  const toggle = (id: string, on: boolean) =>
    setSelected((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  async function rename() {
    if (!renaming) return;
    setBusy(true);
    setErr(null);
    const r = await act({ action: "list.rename", workspaceId, listId: renaming.id, name: newName });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setRenaming(null);
    toast({ title: "Renamed" });
    router.refresh();
  }

  async function remove() {
    if (!deleting) return;
    setBusy(true);
    setErr(null);
    let done = 0;
    let failed = 0;
    for (const l of deleting) {
      const r = await act({ action: "list.delete", workspaceId, listId: l.id });
      if (r.ok) done++;
      else failed++;
    }
    setBusy(false);
    if (failed) setErr(`${failed} ${failed === 1 ? "list" : "lists"} couldn't be deleted. ${done ? `${done} deleted.` : ""}`.trim());
    else setDeleting(null);
    setSelected(new Set());
    if (done) toast({ title: done === 1 ? "List deleted" : `${done} lists deleted` });
    router.refresh();
  }

  const actions = (l: ListCard) => (
    <Menu
      label={`Actions for ${l.name}`}
      trigger={<Icon icon={Ellipsis} className="h-5 w-5" />}
      buttonClassName="h-8 w-8"
      items={[
        { label: "Open list", href: `/app/lists/${l.id}` },
        ...(l.canManage
          ? [
              { label: "Rename", onSelect: () => (setErr(null), setNewName(l.name), setRenaming(l)) },
              { label: "Delete list", danger: true, onSelect: () => (setErr(null), setDeleting([l])) },
            ]
          : []),
      ]}
    />
  );
  const title = (l: ListCard) => (
    <span className="flex min-w-0 flex-wrap items-center gap-2">
      <Link href={`/app/lists/${l.id}`} className="truncate font-semibold text-ink hover:underline">
        {l.name}
      </Link>
      {l.saved && <span className="rounded-full bg-[#eaf1f8] px-2 py-0.5 text-xs font-semibold text-[#36506a]">Saved</span>}
    </span>
  );
  const card = (l: ListCard, flat = false) => (
    <div key={l.id} className={cx("bg-white px-4 py-3.5", flat ? "border-b border-line last:border-b-0" : "rounded-xl border border-line")}>
      <div className="flex items-center gap-3">
        <Box checked={selected.has(l.id)} disabled={!l.canManage} label={`Select ${l.name}`} onChange={(v) => toggle(l.id, v)} />
        <div className="min-w-0 flex-1">{title(l)}</div>
        {actions(l)}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13.5px] text-muted">
        <TypeBadge kind={l.kind} />
        <span className="tabular-nums">{l.items.toLocaleString("en-US")} records</span>
        <Who l={l} />
        <span>Updated {fmtTime(l.updatedAt)}</span>
      </div>
    </div>
  );

  const stat = (f: Filter, label: string, icon: typeof Users) => (
    <button
      type="button"
      aria-pressed={filter === f}
      onClick={() => reset(() => setFilter(f))}
      className={cx(
        "flex items-center gap-3.5 rounded-xl border bg-white px-4 py-3.5 text-start transition-colors sm:px-[18px]",
        filter === f ? "border-[#b9d8c5] bg-[#f2f8f4] shadow-[inset_0_0_0_1px_#b9d8c5]" : "border-line hover:border-line-strong",
      )}
    >
      <Icon icon={icon} className="h-6 w-6 shrink-0 text-brand-green sm:h-[26px] sm:w-[26px]" />
      <span>
        <span className="block text-xl font-semibold leading-tight tabular-nums sm:text-2xl">{counts[f].toLocaleString("en-US")}</span>
        <span className="block text-[12.5px] text-muted sm:text-[13.5px]">{label}</span>
      </span>
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
        {stat("all", "Total lists", ListIcon)}
        {stat("people", KIND.people.plural, Users)}
        {stat("companies", KIND.companies.plural, Building2)}
        {stat("businesses", KIND.businesses.plural, MapPin)}
        <div className="col-span-2 flex items-center justify-end xl:col-span-1 [&_button]:h-12 [&_button]:rounded-xl [&_button]:px-5 max-sm:[&_button]:w-full max-sm:[&>*]:w-full">{newList}</div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="flex h-[42px] w-full items-center gap-2 rounded-lg border border-line-strong bg-white px-3 focus-within:border-brand-green sm:w-[300px]">
          <Icon icon={Search} className="text-muted" />
          <span className="sr-only">Search lists by name</span>
          <input type="search" value={query} onChange={(e) => reset(() => setQuery(e.target.value))} placeholder="Search lists by name" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden" />
        </label>
        <div role="group" aria-label="List type" className="flex min-w-0 max-w-full gap-2 overflow-x-auto">
          {(["all", "people", "companies", "businesses"] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => reset(() => setFilter(f))}
              className={cx("h-[38px] shrink-0 rounded-full border px-3.5 text-sm font-semibold", filter === f ? "border-brand-green bg-brand-green-tint text-[#0b5d2e]" : "border-line bg-white hover:border-line-strong")}
            >
              {f === "all" ? "All lists" : KIND[f].label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2.5 sm:ms-auto">
          <label className="sr-only" htmlFor="lists-sort">
            Sort lists
          </label>
          <Select id="lists-sort" value={sort} onChange={(e) => reset(() => setSort(e.target.value as Sort))} className="h-10 w-auto">
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </Select>
          <div role="group" aria-label="View" className="hidden overflow-hidden rounded-lg border border-line-strong sm:flex">
            {(
              [
                ["grid", "Grid view", LayoutGrid],
                ["table", "Table view", ListIcon],
              ] as const
            ).map(([v, label, icon]) => (
              <button key={v} type="button" aria-label={label} aria-pressed={view === v} onClick={() => setView(v)} className={cx("grid h-[38px] w-10 place-items-center", view === v ? "bg-brand-green-tint text-brand-green" : "text-muted hover:text-ink")}>
                <Icon icon={icon} />
              </button>
            ))}
          </div>
        </div>
      </div>

      {lists.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line-strong px-6 py-10 text-center">
          <p className="font-semibold">No lists yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">Save a record from its profile, or select results in People, Companies or Local businesses and add them to a list. Or make an empty list with New list.</p>
        </div>
      ) : (
        <section aria-label="Lists" className="overflow-hidden rounded-xl border border-line bg-white">
          {chosen.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 border-b border-[#cfe5d7] bg-[#f2f8f4] px-4 py-2.5 text-sm" role="region" aria-label="Selected lists">
              <span className="font-semibold">{chosen.length} selected</span>
              <Button size="sm" variant="secondary" onClick={() => (setErr(null), setDeleting(chosen))}>
                <Icon icon={Trash2} />
                Delete
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setSelected(new Set())}>
                Clear
              </Button>
            </div>
          )}
          {shown.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm">
              <p className="font-semibold">No lists match</p>
              <p className="mt-1 text-muted">Try another name or type.</p>
            </div>
          ) : view === "grid" ? (
            <div className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3">{rows.map((l) => card(l))}</div>
          ) : (
            <>
              <div className="sm:hidden">{rows.map((l) => card(l, true))}</div>
              <div className="hidden overflow-x-auto sm:block">
                <table className="w-full border-collapse text-[14.5px]">
                  <caption className="sr-only">Lists in this workspace</caption>
                  <thead>
                    <tr className="border-b border-line bg-[#fafbfa] text-start text-[13px] text-[#3c4340]">
                      <th scope="col" className="w-12 px-4 py-3 text-start">
                        <Box checked={allOnPage ? true : someOnPage ? "mixed" : false} disabled={pickable.length === 0} label="Select all lists on this page" onChange={(v) => setSelected((s) => { const n = new Set(s); for (const l of pickable) { if (v) n.add(l.id); else n.delete(l.id); } return n; })} />
                      </th>
                      <th scope="col" className="px-3 py-3 text-start font-semibold">Name</th>
                      <th scope="col" className="px-3 py-3 text-start font-semibold">Type</th>
                      <th scope="col" className="px-3 py-3 text-end font-semibold">Records</th>
                      <th scope="col" className="px-3 py-3 text-start font-semibold">Shared with</th>
                      <th scope="col" className="hidden px-3 py-3 text-start font-semibold lg:table-cell">Updated</th>
                      <th scope="col" className="w-14 px-3 py-3">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((l) => (
                      <tr key={l.id} className="border-b border-line last:border-b-0 hover:bg-[#fafcfb]">
                        <td className="px-4 py-3">
                          <Box checked={selected.has(l.id)} disabled={!l.canManage} label={`Select ${l.name}`} onChange={(v) => toggle(l.id, v)} />
                        </td>
                        <td className="max-w-[340px] px-3 py-3">{title(l)}</td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <TypeBadge kind={l.kind} />
                        </td>
                        <td className="px-3 py-3 text-end tabular-nums">{l.items.toLocaleString("en-US")}</td>
                        <td className="whitespace-nowrap px-3 py-3">
                          <Who l={l} />
                        </td>
                        <td className="hidden whitespace-nowrap px-3 py-3 text-muted lg:table-cell">{fmtTime(l.updatedAt)}</td>
                        <td className="px-3 py-2 text-end">{actions(l)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {shown.length > 0 && (
            <nav aria-label="Pagination" className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3 text-sm">
              <span>
                Showing <b className="font-semibold">{(at * PAGE + 1).toLocaleString("en-US")}–{(at * PAGE + rows.length).toLocaleString("en-US")}</b> of <b className="font-semibold">{shown.length.toLocaleString("en-US")}</b> {shown.length === 1 ? "list" : "lists"}
              </span>
              {pages > 1 && (
                <div className="ms-auto flex items-center gap-1.5">
                  <button type="button" aria-label="Previous page" disabled={at === 0} onClick={() => setPage(at - 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-line disabled:opacity-40">
                    <Icon icon={ChevronLeft} />
                  </button>
                  {Array.from({ length: pages }, (_, i) => (
                    <button key={i} type="button" aria-label={`Page ${i + 1}`} aria-current={i === at ? "page" : undefined} onClick={() => setPage(i)} className={cx("grid h-9 min-w-9 place-items-center rounded-lg border px-2 font-semibold", i === at ? "border-brand-green bg-brand-green text-white" : "border-line hover:border-line-strong")}>
                      {i + 1}
                    </button>
                  ))}
                  <button type="button" aria-label="Next page" disabled={at >= pages - 1} onClick={() => setPage(at + 1)} className="grid h-9 w-9 place-items-center rounded-lg border border-line disabled:opacity-40">
                    <Icon icon={ChevronRight} />
                  </button>
                </div>
              )}
            </nav>
          )}
        </section>
      )}

      <Dialog
        open={renaming !== null}
        title="Rename list"
        onClose={() => setRenaming(null)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenaming(null)}>
              Cancel
            </Button>
            <Button busy={busy} disabled={!newName.trim()} onClick={() => void rename()}>
              Save name
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="List name">
            <Input value={newName} maxLength={80} onChange={(e) => setNewName(e.target.value)} />
          </Field>
          {err && <Notice tone="error">{err}</Notice>}
        </div>
      </Dialog>
      <ConfirmDialog
        open={deleting !== null}
        title={deleting?.length === 1 ? `Delete "${deleting[0].name}"?` : `Delete ${deleting?.length ?? 0} lists?`}
        confirmLabel={deleting?.length === 1 ? "Delete list" : "Delete lists"}
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void remove()}
      >
        <p>{deleting?.length === 1 ? "The list disappears" : "These lists disappear"} for everyone who can see {deleting?.length === 1 ? "it" : "them"}. The records themselves aren&rsquo;t affected.</p>
        {err && <Notice tone="error">{err}</Notice>}
      </ConfirmDialog>
    </div>
  );
}
