import { describe, expect, it } from "vitest";
import { visibleLists, type ListCard } from "./lists-browser";

const l = (id: string, name: string, kind: ListCard["kind"], items: number, updatedAt: string): ListCard => ({ id, name, kind, items, updatedAt, shared: true, saved: false, mine: true, canManage: true });
const all = [l("a", "Dubai CEOs", "people", 5, "2026-12-10T00:00:00Z"), l("b", "abu dhabi firms", "companies", 50, "2026-12-12T00:00:00Z"), l("c", "Clinics", "businesses", 9, "2026-12-11T00:00:00Z")];

describe("visibleLists", () => {
  it("filters by type and by name, case-insensitively", () => {
    expect(visibleLists(all, "people", "", "updated_desc").map((x) => x.id)).toEqual(["a"]);
    expect(visibleLists(all, "all", "  DUBAI ", "updated_desc").map((x) => x.id)).toEqual(["a"]);
    expect(visibleLists(all, "companies", "dubai", "updated_desc")).toEqual([]);
  });
  it("sorts by update time, name and record count without changing the input", () => {
    expect(visibleLists(all, "all", "", "updated_desc").map((x) => x.id)).toEqual(["b", "c", "a"]);
    expect(visibleLists(all, "all", "", "updated_asc").map((x) => x.id)).toEqual(["a", "c", "b"]);
    expect(visibleLists(all, "all", "", "name_asc").map((x) => x.id)).toEqual(["b", "c", "a"]);
    expect(visibleLists(all, "all", "", "name_desc").map((x) => x.id)).toEqual(["a", "c", "b"]);
    expect(visibleLists(all, "all", "", "records_desc").map((x) => x.id)).toEqual(["b", "c", "a"]);
    expect(all.map((x) => x.id)).toEqual(["a", "b", "c"]);
  });
});
