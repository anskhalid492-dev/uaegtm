// Upgrading local 0005 and identity 0005 (compact layout, C-50) on the real D1 engine with rows already
// present: every value must survive, in its new place. Synthetic data only.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Db } from "@/lib/db/types";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-upgrade-compact-"));
const cfg = join(dir, "wrangler.json");
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const wrangler = (...a: string[]) => execFileSync("npx", ["wrangler", "d1", ...a, "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env, stdio: "pipe" });
const copy = (set: string, before: string | null) => {
  for (const f of readdirSync(join(ROOT, "migrations", set)).filter((f) => f.endsWith(".sql")).sort()) if (before === null || f < before) copyFileSync(join(ROOT, "migrations", set, f), join(dir, set, f));
};
let proxy: Awaited<ReturnType<typeof getPlatformProxy>> | undefined;
afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

it("compact layout keeps every value when upgrading a database with data", async () => {
  for (const s of ["local", "identity"]) mkdirSync(join(dir, s));
  writeFileSync(cfg, JSON.stringify({ name: "upgrade-compact", compatibility_date: "2026-12-01", d1_databases: [
    { binding: "LOCAL_DB", database_name: "l", database_id: "00000000-0000-4000-8000-000000000041", migrations_dir: join(dir, "local") },
    { binding: "IDENTITY_DB", database_name: "i", database_id: "00000000-0000-4000-8000-000000000042", migrations_dir: join(dir, "identity") },
  ] }));
  copy("local", "0005");
  copy("identity", "0005");
  wrangler("migrations", "apply", "LOCAL_DB");
  wrangler("migrations", "apply", "IDENTITY_DB");
  const at = "2026-12-14T00:00:00Z";
  wrangler("execute", "LOCAL_DB", "--command", [
    `INSERT INTO locations (id, origin_source_id, origin_record_key, name, name_normalized, batch_id, rule_version, created_at, updated_at) VALUES ('loc_a', 's', 'k', 'Gym', 'gym', 'b', 1, '${at}', '${at}'), ('loc_b', '0f1e2d3c-4b5a-4987-8765-43210fedcba9', 'k2', 'Yoga', 'yoga', 'b', 1, '${at}', '${at}')`,
    `INSERT INTO opening_hours (location_id, weekday, opens, closes) VALUES ('loc_a', 1, '06:00', '23:00'), ('loc_a', 2, '06:00', '23:00')`,
    `INSERT INTO social_profiles (location_id, network, url, handle) VALUES ('loc_a', 'instagram', 'https://www.instagram.com/uaegtm.synthetic.gym', 'uaegtm.synthetic.gym')`,
    `INSERT INTO location_categories (location_id, node_id, is_primary) VALUES ('loc_a', 'cat-gyms', 1)`,
    `INSERT INTO external_ids (location_id, system, value) VALUES ('loc_a', 'google_place_id', 'SYN-1')`,
    `INSERT INTO field_provenance (location_id, field, source_id, job_id, staged_record_id, original_column, rule_version, observed_at, value_hash, licence_class, privacy_class, selected) VALUES ('loc_a', 'name', 's', 'j', 1, 'Name', 1, '${at}', 'h1', 'uncertain', 'none', 1), ('loc_a', 'website', 's', 'j', 1, 'Website', 1, '${at}', 'h2', 'uncertain', 'none', 1)`,
  ].join("; "));
  wrangler("execute", "IDENTITY_DB", "--command", [
    `INSERT INTO contact_points (id, kind, dedup_key, dedup_key_version, value_enc, enc_key_version, format_status, created_at, updated_at) VALUES ('cp_1', 'phone', '${"a".repeat(64)}', 1, 'enc', 1, 'valid', '${at}', '${at}')`,
    `INSERT INTO contact_links (id, contact_point_id, owner_type, owner_ref, role, source_id, source_record_key, created_at) VALUES ('cl_1', 'cp_1', 'location', 'local:loc_a', 'main', 's', 'k', '${at}')`,
    `INSERT INTO entity_links (id, entity_type, entity_ref, source_id, source_record_key, method, confidence, reason, decided_by, decided_at) VALUES ('el_1', 'location', 'local:loc_a', 's', 'k', 'created', 1, 'r', 't', '${at}'), ('el_2', 'location', 'local:loc_a', '0f1e2d3c-4b5a-4987-8765-43210fedcba9', 'k9', 'external_id', 0.95, 'r', 't', '${at}')`,
    `INSERT INTO match_candidates (id, kind, entity_type, a_ref, b_ref, signals, confidence, status, decided_by, decided_at, reason, created_at, decision) VALUES ('mc_1', 'possible_branch', 'location', 'local:a', 'local:b', '[]', 0.5, 'accepted', 't', '${at}', 'r', '${at}', 'branch')`,
  ].join("; "));
  copy("local", null);
  copy("identity", null);
  wrangler("migrations", "apply", "LOCAL_DB");
  wrangler("migrations", "apply", "IDENTITY_DB");

  proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  const local = (proxy.env as { LOCAL_DB: unknown }).LOCAL_DB as Db;
  const identity = (proxy.env as { IDENTITY_DB: unknown }).IDENTITY_DB as Db;
  const loc = await local.prepare("SELECT hours, socials FROM locations WHERE id = 'loc_a'").first<{ hours: string; socials: string }>();
  expect(JSON.parse(loc!.hours)).toHaveLength(2);
  expect(JSON.parse(loc!.socials)).toEqual([{ n: "instagram", u: "https://www.instagram.com/uaegtm.synthetic.gym", h: "uaegtm.synthetic.gym" }]);
  const prov = await local.prepare("SELECT selected, fields FROM location_provenance WHERE location_id = 'loc_a'").first<{ selected: number; fields: string }>();
  expect(prov!.selected).toBe(1);
  expect(JSON.parse(prov!.fields)).toMatchObject({ name: { c: "Name", h: "h1", l: "uncertain" }, website: { c: "Website" } });
  expect(await local.prepare("SELECT node_id FROM location_categories").first()).toEqual({ node_id: "cat-gyms" });
  expect(await local.prepare("SELECT location_id FROM external_ids WHERE system = 'google_place_id' AND value = 'SYN-1'").first()).toEqual({ location_id: "loc_a" });
  expect(await identity.prepare("SELECT owner_ref FROM contact_links WHERE contact_point_id = 'cp_1'").first()).toEqual({ owner_ref: "local:loc_a" });
  expect(await identity.prepare("SELECT decision FROM match_candidates WHERE id = 'mc_1'").first()).toEqual({ decision: "branch" });
  // identity 0007: a business's own first source is on the business row, so its "created" link row is
  // removed; a link adding a second source stays, with the compact source key (local 0010 / identity 0007).
  expect(await identity.prepare("SELECT method FROM entity_links WHERE id = 'el_1'").first()).toBeNull();
  expect(await identity.prepare("SELECT method, source_id FROM entity_links WHERE id = 'el_2'").first()).toEqual({ method: "external_id", source_id: "0f1e2d3c" });
  expect(await local.prepare("SELECT origin_source_id FROM locations WHERE id = 'loc_b'").first()).toEqual({ origin_source_id: "0f1e2d3c" });
  expect(await local.prepare("SELECT origin_source_id FROM locations WHERE id = 'loc_a'").first()).toEqual({ origin_source_id: "s" }); // short keys stay as they are
  // The rules still hold after the rebuild.
  await expect(local.prepare(`INSERT INTO location_provenance (location_id, source_id, staged_record_id, job_id, rule_version, observed_at, record_hash, selected, fields, updated_at) VALUES ('loc_a', 's2', 2, 'j', 1, '${at}', 'h', 1, '{}', '${at}')`).run()).rejects.toThrow(/UNIQUE/);
  await expect(identity.prepare(`INSERT INTO contact_links (contact_point_id, owner_type, owner_ref, role, source_id, source_record_key, created_at) VALUES ('cp_1', 'location', 'local:loc_a', 'main', 's', 'k', '${at}')`).run()).rejects.toThrow(/UNIQUE|PRIMARY/);
});
