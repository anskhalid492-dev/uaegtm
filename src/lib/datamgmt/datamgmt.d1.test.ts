// Phase 3.0 reference data and review queue on the real Cloudflare D1 engine (local workerd via
// Wrangler), with the same migrations the build applies. Synthetic data only.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import { createSource } from "@/lib/data-sources/repo";
import type { Db } from "@/lib/db/types";
import { importPlaces, savePlace } from "@/lib/reference/geography";
import { buildCategoryIndex, mergeNode, saveNode } from "@/lib/reference/taxonomy";
import { listReview, resolveItem, runChecks } from "./review";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-dm-d1-"));
let identity: Db;
let proxy: Awaited<ReturnType<typeof getPlatformProxy>>;
let core: Db;
let local: Db;
const admin = { email: "test-admin@example.com" };

beforeAll(async () => {
  const cfg = join(dir, "wrangler.json");
  writeFileSync(
    cfg,
    JSON.stringify({
      name: "uaegtm-dm-d1-test",
      compatibility_date: "2026-12-01",
      d1_databases: [
        { binding: "DB", database_name: "dm-core", database_id: "00000000-0000-4000-8000-000000000010", migrations_dir: join(ROOT, "migrations/core") },
        { binding: "LOCAL_DB", database_name: "dm-local", database_id: "00000000-0000-4000-8000-000000000011", migrations_dir: join(ROOT, "migrations/local") },
        { binding: "IDENTITY_DB", database_name: "dm-identity", database_id: "00000000-0000-4000-8000-000000000012", migrations_dir: join(ROOT, "migrations/identity") },
      ],
    }),
  );
  for (const b of ["DB", "LOCAL_DB", "IDENTITY_DB"]) execFileSync("npx", ["wrangler", "d1", "migrations", "apply", b, "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" }, stdio: "pipe" });
  proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  core = (proxy.env as { DB: unknown }).DB as Db;
  local = (proxy.env as { LOCAL_DB: unknown }).LOCAL_DB as Db;
  identity = (proxy.env as { IDENTITY_DB: unknown }).IDENTITY_DB as Db;
});

afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

describe("Phase 3.0 on real D1", () => {
  it("reference data constraints, merge and review queue upserts", async () => {
    expect(await importPlaces(core, { source: { name: "Synthetic", licence: "Test only" }, emirateCode: "AE-DU", kind: "area", rows: [{ nameEn: "Al Karama", nameAr: "الكرامة" }, { nameEn: "Mankhool" }] }, admin)).toMatchObject({ ok: true, created: 2 });
    expect(await savePlace(core, { emirateCode: "AE-DU", kind: "area", nameEn: "AL KARAMA" }, admin)).toMatchObject({ ok: false, status: 409 });
    const sub = (await saveNode(core, { parentId: "cat-yoga", nameEn: "Aerial yoga" }, admin)) as { id: string };
    expect(await mergeNode(core, "cat-yoga", "cat-group-fitness", admin)).toEqual({ ok: true });
    expect((await buildCategoryIndex(core)).get("yoga studio")?.nodeId).toBe("cat-group-fitness");
    expect(sub.id).toBeTruthy();

    const s = await createSource(core, { name: "Synthetic gyms", product: "local", description: null, owner: "Team", collectionMethod: "Test", collectedOn: null, usagePermission: "pending", usageNotes: null, publishAllowed: false, refreshCadence: "one_off", status: "active" }, admin);
    if (!s.ok) throw new Error();
    const at = new Date().toISOString();
    const rec = (n: number, fields: Record<string, unknown>) =>
      local.prepare("INSERT INTO staged_records (source_id, record_key, first_job_id, job_id, file_id, row_number, fields, content_hash, created_at, updated_at) VALUES (?, ?, 'j', 'j', 'f', ?, ?, 'h', ?, ?)").bind(s.source.id, `place:test${n}`, n, JSON.stringify(fields), at, at);
    await local.batch([
      rec(1, { "business.name": "Gym One", "business.emirate": "AE-DU", "business.area": "الكرامة", "business.category": "Gym", "business.domain": "one.example" }),
      rec(2, { "business.name": "Gym One Branch", "business.emirate": "AE-DU", "business.area": "Unknown Place", "business.category": "Gym", "business.domain": "one.example" }),
      rec(3, { "business.name": "Clinic", "business.emirate": "AE-DU", "business.area": "Mankhool", "business.category": "Business center" }),
    ]);
    const r = await runChecks(core, local, s.source.id, admin);
    if (!r.ok) throw new Error(r.error);
    expect(r.summary).toMatchObject({ records: 3, geography: { matched: 2, review: 1 }, category: { matched: 2, review: 1 } });
    const again = await runChecks(core, local, s.source.id, admin); // idempotent upsert
    if (!again.ok) throw new Error();
    const open = await listReview(core, { sourceId: s.source.id, status: "open" });
    expect(open.filter((i) => i.kind === "branch_candidate")).toHaveLength(1);
    const geo = open.find((i) => i.kind === "unknown_geography")!;
    const place = (await savePlace(core, { emirateCode: "AE-DU", kind: "area", nameEn: "Somewhere" }, admin)) as { id: string };
    expect(await resolveItem(core, { action: "map_place", id: geo.id, placeId: place.id }, admin)).toMatchObject({ ok: true, closed: 1 });
    const third = await runChecks(core, local, s.source.id, admin);
    if (!third.ok) throw new Error();
    expect(third.summary.geography).toEqual({ matched: 3, review: 0 });
  });
});

describe("Phase 3.1 identity schema on real D1 (the staging build applies these migrations)", () => {
  it("enforces id prefixes, one row per contact value, real-verification consistency and append-only checks", async () => {
    const at = new Date().toISOString();
    const org = (id: string, key: string) => identity.prepare("INSERT INTO organizations (id, name_en, name_normalized, origin_source_id, origin_record_key, created_at, updated_at) VALUES (?, 'Gym One', 'gym one', 'src', ?, ?, ?)").bind(id, key, at, at);
    await org("org_1", "k1").run();
    await expect(org("bad_1", "k2").run()).rejects.toThrow();
    await expect(org("org_2", "k1").run()).rejects.toThrow(); // same source record: reused, never duplicated
    const cp = (id: string, status: string, verifiedAt: string | null) =>
      identity.prepare("INSERT INTO contact_points (id, kind, dedup_key, dedup_key_version, value_enc, enc_key_version, format_status, verification_status, verified_at, created_at, updated_at) VALUES (?, 'phone', ?, 1, 'enc', 1, 'valid', ?, ?, ?, ?)").bind(id, "a".repeat(64), status, verifiedAt, at, at);
    await expect(cp("cp_x", "deliverable", null).run()).rejects.toThrow(); // verified needs a real check time
    await cp("cp_1", "unverified", null).run();
    await expect(cp("cp_2", "unverified", null).run()).rejects.toThrow(); // same value = same contact point
    await identity.prepare("INSERT INTO verification_events (id, contact_point_id, method, result, checked_at) VALUES ('ve1', 'cp_1', 'test', 'unknown', ?)").bind(at).run();
    await expect(identity.prepare("DELETE FROM verification_events").run()).rejects.toThrow(/append_only/);
  });
});
