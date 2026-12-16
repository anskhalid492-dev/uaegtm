// The synthetic Fitness-structure dataset (scripts/synthetic/fitness-structure.mjs, C-49) through the
// real import pipeline and the Normalise step: every planted structure must come out as expected.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { normalizeChunk, startNormalize, type BatchCounts } from "./batch";
import { decodeHours } from "./compact";
import { memoryHistory } from "./history.testutil";

const ROOT = resolve(__dirname, "../../..");
const csv = readFileSync(resolve(ROOT, "e2e/fixtures/synthetic-fitness.csv"), "utf8").replace(/^﻿/, "");
const manifest = JSON.parse(readFileSync(resolve(ROOT, "e2e/fixtures/synthetic-fitness.manifest.json"), "utf8"));
const rows = <T,>(db: Db, sql: string) => db.prepare(sql).all<T>().then((r) => r.results);

describe("synthetic Fitness-structure dataset", () => {
  it("only uses reserved domains and fictional handles", () => {
    const emails = csv.match(/[\w.+-]+@[\w.-]+/g) ?? [];
    expect(emails.length).toBeGreaterThan(20);
    expect(emails.every((e) => /@(example\.(com|net|org)|[\w-]+\.example)$/.test(e))).toBe(true);
    const hosts = [...csv.matchAll(/https?:\/\/(?:www\.)?([^/,"\s?]+)/g)].map((m) => m[1]);
    const allowed = /(^|\.)example(\.com|\.net|\.org)?$|^(instagram|facebook|twitter|tiktok|youtube|pinterest|snapchat)\.com$|^ae\.linkedin\.com$|^(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com)$/;
    expect(hosts.filter((h) => !allowed.test(h))).toEqual([]);
    for (const m of csv.matchAll(/(instagram|tiktok|youtube|twitter|pinterest|snapchat)\.com\/(?:add\/)?@?([\w.]+)/g)) if (m[2] !== "sharer") expect(m[2]).toMatch(/^uaegtm[._]synthetic/);
  });

  it("imports, normalises and produces the planted structures without merging anything", async () => {
    const imp = await importCsvForTest(csv, { name: "Synthetic fitness structure" });
    const identity = createTestDb("identity");
    const deps = { core: imp.core, local: imp.intake, identity, contactKeys: await testContactKeys(), privacy: imp.privacy, history: memoryHistory(), actor: "test" };
    const s = await startNormalize(deps, imp.jobId, "test");
    if (!s.ok) throw new Error(s.error);
    for (let i = 0; i < 100; i++) if ((await normalizeChunk(deps, s.batchId)).done) break;
    const b = (await imp.intake.prepare("SELECT status, counts FROM normalize_batches").first<{ status: string; counts: string }>())!;
    const c = JSON.parse(b.counts) as BatchCounts;
    expect(b.status).toBe("normalized");
    expect(c.records).toBe(manifest.rows);
    // Every record becomes its own draft business: duplicates and branches are review items, not merges.
    expect(c.created).toBe(manifest.rows);
    const [{ n: locs }] = await rows<{ n: number }>(imp.intake, "SELECT COUNT(*) AS n FROM locations WHERE publish_status = 'draft'");
    expect(locs).toBe(manifest.rows);
    const emirates = await rows<{ emirate_code: string }>(imp.intake, "SELECT DISTINCT emirate_code FROM locations WHERE emirate_code IS NOT NULL");
    expect(emirates).toHaveLength(7);
    const kinds = Object.fromEntries((await rows<{ kind: string; n: number }>(identity, "SELECT kind, COUNT(*) AS n FROM match_candidates GROUP BY kind")).map((r) => [r.kind, r.n]));
    expect(kinds.possible_duplicate).toBeGreaterThanOrEqual(manifest.duplicatePairs);
    expect(kinds.possible_branch).toBeUndefined(); // chains are groups now
    const [{ n: groups }] = await rows<{ n: number }>(identity, "SELECT COUNT(*) AS n FROM match_groups WHERE members >= 2");
    expect(groups).toBeGreaterThanOrEqual(manifest.chains.length);
    // Bounded: pairs grow with the records, not with the square of a chain's size.
    const [{ n: pairs }] = await rows<{ n: number }>(identity, "SELECT COUNT(*) AS n FROM match_candidates");
    expect(pairs).toBeLessThanOrEqual(3 * manifest.rows);
    expect(kinds.conflicting_identity).toBeGreaterThanOrEqual(manifest.sharedUnrelatedPhones);
    // Damaged values are reported, never stored.
    expect(c.problems["business.cid: scientific_notation"]).toBe(manifest.rows);
    const [{ n: cids }] = await rows<{ n: number }>(imp.intake, "SELECT COUNT(*) AS n FROM external_ids WHERE system = 'google_cid'");
    expect(cids).toBe(0);
    // WhatsApp group links and links without a number don't become contact points.
    expect((c.problems["business.whatsapp: whatsapp_group_link"] ?? 0) + (c.problems["business.whatsapp: whatsapp_no_number"] ?? 0)).toBeGreaterThan(0);
    // Opening hours: past-midnight and split days are stored, the unreadable day is reported.
    const stored = await rows<{ hours: string | null }>(imp.intake, "SELECT hours FROM locations WHERE hours IS NOT NULL");
    expect(stored.flatMap((r) => decodeHours(r.hours)).filter((h) => h.opens && h.closes && h.closes < h.opens).length).toBeGreaterThan(0);
    // Shared central numbers: one contact point linked to every branch.
    const shared = await rows<{ n: number }>(identity, "SELECT COUNT(*) AS n FROM contact_links GROUP BY contact_point_id HAVING COUNT(*) >= 3");
    expect(shared.length).toBeGreaterThanOrEqual(manifest.chains.filter((x: { sharedCentralNumber: boolean }) => x.sharedCentralNumber).length);
  }, 120_000);
});
