import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { noCategoryWords } from "./category-words";
import { handleSearch, type SearchCtx } from "./handler";
import { flagsOf, termsOf, upsertStatements, versionBump } from "./local-index";
import { resetProtection } from "./protect";
import { opKey, parseOp } from "./request";

async function db() {
  const d = createTestDb("local");
  const at = "2026-12-15T00:00:00Z";
  for (let i = 0; i < 30; i++) {
    const id = `loc_${i}`;
    await d.prepare("INSERT INTO locations (id, origin_source_id, origin_record_key, name, name_normalized, emirate_code, publish_status, batch_id, rule_version, created_at, updated_at) VALUES (?, 's', ?, ?, ?, 'AE-DU', 'published', 'b', 1, ?, ?)").bind(id, id, `Gym ${i}`, `gym ${i}`, at, at).run();
    await d.batch([...(await upsertStatements(d, { locationId: id, name: `Gym ${i}`, emirateCode: "AE-DU", placeId: null, primaryNodeId: "gym", nodeIds: ["gym"], flags: flagsOf(["phone"]), businessStatus: "operational", terms: termsOf(`Gym ${i}`) }, at)), versionBump(d)]);
  }
  return d;
}
const ctx = (d: Db, over: Partial<SearchCtx> = {}): SearchCtx => ({ db: d, guard: async () => new Set(), categoryWords: noCategoryWords, protection: { sleep: async () => undefined }, userId: "u", workspaceId: "w", ...over });
beforeEach(() => resetProtection());

describe("search handler", () => {
  it("answers results, counts and profiles with server timing", async () => {
    const d = await db();
    const r = await handleSearch({ op: "results", query: { emirates: { in: ["AE-DU"] }, limit: 10 } }, ctx(d));
    expect(r.ok).toBe(true);
    const body = (await r.response.json()) as { data: { items: unknown[]; nextCursor: string } };
    expect(body.data.items).toHaveLength(10);
    expect(r.response.headers.get("Server-Timing")).toMatch(/total;dur=\d+/);
    expect(r.timing.queries).toBeGreaterThan(0);
    const c = await handleSearch({ op: "counts", query: {}, facets: ["emirate"] }, ctx(d));
    expect(((await c.response.json()) as { data: { total: { value: number } } }).data.total.value).toBe(30);
    const p = await handleSearch({ op: "profile", id: "loc_3" }, ctx(d));
    expect(((await p.response.json()) as { data: { name: string } }).data.name).toBe("Gym 3");
  });

  it("turns bad input and failures into friendly answers without internal details", async () => {
    const d = await db();
    for (const bad of [null, { op: "drop" }, { op: "results", query: { emirates: "AE-DU" } }, { op: "results", query: { flags: { all: ["fax"] } } }, { op: "counts", facets: ["secret"] }, { op: "results", query: { cursor: "x" } }]) {
      const r = await handleSearch(bad, ctx(d));
      expect(r.response.status, JSON.stringify(bad)).toBe(400);
    }
    const broken: Db = { prepare: () => ({ bind: () => broken.prepare(""), all: async () => Promise.reject(new Error("SQLITE_ERROR: no such table: secret")), first: async () => null, run: async () => ({ meta: {} }) }), batch: async () => [] };
    const r = await handleSearch({ op: "results", query: {} }, ctx(broken));
    expect(r.response.status).toBe(503);
    expect(await r.response.text()).not.toMatch(/SQLITE|secret/);
    const overloaded: Db = { prepare: () => ({ bind: () => overloaded.prepare(""), all: async () => Promise.reject(new Error("D1_ERROR: D1 DB is overloaded. Too many requests queued.")), first: async () => null, run: async () => ({ meta: {} }) }), batch: async () => [] };
    const o = await handleSearch({ op: "results", query: {} }, ctx(overloaded));
    expect(o.response.status).toBe(503);
    expect(o.response.headers.get("Retry-After")).toBeTruthy();
    expect(((await o.response.json()) as { error: string }).error).toBe("busy");
  });

  it("gives the same operation the same key whatever the order of values", () => {
    const a = opKey(parseOp({ op: "results", query: { emirates: { in: ["AE-SH", "AE-DU"] }, text: " gym " } }));
    const b = opKey(parseOp({ op: "results", query: { text: "gym", emirates: { in: ["AE-DU", "AE-SH"] } } }));
    expect(a).toBe(b);
    expect(opKey(parseOp({ op: "counts", query: { cursor: "abc" }, facets: ["emirate"] }))).not.toContain("abc"); // counts ignore paging
  });
});
