// Upgrading identity 0008 (B2B contact-information kinds, C-54) on the real D1 engine with rows already
// present: existing links survive the rebuild and the new owner types and roles are accepted. Synthetic data only.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import type { Db } from "@/lib/db/types";

const ROOT = resolve(__dirname, "../../..");
const dir = mkdtempSync(join(tmpdir(), "uaegtm-upgrade-links-"));
const cfg = join(dir, "wrangler.json");
const env = { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" };
const wrangler = (...a: string[]) => execFileSync("npx", ["wrangler", "d1", ...a, "--local", "--persist-to", join(dir, "state"), "-c", cfg], { cwd: ROOT, env, stdio: "pipe" });
const copy = (before: string | null) => {
  for (const f of readdirSync(join(ROOT, "migrations", "identity")).filter((f) => f.endsWith(".sql")).sort()) if (before === null || f < before) copyFileSync(join(ROOT, "migrations", "identity", f), join(dir, "identity", f));
};
let proxy: Awaited<ReturnType<typeof getPlatformProxy>> | undefined;
afterAll(async () => {
  await proxy?.dispose();
  rmSync(dir, { recursive: true, force: true });
});

it("B2B contact-link kinds keep existing links when upgrading a database with data", async () => {
  mkdirSync(join(dir, "identity"));
  writeFileSync(cfg, JSON.stringify({ name: "upgrade-links", compatibility_date: "2026-12-01", d1_databases: [
    { binding: "IDENTITY_DB", database_name: "i", database_id: "00000000-0000-4000-8000-000000000051", migrations_dir: join(dir, "identity") },
  ] }));
  copy("0008");
  wrangler("migrations", "apply", "IDENTITY_DB");
  const at = "2026-12-16T00:00:00Z";
  wrangler("execute", "IDENTITY_DB", "--command", [
    `INSERT INTO contact_points (id, kind, dedup_key, dedup_key_version, value_enc, enc_key_version, format_status, created_at, updated_at) VALUES ('cp_1', 'phone', '${"a".repeat(64)}', 1, 'enc', 1, 'valid', '${at}', '${at}')`,
    `INSERT INTO contact_links (contact_point_id, owner_type, owner_ref, role, source_id, source_record_key, valid_from, created_at) VALUES ('cp_1', 'location', 'local:loc_a', 'main', 'abcd1234', 'k', '${at}', '${at}'), ('cp_1', 'organization', 'org_a', 'branch', 'abcd1234', 'k2', NULL, '${at}')`,
    `INSERT INTO match_groups (id, entity_type, signal, members, status, decision, decided_by, decided_at, reason, created_at, updated_at) VALUES ('mg_1', 'location', 'shared_phone', 2, 'decided', 'branch', 't', '${at}', 'r', '${at}', '${at}')`,
  ].join("; "));
  copy(null);
  wrangler("migrations", "apply", "IDENTITY_DB");

  proxy = await getPlatformProxy({ configPath: cfg, persist: { path: join(dir, "state", "v3") } });
  const identity = (proxy.env as { IDENTITY_DB: unknown }).IDENTITY_DB as Db;
  const rows = await identity.prepare("SELECT owner_type, owner_ref, role, source_id, source_record_key, valid_from FROM contact_links ORDER BY owner_ref").all();
  expect(rows.results).toEqual([
    { owner_type: "location", owner_ref: "local:loc_a", role: "main", source_id: "abcd1234", source_record_key: "k", valid_from: at },
    { owner_type: "organization", owner_ref: "org_a", role: "branch", source_id: "abcd1234", source_record_key: "k2", valid_from: null },
  ]);
  await identity.prepare(`INSERT INTO contact_links (contact_point_id, owner_type, owner_ref, role, source_id, source_record_key, created_at) VALUES ('cp_1', 'company', 'b2b:co_x', 'switchboard', 'abcd1234', 'k3', ?)`).bind(at).run();
  await expect(identity.prepare(`INSERT INTO contact_links (contact_point_id, owner_type, owner_ref, role, source_id, source_record_key, created_at) VALUES ('cp_1', 'contact', 'b2b:ct_x', 'bogus', 'abcd1234', 'k4', ?)`).bind(at).run()).rejects.toThrow();
  expect(await identity.prepare("SELECT id, members, decision FROM match_groups").all().then((r) => r.results)).toEqual([{ id: "mg_1", members: 2, decision: "branch" }]);
  await identity.prepare(`INSERT INTO match_groups (id, entity_type, signal, created_at, updated_at) VALUES ('mg_2', 'contact', 'shared_linkedin', ?, ?)`).bind(at, at).run();
  const idx = await identity.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'contact_links' AND name = 'contact_links_owner'").first();
  expect(idx).not.toBeNull();
}, 120_000);
