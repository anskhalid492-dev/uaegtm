import { describe, expect, it } from "vitest";
import { ownersOf, tabCounts, visibleItems, type Filters, type SavedItem } from "./saved-model";

const NOW = Date.parse("2026-12-19T12:00:00Z");
const it_ = (o: Partial<SavedItem> & Pick<SavedItem, "id" | "name">): SavedItem => ({
  key: `${o.resource ?? "list"}:${o.id}`,
  resource: "list",
  kind: "people",
  summary: "",
  records: 0,
  ownerId: "me",
  ownerName: "Me",
  mine: true,
  shared: false,
  system: false,
  canManage: true,
  updatedAt: "2026-12-18T00:00:00Z",
  href: "#",
  ...o,
});
const items = [
  it_({ id: "a", name: "Dubai CEOs", records: 12 }),
  it_({ id: "b", name: "Fintech firms", kind: "companies", shared: true, records: 40, updatedAt: "2026-12-01T00:00:00Z" }),
  it_({ id: "c", name: "Banking search", resource: "search", kind: "companies", summary: "Industry: Banking · Emirate: Dubai", records: null, shared: true, mine: false, ownerId: "ali", ownerName: "Ali", canManage: false }),
  it_({ id: "d", name: "Clinics", kind: "businesses", shared: true, mine: false, ownerId: "sara", ownerName: "Sara", updatedAt: "2026-09-01T00:00:00Z", records: 3 }),
];
const base: Filters = { tab: "all", query: "", kind: "all", resource: "all", owner: "all", updated: "any", sort: "updated_desc" };
const ids = (f: Partial<Filters>) => visibleItems(items, { ...base, ...f }, NOW).map((i) => i.id);

describe("saved lists model", () => {
  it("counts the tabs from the items themselves", () => {
    expect(tabCounts(items)).toEqual({ all: 4, mine: 2, shared: 2 });
  });
  it("tabs: mine includes my shared lists; shared with me is other people's shared items", () => {
    expect(ids({ tab: "mine" })).toEqual(["a", "b"]);
    expect(ids({ tab: "shared" })).toEqual(["c", "d"]);
  });
  it("filters by type, resource, owner, last updated, and name or criteria", () => {
    expect(ids({ kind: "companies" })).toEqual(["c", "b"]);
    expect(ids({ resource: "search" })).toEqual(["c"]);
    expect(ids({ owner: "sara" })).toEqual(["d"]);
    expect(ids({ updated: "30" })).toEqual(["a", "c", "b"]);
    expect(ids({ updated: "7" })).toEqual(["a", "c"]);
    expect(ids({ query: " dubai " })).toEqual(["a", "c"]);
  });
  it("sorts; searches have no record count and sort last by records", () => {
    expect(ids({ sort: "name_asc" })).toEqual(["c", "d", "a", "b"]);
    expect(ids({ sort: "records_desc" })).toEqual(["b", "a", "d", "c"]);
  });
  it("lists owners with you first", () => {
    expect(ownersOf(items)).toEqual([{ id: "me", name: "You" }, { id: "ali", name: "Ali" }, { id: "sara", name: "Sara" }]);
  });
});
