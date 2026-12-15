import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { matcherFromNodes, taxonomyMatcher } from "./category-words";

describe("category words", () => {
  it("match word starts and include every sub-category of a matched industry", async () => {
    const m = matcherFromNodes([
      { id: "health", parent_id: null, words: ["health", "fitness"] },
      { id: "gym", parent_id: "health", words: ["gyms"] },
      { id: "yoga", parent_id: "health", words: ["yoga", "studios"] },
      { id: "food", parent_id: null, words: ["food"] },
    ]);
    expect((await m("fit")).sort()).toEqual(["gym", "health", "yoga"]);
    expect(await m("gym")).toEqual(["gym"]);
    expect(await m("x")).toEqual([]); // one letter matches nothing
    expect(await m("pizza")).toEqual([]);
  });

  it("read English, Arabic and alias names of active categories from the core DB", async () => {
    const core = createTestDb("core");
    const at = "2026-12-15T00:00:00Z";
    const node = (id: string, parent: string | null, kind: string, en: string, ar: string | null, status = "active") =>
      core.prepare("INSERT INTO taxonomy_nodes (id, parent_id, kind, name_en, name_ar, slug, status, merged_into, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'a', ?, 'a')").bind(id, parent, kind, en, ar, id, status, status === "merged" ? "ind" : null, at, at).run();
    await node("ind", null, "industry", "Health and wellness", null);
    await node("gyms", "ind", "category", "Gyms and fitness centres", "صالات رياضية");
    await node("old", "ind", "category", "Old gyms", null, "inactive");
    await core.prepare("INSERT INTO taxonomy_aliases (id, node_id, alias, alias_normalized, created_at, created_by) VALUES ('a1', 'gyms', 'Health club', 'health club', ?, 'a')").bind(at).run();
    const all = taxonomyMatcher(core);
    const mine = new Set(["ind", "gyms", "old"]); // the core DB ships with seeded categories too
    const m = async (w: string) => (await all(w)).filter((id) => mine.has(id));
    expect(await m("gym")).toEqual(["gyms"]);
    expect(await m("صالات")).toEqual(["gyms"]);
    expect(await m("club")).toEqual(["gyms"]);
    expect((await m("well")).sort()).toEqual(["gyms", "ind"]);
  });
});
