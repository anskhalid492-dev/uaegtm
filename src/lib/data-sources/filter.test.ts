import { describe, expect, it } from "vitest";
import { filterSources, parseSourceFilter, publicationBlockers } from "./filter";
import type { DataSource } from "./model";

const base: DataSource = {
  id: "s1", dataKind: "synthetic", name: "Fitness file", product: "local", description: null, owner: "Ops team", collectionMethod: "Own research",
  collectedOn: null, usagePermission: "pending", usageNotes: null, publishAllowed: false, refreshCadence: "ad_hoc", status: "active",
  version: 1, createdAt: "", createdBy: "", updatedAt: "", updatedBy: "",
};
const rows: DataSource[] = [
  base,
  { ...base, id: "s2", name: "B2B master", product: "b2b", usagePermission: "approved", publishAllowed: true, refreshCadence: "monthly", dataKind: "real" },
  { ...base, id: "s3", name: "Old list", usagePermission: "restricted", status: "archived" },
];

describe("data source filters", () => {
  it("ignores unknown values", () => {
    expect(parseSourceFilter({ usage: "nope", product: "b2b", q: "  x ", publish: "maybe" })).toEqual({ q: "x", product: "b2b", usage: "", publish: "", status: "", cadence: "", kind: "" });
  });
  it("filters by each field, combined", () => {
    const ids = (f: Parameters<typeof filterSources>[1]) => filterSources(rows, f).map((s) => s.id);
    expect(ids({})).toEqual(["s1", "s2", "s3"]);
    expect(ids({ usage: "pending" })).toEqual(["s1"]);
    expect(ids({ publish: "allowed" })).toEqual(["s2"]);
    expect(ids({ publish: "blocked", status: "active" })).toEqual(["s1"]);
    expect(ids({ product: "local", cadence: "ad_hoc" })).toEqual(["s1", "s3"]);
    expect(ids({ kind: "real" })).toEqual(["s2"]);
    expect(ids({ q: "ops" })).toEqual(["s1", "s2", "s3"]);
    expect(ids({ q: "master" })).toEqual(["s2"]);
  });
  it("explains what blocks publication", () => {
    expect(publicationBlockers(rows[0])).toEqual(["Usage permission is still pending review."]);
    expect(publicationBlockers(rows[1])).toEqual([]);
    expect(publicationBlockers({ ...rows[1], publishAllowed: false })).toEqual(["Usage is approved, but publishing is switched off."]);
    expect(publicationBlockers(rows[2])).toEqual(["The source is archived.", "Usage is restricted: records from this source can't be published."]);
  });
});
