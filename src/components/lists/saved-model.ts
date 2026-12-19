// The Saved lists page's model: lists (selected records) and saved searches (filters that run again)
// are kept as two resources and only shown together. Pure functions, unit-tested.

export type Kind = "people" | "companies" | "businesses";
export type SavedItem = {
  /** "list:<id>" or "search:<id>", unique across both resources. */
  key: string;
  id: string;
  resource: "list" | "search";
  name: string;
  kind: Kind;
  /** Criteria summary for a search; a short description for a list. */
  summary: string;
  /** Records in a list; null for a search (it runs again when opened, so it has no stored count). */
  records: number | null;
  ownerId: string;
  ownerName: string;
  /** The owner has a profile photo (served only to people who share a workspace with them). */
  ownerPhoto?: boolean;
  mine: boolean;
  shared: boolean;
  /** One of the person's own "Saved …" lists (always private, can't be renamed, shared or deleted). */
  system: boolean;
  canManage: boolean;
  updatedAt: string;
  href: string;
};
export type Tab = "all" | "mine" | "shared";
export type Filters = { tab: Tab; query: string; kind: "all" | Kind; resource: "all" | "list" | "search"; owner: "all" | string; updated: "any" | "7" | "30" | "90"; sort: Sort };
export type Sort = "updated_desc" | "updated_asc" | "name_asc" | "name_desc" | "records_desc";

export const inTab = (i: SavedItem, tab: Tab) => tab === "all" || (tab === "mine" ? i.mine : i.shared && !i.mine);

export function tabCounts(items: SavedItem[]): Record<Tab, number> {
  return { all: items.length, mine: items.filter((i) => inTab(i, "mine")).length, shared: items.filter((i) => inTab(i, "shared")).length };
}

const compare: Record<Sort, (a: SavedItem, b: SavedItem) => number> = {
  updated_desc: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
  updated_asc: (a, b) => a.updatedAt.localeCompare(b.updatedAt),
  name_asc: (a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  name_desc: (a, b) => b.name.localeCompare(a.name, "en", { sensitivity: "base" }),
  records_desc: (a, b) => (b.records ?? -1) - (a.records ?? -1),
};

/** What to show for these filters; `now` is passed in so results don't depend on the clock. */
export function visibleItems(items: SavedItem[], f: Filters, now: number): SavedItem[] {
  const q = f.query.trim().toLowerCase();
  const since = f.updated === "any" ? null : new Date(now - Number(f.updated) * 86_400_000).toISOString();
  return items
    .filter(
      (i) =>
        inTab(i, f.tab) &&
        (f.kind === "all" || i.kind === f.kind) &&
        (f.resource === "all" || i.resource === f.resource) &&
        (f.owner === "all" || i.ownerId === f.owner) &&
        (!since || i.updatedAt >= since) &&
        (!q || i.name.toLowerCase().includes(q) || i.summary.toLowerCase().includes(q)),
    )
    .sort((a, b) => compare[f.sort](a, b) || a.key.localeCompare(b.key));
}

/** Owners to offer in the filter: you first, then everyone else by name. */
export function ownersOf(items: SavedItem[]): { id: string; name: string }[] {
  const m = new Map<string, { id: string; name: string; mine: boolean }>();
  for (const i of items) m.set(i.ownerId, { id: i.ownerId, name: i.mine ? "You" : i.ownerName, mine: i.mine });
  return [...m.values()].sort((a, b) => Number(b.mine) - Number(a.mine) || a.name.localeCompare(b.name)).map(({ id, name }) => ({ id, name }));
}
