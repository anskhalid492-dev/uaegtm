// Phase 3.0: geography, taxonomy, column classes and dataset checks. Synthetic data only, shaped
// like the UAE Fitness Centers source (same column names, Excel damage, compound area values).
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { suggestClass } from "@/lib/reference/classify";
import { addAlias, buildGeoIndex, importPlaces, matchPlace, savePlace } from "@/lib/reference/geography";
import { addNodeAlias, nodeHistory } from "@/lib/reference/taxonomy";
import { buildCategoryIndex, listNodes, mergeNode, saveNode, setMapping } from "@/lib/reference/taxonomy";
import { listDatasets } from "./overview";
import { listReview, resolveItem, runChecks } from "./review";

const admin = { email: "test-admin@example.com" };

const CSV = [
  "Name,Neighborhood,State,Phone,International Phone,Website,Domain,Email 1,Category,All Categories,Place ID,Owner Name,Average Rating",
  "Iron Gym,Al Souq Al Kabeer - Al Fahidi,Dubai,+971 50 111 1111,9.71501E+11,https://irongym.example,irongym.example,info@irongym.example,Gym,Gym | Boxing gym,ChIJtest0000000000000001,Iron Gym LLC,4.5",
  "Iron Gym Karama,Al Karama,Dubai,+971 50 222 2222,9.71502E+11,https://irongym.example/karama,irongym.example,,Gym,Gym,ChIJtest0000000000000002,Iron Gym LLC,4.7",
  "Zen Clinic,Mankhool,Dubai,+971 4 333 3333,97143333333,,,,Medical Center,Medical Center | Business center,ChIJtest0000000000000003,Zen Clinic,4.0",
  "Flow Yoga,بر دبي,Dubai,+971 50 444 4444,9.71504E+11,https://flow.example,flow.example,,Yoga studio,Yoga studio,ChIJtest0000000000000004,Flow,4.9",
  "",
].join("\n");

describe("geography", () => {
  let core: ReturnType<typeof createTestDb>;
  beforeEach(() => {
    core = createTestDb("core");
  });

  it("imports a licensed reference list once, updates on re-import, and matches compound and Arabic values", async () => {
    const r = await importPlaces(core, { source: { name: "Synthetic community list", licence: "Test only" }, emirateCode: "AE-DU", kind: "area", rows: [{ nameEn: "Al Fahidi", code: "311" }, { nameEn: "Al Karama", nameAr: "الكرامة", code: "318" }, { nameEn: "Mankhool" }, { nameEn: "al fahidi" }] }, admin);
    expect(r).toMatchObject({ ok: true, created: 3, updated: 0, skipped: [{ row: 4, reason: "Same name twice in the file" }] });
    const again = await importPlaces(core, { source: { name: "Synthetic list v2", licence: "Test only" }, emirateCode: "AE-DU", kind: "area", rows: [{ nameEn: "Al Fahidi Historical", code: "311" }] }, admin);
    expect(again).toMatchObject({ ok: true, created: 0, updated: 1 });
    expect(await importPlaces(core, { source: { name: "x", licence: "" }, emirateCode: "AE-DU", kind: "area", rows: [{ nameEn: "A" }] }, admin)).toMatchObject({ ok: false });
    const idx = await buildGeoIndex(core);
    expect(matchPlace(idx, "Al Souq Al Kabeer - Al Fahidi Historical", "AE-DU")).toMatchObject({ status: "matched", via: "part" });
    expect(matchPlace(idx, "الكرامة", "AE-DU")).toMatchObject({ status: "matched", via: "name" });
    expect(matchPlace(idx, "Al Karama", "AE-SH")).toMatchObject({ status: "unknown" }); // wrong emirate
    expect(matchPlace(idx, "بر دبي", "AE-DU")).toMatchObject({ status: "unknown" });
  });

  it("validates places: names, emirate, coordinates inside the UAE, parent in the same emirate, no cycles", async () => {
    expect(await savePlace(core, { emirateCode: "AE-XX", kind: "area", nameEn: "X" }, admin)).toMatchObject({ ok: false });
    expect(await savePlace(core, { emirateCode: "AE-DU", kind: "area", nameEn: "X", lat: 48.8, lng: 2.3 }, admin)).toMatchObject({ ok: false });
    expect(await savePlace(core, { emirateCode: "AE-DU", kind: "area", nameEn: "X", nameAr: "not arabic" }, admin)).toMatchObject({ ok: false });
    const city = (await savePlace(core, { emirateCode: "AE-AZ", kind: "city", nameEn: "Al Ain" }, admin)) as { id: string };
    expect(await savePlace(core, { emirateCode: "AE-DU", kind: "area", nameEn: "Y", parentId: city.id }, admin)).toMatchObject({ ok: false, error: expect.stringContaining("same emirate") });
    const area = (await savePlace(core, { emirateCode: "AE-AZ", kind: "area", nameEn: "Al Jimi", parentId: city.id }, admin)) as { id: string };
    expect(await savePlace(core, { id: city.id, version: 0, emirateCode: "AE-AZ", kind: "city", nameEn: "Al Ain", parentId: area.id }, admin)).toMatchObject({ ok: false, error: expect.stringContaining("itself") });
    expect(await savePlace(core, { emirateCode: "AE-AZ", kind: "city", nameEn: "AL AIN" }, admin)).toMatchObject({ ok: false, status: 409 });
    expect(await addAlias(core, area.id, "Jimi", admin)).toEqual({ ok: true });
    expect(matchPlace(await buildGeoIndex(core), "jimi", "AE-AZ")).toMatchObject({ status: "matched" });
  });
});

describe("Phase 3.1 reference additions", () => {
  it("imports places with parents, reports cross-type duplicates, and suggests close names without assigning them", async () => {
    const core = createTestDb("core");
    await savePlace(core, { emirateCode: "AE-AZ", kind: "city", nameEn: "Al Ain" }, admin);
    const r = await importPlaces(core, {
      source: { name: "Synthetic districts", licence: "Test only" }, emirateCode: "AE-AZ", kind: "district", parentKind: "municipality",
      rows: [{ nameEn: "Al Jimi", parentEn: "Al Ain Municipality" }, { nameEn: "Al Ain", parentEn: "Al Ain Municipality" }, { nameEn: "Khalifa City", parentEn: "Abu Dhabi Municipality", parentAr: "بلدية أبوظبي" }],
    }, admin);
    expect(r).toMatchObject({ ok: true, created: 3, parentsCreated: 2, possibleDuplicates: ["Al Ain ↔ Al Ain (city)"] });
    const parent = core.raw.prepare("SELECT p.name_en AS parent FROM geo_places c JOIN geo_places p ON p.id = c.parent_id WHERE c.name_en = 'Khalifa City'").get();
    expect(parent).toEqual({ parent: "Abu Dhabi Municipality" });
    const idx = await buildGeoIndex(core);
    const m = matchPlace(idx, "Khalifah City", "AE-AZ");
    expect(m.status).toBe("unknown"); // never assigned automatically
    if (m.status === "unknown") expect(m.suggestions[0]).toMatchObject({ place: { name: "Khalifa City" } });
    expect(await importPlaces(core, { source: { name: "x", licence: "Test" }, emirateCode: "AE-AZ", kind: "district", parentKind: "district", rows: [{ nameEn: "A" }] }, admin)).toMatchObject({ ok: false });
  });

  it("keeps category history (database triggers) and aliases", async () => {
    const core = createTestDb("core");
    await saveNode(core, { id: "cat-yoga", version: 0, parentId: "ind-fitness", nameEn: "Yoga and pilates" }, admin);
    const h = await nodeHistory(core, "cat-yoga");
    expect(h.map((x) => [x.action, x.nameEn])).toEqual([["changed", "Yoga and pilates"], ["created", "Yoga"]]);
    expect(await addNodeAlias(core, "cat-yoga", "Pilates studio", admin)).toEqual({ ok: true });
    await expect(core.prepare("DELETE FROM taxonomy_history").run()).rejects.toThrow(/append_only/);
  });
});

describe("taxonomy", () => {
  it("seeds the founder's industries; merging moves mappings and children and follows merges", async () => {
    const core = createTestDb("core");
    const nodes = await listNodes(core);
    expect(nodes.filter((n) => n.kind === "industry")).toHaveLength(15);
    const idx = await buildCategoryIndex(core);
    expect(idx.get("gym")).toEqual({ action: "map", nodeId: "cat-gyms" });
    expect(idx.get("medical center")).toEqual({ action: "map", nodeId: "cat-medical-centers" }); // P3-D11
    expect(idx.get("business center")).toBeUndefined(); // still for review (P3-D11 pending choice)
    const sub = (await saveNode(core, { parentId: "cat-yoga", nameEn: "Hot yoga" }, admin)) as { id: string };
    expect(await mergeNode(core, "cat-yoga", "cat-group-fitness", admin)).toEqual({ ok: true });
    const after = await buildCategoryIndex(core);
    expect(after.get("yoga studio")).toEqual({ action: "map", nodeId: "cat-group-fitness" });
    expect((await listNodes(core)).find((n) => n.id === sub.id)?.parentId).toBe("cat-group-fitness");
    expect(await mergeNode(core, "cat-group-fitness", sub.id, admin)).toMatchObject({ ok: false }); // into its own child
    expect(await mergeNode(core, "ind-retail", "cat-gyms", admin)).toMatchObject({ ok: false }); // industry into category
    expect(await saveNode(core, { id: "ind-retail", version: 0, parentId: "ind-fitness", nameEn: "Retail" }, admin)).toMatchObject({ ok: false });
    expect(await setMapping(core, "Hot Yoga Studio", sub.id, admin)).toEqual({ ok: true });
  });
});

describe("column classification", () => {
  it("suggests personal and licence classes from headers", () => {
    expect(suggestClass("Owner Name", null, "pending")).toMatchObject({ privacy: "possibly_personal", licence: "uncertain" });
    expect(suggestClass("Email 1", "business.email", "approved")).toMatchObject({ privacy: "possibly_personal", licence: "permitted" });
    expect(suggestClass("Place ID", "business.place_id", "approved")).toMatchObject({ privacy: "none", licence: "uncertain" });
    expect(suggestClass("First Name", "person.first_name", "approved").privacy).toBe("personal");
    expect(suggestClass("Neighborhood", "business.area", "approved")).toMatchObject({ privacy: "none", licence: "permitted" });
  });
});

describe("dataset checks and review queue", () => {
  it("every record ends up mapped or in review; nothing personal is stored in review items", async () => {
    const { core, intake, sourceId } = await importCsvForTest(CSV);
    await importPlaces(core, { source: { name: "Synthetic", licence: "Test only" }, emirateCode: "AE-DU", kind: "area", rows: [{ nameEn: "Al Fahidi" }, { nameEn: "Al Karama" }, { nameEn: "Mankhool" }] }, admin);
    const r = await runChecks(core, intake, sourceId, admin);
    if (!r.ok) throw new Error(r.error);
    expect(r.summary).toMatchObject({ records: 4, geography: { matched: 3, review: 1 }, category: { matched: 4, review: 0 } });
    const items = await listReview(core, { sourceId, status: "open" });
    const kinds = (k: string) => items.filter((i) => i.kind === k);
    expect(kinds("unknown_geography").map((i) => i.value)).toEqual(["بر دبي"]);
    expect(kinds("unmapped_category").map((i) => i.value).sort()).toEqual(["Business center"]);
    expect(kinds("damaged_value")).toMatchObject([{ field: "International Phone", detail: { count: 3 } }]);
    expect(kinds("branch_candidate")).toHaveLength(1); // shared website domain
    expect(kinds("branch_candidate")[0].detail).toMatchObject({ signal: "shared website domain" });
    expect(kinds("personal_field").map((i) => i.field).sort()).toEqual(["Email 1", "International Phone", "Owner Name", "Phone"]);
    expect(kinds("restricted_field").length).toBeGreaterThan(0);
    // No phone number or email appears anywhere in the review data.
    const dump = JSON.stringify(core.raw.prepare("SELECT * FROM review_items").all()) + JSON.stringify(core.raw.prepare("SELECT * FROM dataset_checks").all());
    for (const secret of ["111 1111", "+971501111111", "971501111111", "info@irongym", "4444444"]) expect(dump).not.toContain(secret);

    // Resolving the cause closes every item with that value; re-running confirms it.
    const geoItem = kinds("unknown_geography")[0];
    const burDubai = (await savePlace(core, { emirateCode: "AE-DU", kind: "district", nameEn: "Bur Dubai" }, admin)) as { id: string };
    expect(await resolveItem(core, { action: "map_place", id: geoItem.id, placeId: burDubai.id }, admin)).toMatchObject({ ok: true, closed: 1 });
    const term = kinds("unmapped_category").find((i) => i.recordKey === "" && i.value === "Business center")!;
    expect(await resolveItem(core, { action: "map_category", id: term.id, nodeId: null }, admin)).toMatchObject({ ok: true }); // ignore term
    expect(await resolveItem(core, { action: "close", id: kinds("branch_candidate")[0].id, status: "resolved", note: "" }, admin)).toMatchObject({ ok: false });
    const again = await runChecks(core, intake, sourceId, admin);
    if (!again.ok) throw new Error();
    expect(again.summary.geography).toEqual({ matched: 4, review: 0 });
    const ds = await listDatasets(core, () => intake);
    expect(ds[0]).toMatchObject({ staged: 4, name: "Test businesses" });
    expect(ds[0].readiness).toContain("Usage permission not approved");
  });
});
