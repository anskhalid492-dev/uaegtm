// B2B consistency checks and withdrawal on a published synthetic batch (C-56 §5).
import { beforeEach, describe, expect, it } from "vitest";
import { createTestDb } from "@/lib/db/sqlite-d1.testutil";
import type { Db } from "@/lib/db/types";
import { testContactKeys } from "@/lib/identity/crypto";
import { importCsvForTest } from "@/lib/imports/testkit.testutil";
import { existsIn } from "@/lib/lists/exists";
import { resolveRefs } from "@/lib/lists/resolve";
import { normalizeB2BChunk, startB2BNormalize } from "@/lib/normalize/b2b-batch";
import { b2bPublicationReadiness, finishB2BPublish, publishB2BBatch, publishB2BChunk } from "@/lib/normalize/b2b-publish";
import { memoryHistory } from "@/lib/normalize/history.testutil";
import { applySuppression, checkSubjects } from "@/lib/privacy/suppression";
import { D1PeopleSearch } from "@/lib/search/d1-b2b";
import type { PrivacyGuard } from "@/lib/search/d1-local";
import { generateB2B } from "@/lib/synthetic/b2b";
import { personProfile } from "./profiles";
import { b2bPrivacySweep, b2bReconcile, b2bRetention, withdrawB2BBatch } from "./operations";

const one = async (db: Db, sql: string, ...args: unknown[]) => (await db.prepare(sql).bind(...args).first<{ n: number }>())!.n;
let ctx: Awaited<ReturnType<typeof setup>>;

async function setup() {
  const { csv, manifest } = generateB2B({ people: 150, seed: 21 });
  const imp = await importCsvForTest(csv, { name: `Synthetic B2B ops ${crypto.randomUUID().slice(0, 6)}`, product: "b2b" });
  const identity = createTestDb("identity");
  const deps = { core: imp.core, b2b: imp.intake, identity, contactKeys: await testContactKeys(), privacy: imp.privacy, history: memoryHistory(), actor: "test" };
  const s = await startB2BNormalize(deps, imp.jobId, "test");
  if (!s.ok) throw new Error(s.error);
  for (let i = 0; i < 50; i++) if ((await normalizeB2BChunk(deps, s.batchId)).done) break;
  const ready = await b2bPublicationReadiness({ core: imp.core, b2b: imp.intake, identity, appEnv: "staging" }, s.batchId);
  const p = await publishB2BBatch({ core: imp.core, b2b: imp.intake, identity, privacy: imp.privacy }, s.batchId, "test", ready);
  if (!p.ok) throw new Error(p.error);
  const guard: PrivacyGuard = async (rows) => {
    const b = await checkSubjects(imp.privacy, new Map(rows.map((r) => [r.id, { sourceRecords: [r.sourceRecord], contactIds: r.contactId ? [r.contactId] : [] }])));
    return new Set([...b].filter(([, v]) => v === "all").map(([k]) => k));
  };
  return { ...imp, identity, batchId: s.batchId, manifest, guard };
}

beforeEach(async () => {
  ctx = await setup();
}, 120_000);

describe("B2B consistency checks", () => {
  it("a clean published batch reconciles without issues", async () => {
    const r = await b2bReconcile({ b2b: ctx.intake, identity: ctx.identity }, "test");
    expect(r).toMatchObject({ status: "ok", people: ctx.manifest.people, staleSearchPeople: 0, misclassifiedLinks: 0, danglingContactLinks: 0, batchMismatches: 0 });
  });

  it("publishing in background chunks gives the same search as one run, and repeats harmlessly", async () => {
    const people = await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_people");
    const companies = await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_companies");
    // Back to drafts with search cleared, as before the first publish.
    await ctx.intake.prepare("DELETE FROM search_people").run();
    await ctx.intake.prepare("DELETE FROM search_companies").run();
    await ctx.intake.prepare("UPDATE contacts SET publish_status = 'draft' WHERE publish_status = 'published'").run();
    await ctx.intake.prepare("UPDATE companies SET publish_status = 'draft' WHERE publish_status = 'published'").run();
    await ctx.intake.prepare("UPDATE normalize_batches SET status = 'normalized' WHERE batch_id = ?").bind(ctx.batchId).run();
    const deps = { core: ctx.core, b2b: ctx.intake, identity: ctx.identity, privacy: ctx.privacy };
    // Tiny chunks (two pages of 20 each) and the first chunk run twice, as a retried step would.
    let after = "";
    let total = 0;
    let steps = 0;
    for (;;) {
      const r = await publishB2BChunk(deps, ctx.batchId, after, 2, 20);
      if (steps === 0) await publishB2BChunk(deps, ctx.batchId, after, 2, 20);
      total += r.people;
      steps++;
      if (r.done) break;
      after = r.after;
    }
    expect(await one(ctx.intake, "SELECT status AS n FROM normalize_batches WHERE batch_id = ?", ctx.batchId)).toBe("normalized");
    await finishB2BPublish(deps, ctx.batchId, "test", true, { people: total, companies: 0, excluded: 0 });
    expect(await one(ctx.intake, "SELECT status AS n FROM normalize_batches WHERE batch_id = ?", ctx.batchId)).toBe("published");
    expect(steps).toBeGreaterThan(3);
    expect(total).toBe(people);
    expect(await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_people")).toBe(people);
    expect(await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_companies")).toBe(companies);
    expect(await one(ctx.intake, "SELECT COUNT(*) AS n FROM contacts WHERE publish_status = 'draft'")).toBe(0);
  });

  it("walks B2B contact links through the owner index, never a full scan (real data overloaded D1 with LIKE)", async () => {
    const { results } = await ctx.identity
      .prepare("EXPLAIN QUERY PLAN SELECT DISTINCT owner_ref FROM contact_links WHERE owner_ref > ? AND owner_ref < 'b2b;' ORDER BY owner_ref LIMIT ?")
      .bind("b2b:", 250)
      .all<{ detail: string }>();
    const plan = results.map((r) => r.detail).join(" | ");
    expect(plan).toMatch(/USING (COVERING )?INDEX contact_links_owner \(owner_ref>\? AND owner_ref<\?\)/);
    expect(plan).not.toMatch(/TEMP B-TREE/);
    // Paging still visits every B2B owner once.
    const owners = await one(ctx.identity, "SELECT COUNT(DISTINCT owner_ref) AS n FROM contact_links WHERE owner_ref LIKE 'b2b:%'");
    expect(owners).toBeGreaterThan(0);
  });

  it("finds drift and repairs what it safely can", async () => {
    // A searchable contact that has a work email (the synthetic data is random; not every contact has one).
    const { results: links } = await ctx.identity.prepare("SELECT DISTINCT owner_ref FROM contact_links WHERE role = 'work_email' AND owner_ref LIKE 'b2b:%' LIMIT 200").all<{ owner_ref: string }>();
    const withEmail = links.map((l) => l.owner_ref.slice(4));
    const id = (await ctx.intake.prepare("SELECT contact_id FROM search_people WHERE contact_id IN (SELECT value FROM json_each(?)) LIMIT 1").bind(JSON.stringify(withEmail)).first<{ contact_id: string }>())!.contact_id;
    await ctx.intake.prepare("UPDATE contacts SET publish_status = 'withdrawn' WHERE id = ?").bind(id).run(); // e.g. a lost search update
    await ctx.identity.prepare("UPDATE contact_links SET owner_type = 'company' WHERE owner_ref = ? AND role = 'work_email'").bind(`b2b:${id}`).run(); // wrong kind
    const r = await b2bReconcile({ b2b: ctx.intake, identity: ctx.identity }, "test");
    expect(r.status).toBe("issues");
    expect(r.staleSearchPeople).toBe(1);
    expect(r.misclassifiedLinks).toBeGreaterThan(0);
    expect(await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_people WHERE contact_id = ?", id)).toBe(0);
    expect(JSON.stringify(r)).not.toMatch(/@|\+971|555 01/);
  });

  it("the sweep withdraws a suppressed person everywhere: search, profile, lists, reveals and exports", async () => {
    const id = (await ctx.intake.prepare("SELECT contact_id FROM search_people ORDER BY sort_key LIMIT 1").first<{ contact_id: string }>())!.contact_id;
    const c = (await ctx.intake.prepare("SELECT origin_source_id, origin_record_key FROM contacts WHERE id = ?").bind(id).first<{ origin_source_id: string; origin_record_key: string }>())!;
    const full = (await ctx.core.prepare("SELECT id FROM data_sources WHERE substr(id, 1, 8) = ?").bind(c.origin_source_id).first<{ id: string }>())!.id;
    await applySuppression(ctx.privacy, { target: { kind: "source_record", ref: `${full}:${c.origin_record_key}` }, effect: "suppress", basis: "removal_request", reason: "Synthetic removal" }, "admin");
    const r = await b2bPrivacySweep({ b2b: ctx.intake, identity: ctx.identity, privacy: ctx.privacy }, "test");
    expect(r).toMatchObject({ peopleWithdrawn: 1, status: "ok" });
    expect(await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_people WHERE contact_id = ?", id)).toBe(0);
    expect(await one(ctx.identity, "SELECT COUNT(*) AS n FROM contact_links WHERE owner_ref = ?", `b2b:${id}`)).toBe(0);
    const deps = { b2b: ctx.intake, identity: ctx.identity, guard: ctx.guard };
    expect(await personProfile(deps, id)).toBeNull();
    const exists = existsIn({ b2b: ctx.intake, local: createTestDb("local"), guard: ctx.guard });
    expect((await exists([`b2b:${id}`])).size).toBe(0);
    expect(await resolveRefs({ b2b: ctx.intake, local: createTestDb("local"), guard: ctx.guard }, [`b2b:${id}`])).toEqual([{ ref: `b2b:${id}`, unavailable: true }]);
    expect((await new D1PeopleSearch(ctx.intake, ctx.guard).search({ limit: 100 })).items.map((x) => x.id)).not.toContain(id);
  });

  it("withdrawing a batch makes its people and its own companies unavailable; history stays; real-data readiness needs fresh checks", async () => {
    const before = await one(ctx.intake, "SELECT COUNT(*) AS n FROM b2b_provenance");
    expect(await withdrawB2BBatch({ b2b: ctx.intake, identity: ctx.identity, core: ctx.core }, ctx.batchId, "admin@example.com", "")).toMatchObject({ ok: false });
    const w = await withdrawB2BBatch({ b2b: ctx.intake, identity: ctx.identity, core: ctx.core }, ctx.batchId, "admin@example.com", "Source licence withdrawn (synthetic test)");
    expect(w).toEqual({ ok: true, people: ctx.manifest.people, companies: ctx.manifest.companies });
    expect(await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_people")).toBe(0);
    expect(await one(ctx.intake, "SELECT COUNT(*) AS n FROM search_companies")).toBe(0);
    expect(await one(ctx.intake, "SELECT COUNT(*) AS n FROM b2b_provenance")).toBe(before);
    expect(await ctx.intake.prepare("SELECT status, withdrawn_by, withdraw_reason FROM normalize_batches").first()).toEqual({ status: "withdrawn", withdrawn_by: "admin@example.com", withdraw_reason: "Source licence withdrawn (synthetic test)" });
    expect(await one(ctx.core, "SELECT COUNT(*) AS n FROM admin_audit_log WHERE action = 'datamgmt.batch_withdrawn'")).toBe(1);
    // Repeating it is harmless.
    expect(await withdrawB2BBatch({ b2b: ctx.intake, identity: ctx.identity, core: ctx.core }, ctx.batchId, "admin@example.com", "Again")).toEqual({ ok: true, people: 0, companies: 0 });
  });

  it("retention removes staged copies only after a clean reconciliation that follows publishing", async () => {
    const staged = await one(ctx.intake, "SELECT COUNT(*) AS n FROM staged_records");
    expect(await b2bRetention({ b2b: ctx.intake, identity: ctx.identity }, "test")).toMatchObject({ stagedCopiesRemoved: 0 });
    await new Promise((r) => setTimeout(r, 5));
    await b2bReconcile({ b2b: ctx.intake, identity: ctx.identity }, "test");
    expect(await b2bRetention({ b2b: ctx.intake, identity: ctx.identity }, "test")).toMatchObject({ stagedCopiesRemoved: staged });
  });
});
