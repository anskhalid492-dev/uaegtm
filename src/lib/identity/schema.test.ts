// Phase 3.1 schema guarantees (identity + local databases), enforced by the databases themselves.
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";

const at = "2026-12-14T00:00:00Z";

describe("identity database", () => {
  it("one contact point per value, one organisation per source record, merges keep the row", async () => {
    const db = createTestDb("identity");
    const cp = (id: string, key: string) => db.prepare("INSERT INTO contact_points (id, kind, dedup_key, dedup_key_version, value_enc, enc_key_version, format_status, created_at, updated_at) VALUES (?, 'phone', ?, 1, 'enc', 1, 'valid', ?, ?)").bind(id, key, at, at);
    await cp("cp_1", "a".repeat(64)).run();
    await expect(cp("cp_2", "a".repeat(64)).run()).rejects.toThrow(/UNIQUE/);
    const org = (id: string, key: string) => db.prepare("INSERT INTO organizations (id, name_en, name_normalized, origin_source_id, origin_record_key, created_at, updated_at) VALUES (?, 'Gym', 'gym', 'src', ?, ?, ?)").bind(id, key, at, at);
    await org("org_1", "place:1").run();
    await expect(org("org_2", "place:1").run()).rejects.toThrow(/UNIQUE/); // a retried import can't duplicate
    await org("org_2", "place:2").run();
    await expect(db.prepare("UPDATE organizations SET status = 'merged' WHERE id = 'org_2'").run()).rejects.toThrow(/CHECK/);
    await db.prepare("UPDATE organizations SET status = 'merged', merged_into = 'org_1' WHERE id = 'org_2'").run();
    // Verification can't be claimed without a check date; events are append-only.
    await expect(db.prepare("UPDATE contact_points SET verification_status = 'deliverable' WHERE id = 'cp_1'").run()).rejects.toThrow(/CHECK/);
    await db.prepare("INSERT INTO verification_events (id, contact_point_id, method, result, checked_at) VALUES ('v1', 'cp_1', 'test', 'unknown', ?)").bind(at).run();
    await expect(db.prepare("DELETE FROM verification_events").run()).rejects.toThrow(/append_only/);
    // Match candidates are ordered pairs, decided with a reason.
    await expect(db.prepare("INSERT INTO match_candidates (id, kind, entity_type, a_ref, b_ref, signals, confidence, created_at) VALUES ('m1', 'possible_branch', 'location', 'b', 'a', '[]', 0.5, ?)").bind(at).run()).rejects.toThrow(/CHECK/);
  });
});

describe("local normalised schema", () => {
  it("one primary category per location, one selected value per field, ids of the right kind", async () => {
    const db = createTestDb("local");
    await db.prepare("INSERT INTO locations (id, origin_source_id, origin_record_key, name, name_normalized, batch_id, rule_version, created_at, updated_at) VALUES ('loc_1', 's', 'k', 'Gym', 'gym', 'b', 1, ?, ?)").bind(at, at).run();
    await expect(db.prepare("INSERT INTO locations (id, origin_source_id, origin_record_key, name, name_normalized, batch_id, rule_version, created_at, updated_at) VALUES ('x_2', 's', 'k2', 'Gym', 'gym', 'b', 1, ?, ?)").bind(at, at).run()).rejects.toThrow(/CHECK/);
    await db.prepare("INSERT INTO location_categories (location_id, node_id, is_primary) VALUES ('loc_1', 'cat-gyms', 1)").run();
    await expect(db.prepare("INSERT INTO location_categories (location_id, node_id, is_primary) VALUES ('loc_1', 'cat-yoga', 1)").run()).rejects.toThrow(/UNIQUE/);
    const prov = (src: string, sel: number) => db.prepare("INSERT INTO field_provenance (location_id, field, source_id, job_id, staged_record_id, rule_version, observed_at, licence_class, privacy_class, selected) VALUES ('loc_1', 'name', ?, 'j', 1, 1, ?, 'uncertain', 'none', ?)").bind(src, at, sel);
    await prov("s1", 1).run();
    await expect(prov("s2", 1).run()).rejects.toThrow(/UNIQUE/);
    await prov("s2", 0).run();
    expect((await db.prepare("SELECT publish_status FROM locations WHERE id = 'loc_1'").first())).toEqual({ publish_status: "draft" });
  });
});
