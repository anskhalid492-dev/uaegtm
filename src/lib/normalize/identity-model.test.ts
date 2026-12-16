// Identity model changes (founder approval 2026-12-16; ADR-0009 §6), synthetic data only:
// standalone businesses without organisation records, organisations on demand (chain, B2B link),
// compact source keys, no repeated first-source link; with source attribution, additional sources,
// corrections, removals and re-runs still correct.
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { ensureOrganization } from "@/lib/identity/organizations";
import { decideGroup, listGroups, undoGroup } from "@/lib/identity/review";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { applySuppression } from "@/lib/privacy/suppression";
import { sourceKey } from "@/lib/sources/key";
import { normalizeChunk, startNormalize, type NormalizeDeps } from "./batch";
import { memoryHistory } from "./history.testutil";
import { correctField, getLocation } from "./records";

const admin = { email: "reviewer@example.com" };
const n = async (db: Db, sql: string, ...a: unknown[]) =>
  (await db
    .prepare(sql)
    .bind(...a)
    .first<{ n: number }>())!.n;

async function run(
  csv: string,
  existing?: {
    core: ReturnType<typeof createTestDb>;
    local: Db;
    identity: Db;
    history?: ReturnType<typeof memoryHistory>;
  },
  name?: string,
) {
  const imp = await importCsvForTest(csv, {
    name: name ?? "Synthetic A",
    core: existing?.core,
    intake: existing?.local,
  });
  const identity = existing?.identity ?? createTestDb("identity");
  const deps: NormalizeDeps & { history: ReturnType<typeof memoryHistory> } = {
    core: imp.core,
    local: imp.intake,
    identity,
    contactKeys: await testContactKeys(),
    privacy: imp.privacy,
    history: existing?.history ?? memoryHistory(),
    actor: "t",
  };
  const s = await startNormalize(deps, imp.jobId, "t");
  if (!s.ok) throw new Error(s.error);
  for (let i = 0; i < 50; i++)
    if ((await normalizeChunk(deps, s.batchId)).done) break;
  return {
    ...deps,
    imp,
    batchId: s.batchId,
    d: { identity, local: imp.intake, core: imp.core },
    rerun: async () => {
      await imp.intake
        .prepare(
          "UPDATE normalize_batches SET status = 'running', next_staged_id = 0 WHERE batch_id = ?",
        )
        .bind(s.batchId)
        .run();
      for (let i = 0; i < 50; i++)
        if ((await normalizeChunk(deps, s.batchId)).done) break;
    },
  };
}
const CHAIN = [
  "Name,Category,Emirate,Area,Phone,Place ID,Latitude,Longitude",
  "Gym One,Gym,Dubai,Al Barsha,+97145550401,SYN-41,25.10,55.20",
  "Gym One,Gym,Dubai,Deira,+97145550402,SYN-42,25.27,55.32",
  "Quiet Studio,Gym,Sharjah,Al Nahda,+97165550403,SYN-43,25.30,55.37",
].join("\n");
const byName = async (local: Db, name: string) =>
  (
    await local
      .prepare(
        "SELECT id, organization_id, origin_source_id, origin_record_key FROM locations WHERE name = ? ORDER BY id",
      )
      .bind(name)
      .all<{
        id: string;
        organization_id: string | null;
        origin_source_id: string;
        origin_record_key: string;
      }>()
  ).results;

describe("identity model", () => {
  it("standalone businesses have no organisation until they join a chain; undo keeps ids stable", async () => {
    const r = await run(CHAIN);
    const before = await r.d.local
      .prepare("SELECT id FROM locations ORDER BY id")
      .all<{ id: string }>();
    expect(await n(r.identity, "SELECT COUNT(*) AS n FROM organizations")).toBe(
      0,
    );
    const [g] = await listGroups(r.identity, r.d.local);
    const [a, b] = await byName(r.d.local, "Gym One");
    expect(
      await decideGroup(
        r.d,
        g.id,
        "branch",
        "One chain",
        admin,
        `local:${a.id}`,
      ),
    ).toEqual({ ok: true });
    // The main business got its organisation; the branch points at it; the unrelated one has none.
    const head = (await byName(r.d.local, "Gym One"))[0];
    expect(head.organization_id).toMatch(/^org_/);
    expect(
      await n(
        r.identity,
        "SELECT COUNT(*) AS n FROM org_relationships WHERE parent_id = ? AND child_ref = ? AND valid_to IS NULL",
        head.organization_id,
        `local:${b.id}`,
      ),
    ).toBe(1);
    expect(
      (await byName(r.d.local, "Quiet Studio"))[0].organization_id,
    ).toBeNull();
    expect(await n(r.identity, "SELECT COUNT(*) AS n FROM organizations")).toBe(
      1,
    );
    // Re-normalising never removes the organisation link; undo closes the relationship; ids unchanged.
    await r.rerun();
    expect((await byName(r.d.local, "Gym One"))[0].organization_id).toBe(
      head.organization_id,
    );
    expect(await undoGroup(r.d, g.id, "Not a chain after all", admin)).toEqual({
      ok: true,
    });
    expect(
      await n(
        r.identity,
        "SELECT COUNT(*) AS n FROM org_relationships WHERE valid_to IS NULL",
      ),
    ).toBe(0);
    expect(
      (
        await r.d.local
          .prepare("SELECT id FROM locations ORDER BY id")
          .all<{ id: string }>()
      ).results,
    ).toEqual(before.results);
  });

  it("linking to a B2B company creates the organisation once (idempotent, reuses an existing one)", async () => {
    const r = await run(CHAIN);
    const q = (await byName(r.d.local, "Quiet Studio"))[0];
    const first = await ensureOrganization(r.d, q.id);
    expect(await ensureOrganization(r.d, q.id)).toBe(first); // repeated call: same organisation
    expect(
      await n(
        r.identity,
        "SELECT COUNT(*) AS n FROM organizations WHERE origin_source_id = ? AND origin_record_key = ?",
        q.origin_source_id,
        q.origin_record_key,
      ),
    ).toBe(1);
    // An interrupted call (organisation written, business not yet pointing at it) is completed.
    const other = (await byName(r.d.local, "Gym One"))[1];
    await ensureOrganization(r.d, other.id);
    await r.d.local
      .prepare("UPDATE locations SET organization_id = NULL WHERE id = ?")
      .bind(other.id)
      .run();
    const again = await ensureOrganization(r.d, other.id);
    expect((await byName(r.d.local, "Gym One"))[1].organization_id).toBe(again);
    expect(await n(r.identity, "SELECT COUNT(*) AS n FROM organizations")).toBe(
      2,
    );
    expect(await ensureOrganization(r.d, "loc_missing")).toBeNull();
  });

  it("an additional source is a link with the compact key; attribution of both sources is kept", async () => {
    const first = await run(CHAIN);
    const second = await run(
      [
        "Name,Category,Emirate,Area,Phone,Place ID",
        "GYM ONE,Gym,Dubai,Al Barsha,+97145559999,SYN-41",
      ].join("\n"),
      {
        core: first.imp.core,
        local: first.d.local,
        identity: first.identity,
        history: first.history,
      },
      "Synthetic B",
    );
    const src2 = (await first.imp.core
      .prepare("SELECT id FROM data_sources WHERE name = 'Synthetic B'")
      .first<{ id: string }>())!.id;
    expect(
      await n(
        first.identity,
        "SELECT COUNT(*) AS n FROM entity_links WHERE method = 'external_id' AND source_id = ?",
        sourceKey(src2),
      ),
    ).toBe(1);
    const gym = (await first.d.local
      .prepare(
        "SELECT l.id FROM locations l JOIN external_ids e ON e.location_id = l.id WHERE e.value = 'SYN-41'",
      )
      .first<{ id: string }>())!;
    const view = (await getLocation(
      first.d.local,
      first.identity,
      gym.id,
      second.history,
    ))!;
    // Field history shows both sources (the new one as an alternative), with source keys mapped back.
    expect(
      new Set(
        view.provenance
          .filter((p) => p.field === "name")
          .map((p) => p.selected),
      ),
    ).toEqual(new Set([0, 1]));
    expect(
      await n(
        first.d.local,
        "SELECT COUNT(DISTINCT source_id) AS n FROM location_provenance WHERE location_id = ?",
        gym.id,
      ),
    ).toBe(2);
  });

  it("removals match a source record registered with the full id or the compact key; corrections survive re-runs", async () => {
    const r = await run(CHAIN);
    const src = (await r.imp.core
      .prepare("SELECT id FROM data_sources WHERE name = 'Synthetic A'")
      .first<{ id: string }>())!.id;
    const [a, b] = await byName(r.d.local, "Gym One");
    await applySuppression(
      r.privacy,
      {
        target: { kind: "source_record", ref: `${src}:${a.origin_record_key}` },
        effect: "suppress",
        basis: "objection",
        reason: "Synthetic, full id",
      },
      "admin",
    );
    await applySuppression(
      r.privacy,
      {
        target: {
          kind: "source_record",
          ref: `${sourceKey(src)}:${b.origin_record_key}`,
        },
        effect: "suppress",
        basis: "objection",
        reason: "Synthetic, compact key",
      },
      "admin",
    );
    const q = (await byName(r.d.local, "Quiet Studio"))[0];
    const v = (await getLocation(r.d.local, r.identity, q.id))!.location
      .version;
    expect(
      await correctField(
        r.d,
        q.id,
        "name",
        "Quiet Studio Nahda",
        "Official name",
        v,
        admin,
      ),
    ).toEqual({ ok: true });
    // A fresh normalisation of the same file: both removed records are skipped, the correction holds.
    await r.d.local
      .prepare("DELETE FROM location_provenance WHERE location_id IN (?, ?)")
      .bind(a.id, b.id)
      .run();
    await r.d.local.prepare("UPDATE locations SET record_hash = NULL").run();
    await r.rerun();
    const counts = JSON.parse(
      (await r.d.local
        .prepare("SELECT counts FROM normalize_batches WHERE batch_id = ?")
        .bind(r.batchId)
        .first<{ counts: string }>())!.counts,
    ) as { suppressedRecords: number };
    expect(counts.suppressedRecords).toBe(2);
    expect(
      (await getLocation(r.d.local, r.identity, q.id))!.location.name,
    ).toBe("Quiet Studio Nahda");
  });
});
