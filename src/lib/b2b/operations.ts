// B2B nightly consistency checks and batch withdrawal (Phase 3.4, C-56). Mandatory before any real
// B2B data is published. Paged, idempotent, counts and ids only (operation_runs in the B2B database).
//
//   b2bReconcile    published rows ↔ search rows ↔ identity links: withdrawn or missing records still
//                   in search are removed; people pointing at a missing or withdrawn company; dangling
//                   contact links; contact information linked with the wrong kind for its owner;
//                   batch counts; company people counts recomputed.
//   b2bPrivacySweep people whose source record, record id or LinkedIn profile is suppressed are
//                   withdrawn at once: removed from search (so profiles, lists, reveals and exports
//                   see them as unavailable) and unlinked from their contact information. Suppressed
//                   contact VALUES are erased by the shared identity sweep (identity/operations.ts).
//   b2bRetention    staged copies of published batches, once a clean B2B reconciliation ran after publishing.
//   withdrawB2BBatch a published batch becomes unavailable everywhere; provenance and history stay.

import { auditStatement } from "@/lib/audit/log";
import type { Db, DbStatement } from "@/lib/db/types";
import { recordRun } from "@/lib/identity/operations";
import { contactRef } from "@/lib/normalize/b2b-batch";
import { checkSubjects, type PrivacyCtx, type Subject } from "@/lib/privacy/suppression";
import { b2bVersionBump, companyPeopleStatement, removeB2BStatements } from "@/lib/search/b2b-index";
import { sourceRefForms } from "@/lib/sources/key";

const PAGE = 250;
const j = (v: unknown) => JSON.stringify(v);
type Deps = { b2b: Db; identity: Db; now?: () => Date };
/** Kinds of contact information and the owner each belongs to (C-54). */
const ROLE_OWNER: Record<string, "contact" | "company"> = { work_email: "contact", personal: "contact", direct_phone: "contact", generic_email: "company", switchboard: "company" };

export async function b2bReconcile(deps: Deps, actor: string) {
  const now = deps.now ?? (() => new Date());
  return recordRun(deps.b2b, "reconcile", actor, now, async () => {
    const s = { people: 0, staleSearchPeople: 0, staleSearchCompanies: 0, peopleWithMissingCompany: 0, danglingContactLinks: 0, misclassifiedLinks: 0, batchMismatches: 0, companyCountsFixed: 0, examples: [] as string[] };
    const note = (x: string) => s.examples.length < 20 && s.examples.push(x);
    // Search rows must belong to published records; anything else leaves search at once.
    for (const [table, id, entity, kind, key] of [
      ["search_people", "contact_id", "contacts", "people", "staleSearchPeople"],
      ["search_companies", "company_id", "companies", "companies", "staleSearchCompanies"],
    ] as const) {
      for (let after = ""; ; ) {
        const { results } = await deps.b2b
          .prepare(`SELECT s.${id} AS id, e.publish_status AS st FROM ${table} s LEFT JOIN ${entity} e ON e.id = s.${id} WHERE s.${id} > ? ORDER BY s.${id} LIMIT ?`)
          .bind(after, PAGE)
          .all<{ id: string; st: string | null }>();
        if (!results.length) break;
        after = results[results.length - 1].id;
        const stale = results.filter((r) => r.st !== "published").map((r) => r.id);
        if (!stale.length) continue;
        s[key] += stale.length;
        stale.slice(0, 3).forEach((x) => note(`${table}: ${x} is not published`));
        await deps.b2b.batch([...removeB2BStatements(deps.b2b, kind, stale), b2bVersionBump(deps.b2b)]);
      }
    }
    // People ↔ companies.
    for (let after = ""; ; ) {
      const { results } = await deps.b2b
        .prepare("SELECT c.id, c.company_id, co.publish_status AS cs FROM contacts c LEFT JOIN companies co ON co.id = c.company_id WHERE c.id > ? AND c.publish_status = 'published' ORDER BY c.id LIMIT ?")
        .bind(after, PAGE)
        .all<{ id: string; company_id: string | null; cs: string | null }>();
      if (!results.length) break;
      after = results[results.length - 1].id;
      s.people += results.length;
      for (const r of results)
        if (r.company_id && r.cs !== "published") {
          s.peopleWithMissingCompany++;
          note(`contact ${r.id}: company ${r.company_id} is ${r.cs ?? "missing"}`);
        }
    }
    // Identity → B2B: links to records that don't exist, and links of the wrong kind for their owner.
    for (let after = ""; ; ) {
      // A range on owner_ref ('b2b:' up to 'b2b;', the next character) walks the contact_links_owner
      // index. LIKE can't use it (SQLite's LIKE ignores case), so each page used to scan every link,
      // which overloaded D1 once a real B2B file was normalised (2026-12-29).
      const { results: owners } = await deps.identity
        .prepare("SELECT DISTINCT owner_ref FROM contact_links WHERE owner_ref > ? AND owner_ref < 'b2b;' ORDER BY owner_ref LIMIT ?")
        .bind(after || "b2b:", PAGE)
        .all<{ owner_ref: string }>();
      if (!owners.length) break;
      after = owners[owners.length - 1].owner_ref;
      const { results: rows } = await deps.identity
        .prepare("SELECT owner_ref, owner_type, role FROM contact_links WHERE owner_ref IN (SELECT value FROM json_each(?))")
        .bind(j(owners.map((o) => o.owner_ref)))
        .all<{ owner_ref: string; owner_type: string; role: string }>();
      const seen = new Set<string>();
      const results = rows.filter((r) => {
        const k = `${r.owner_ref}\u0000${r.owner_type}\u0000${r.role}`;
        return seen.has(k) ? false : (seen.add(k), true);
      });
      for (const r of results)
        if (ROLE_OWNER[r.role] !== r.owner_type || (r.owner_type === "contact") !== r.owner_ref.startsWith("b2b:ct_")) {
          s.misclassifiedLinks++;
          note(`${r.owner_ref}: ${r.role} linked as ${r.owner_type}`);
        }
      const ids = [...new Set(results.map((r) => r.owner_ref.slice(4)))];
      const [{ results: ct }, { results: co }] = await Promise.all([
        deps.b2b.prepare("SELECT id FROM contacts WHERE id IN (SELECT value FROM json_each(?))").bind(j(ids.filter((x) => x.startsWith("ct_")))).all<{ id: string }>(),
        deps.b2b.prepare("SELECT id FROM companies WHERE id IN (SELECT value FROM json_each(?))").bind(j(ids.filter((x) => x.startsWith("co_")))).all<{ id: string }>(),
      ]);
      const have = new Set([...ct, ...co].map((x) => x.id));
      for (const x of ids)
        if (!have.has(x)) {
          s.danglingContactLinks++;
          note(`contact_links: b2b:${x} has no record`);
        }
    }
    // Per batch: what each database says it received.
    const { results: batches } = await deps.b2b
      .prepare("SELECT batch_id, (SELECT COUNT(*) FROM contacts c WHERE c.batch_id = b.batch_id) AS n FROM normalize_batches b WHERE status IN ('normalized','published')")
      .all<{ batch_id: string; n: number }>();
    if (batches.length) {
      const { results: ib } = await deps.identity.prepare("SELECT batch_id, records FROM identity_batches WHERE batch_id IN (SELECT value FROM json_each(?))").bind(j(batches.map((b) => b.batch_id))).all<{ batch_id: string; records: number }>();
      const rec = new Map(ib.map((x) => [x.batch_id, x.records]));
      for (const b of batches)
        if (rec.get(b.batch_id) !== b.n) {
          s.batchMismatches++;
          note(`batch ${b.batch_id}: b2b ${b.n}, identity ${rec.get(b.batch_id) ?? "missing"}`);
        }
    }
    // Company people counts follow the visible people (fixes drift after hides and withdrawals).
    for (let after = ""; ; ) {
      const { results } = await deps.b2b.prepare("SELECT company_id FROM search_companies WHERE company_id > ? ORDER BY company_id LIMIT ?").bind(after, PAGE).all<{ company_id: string }>();
      if (!results.length) break;
      after = results[results.length - 1].company_id;
      const [r] = await deps.b2b.batch([companyPeopleStatement(deps.b2b, results.map((x) => x.company_id))]);
      s.companyCountsFixed += r.meta?.changes ?? 0;
    }
    return { summary: s, issues: s.peopleWithMissingCompany + s.danglingContactLinks + s.misclassifiedLinks + s.batchMismatches > 0 };
  });
}

/** Statements that make people unavailable everywhere (search, profiles, lists, reveals, exports). */
function withdrawPeople(b2b: Db, ids: string[], at: string): DbStatement[] {
  return [b2b.prepare("UPDATE contacts SET publish_status = 'withdrawn', version = version + 1, updated_at = ? WHERE id IN (SELECT value FROM json_each(?)) AND publish_status <> 'withdrawn'").bind(at, j(ids)), ...removeB2BStatements(b2b, "people", ids)];
}

export async function b2bPrivacySweep(deps: Deps & { privacy: PrivacyCtx }, actor: string) {
  const now = deps.now ?? (() => new Date());
  return recordRun(deps.b2b, "privacy_sweep", actor, now, async () => {
    const s = { peopleChecked: 0, peopleWithdrawn: 0, linksRemoved: 0 };
    for (let after = ""; ; ) {
      const { results } = await deps.b2b
        .prepare("SELECT id, company_id, origin_source_id, origin_record_key, linkedin_slug FROM contacts WHERE id > ? AND publish_status <> 'withdrawn' ORDER BY id LIMIT ?")
        .bind(after, PAGE)
        .all<{ id: string; company_id: string | null; origin_source_id: string; origin_record_key: string; linkedin_slug: string | null }>();
      if (!results.length) break;
      after = results[results.length - 1].id;
      s.peopleChecked += results.length;
      // Rows store the compact source key; the registry may hold the full id: both forms are checked.
      const refs = await sourceRefForms(deps.privacy.core, results.map((c) => `${c.origin_source_id}:${c.origin_record_key}`));
      const subjects = new Map<string, Subject>(
        results.map((c, i) => [c.id, { sourceRecords: refs[i], contactIds: [`b2b:contact:${c.id}`], identifiers: c.linkedin_slug ? [{ kind: "linkedin" as const, value: `https://www.linkedin.com/in/${c.linkedin_slug}` }] : [] }]),
      );
      const blocked = await checkSubjects(deps.privacy, subjects); // fails closed
      const ids = [...blocked].filter(([, b]) => b === "all").map(([id]) => id);
      if (!ids.length) continue;
      const at = now().toISOString();
      const companies = [...new Set(results.filter((c) => ids.includes(c.id) && c.company_id).map((c) => c.company_id!))];
      await deps.b2b.batch([...withdrawPeople(deps.b2b, ids, at), companyPeopleStatement(deps.b2b, companies), b2bVersionBump(deps.b2b)]);
      const r = await deps.identity.prepare("DELETE FROM contact_links WHERE owner_ref IN (SELECT value FROM json_each(?))").bind(j(ids.map(contactRef))).run();
      s.peopleWithdrawn += ids.length;
      s.linksRemoved += r.meta?.changes ?? 0;
    }
    return { summary: s, issues: false };
  });
}

export async function b2bRetention(deps: Deps, actor: string) {
  const now = deps.now ?? (() => new Date());
  return recordRun(deps.b2b, "retention", actor, now, async () => {
    const s = { stagedCopiesRemoved: 0 };
    const verified = await deps.b2b.prepare("SELECT MAX(started_at) AS at FROM operation_runs WHERE kind = 'reconcile' AND status = 'ok'").first<{ at: string | null }>();
    if (verified?.at)
      for (;;) {
        const { results } = await deps.b2b
          .prepare("SELECT s.id FROM staged_records s JOIN normalize_batches b ON b.job_id = s.job_id WHERE b.status = 'published' AND b.updated_at < ? LIMIT ?")
          .bind(verified.at, PAGE)
          .all<{ id: number }>();
        if (!results.length) break;
        const r = await deps.b2b.prepare("DELETE FROM staged_records WHERE id IN (SELECT value FROM json_each(?))").bind(j(results.map((x) => x.id))).run();
        s.stagedCopiesRemoved += r.meta?.changes ?? 0;
      }
    return { summary: s, issues: false };
  });
}

/**
 * Withdraws a published (or normalised) batch: its people, and companies that only this batch
 * created and that no other published person still uses, become unavailable everywhere. Contact
 * links, provenance, history and the batch row stay (audit). Repeating it is harmless.
 */
export async function withdrawB2BBatch(deps: Deps & { core: Db }, batchId: string, actor: string, reason: unknown): Promise<{ ok: true; people: number; companies: number } | { ok: false; error: string }> {
  const why = typeof reason === "string" ? reason.trim() : "";
  if (why.length < 3 || why.length > 500) return { ok: false, error: "Give a reason (3 to 500 characters)." };
  const b = await deps.b2b.prepare("SELECT batch_id, status FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<{ batch_id: string; status: string }>();
  if (!b) return { ok: false, error: "Batch not found." };
  if (!["normalized", "published", "withdrawn"].includes(b.status)) return { ok: false, error: "Only a finished batch can be withdrawn." };
  const now = deps.now ?? (() => new Date());
  let people = 0;
  const touched = new Set<string>();
  for (;;) {
    const { results } = await deps.b2b.prepare("SELECT id, company_id FROM contacts WHERE batch_id = ? AND publish_status <> 'withdrawn' LIMIT ?").bind(batchId, PAGE).all<{ id: string; company_id: string | null }>();
    if (!results.length) break;
    for (const r of results) if (r.company_id) touched.add(r.company_id);
    await deps.b2b.batch([...withdrawPeople(deps.b2b, results.map((r) => r.id), now().toISOString()), b2bVersionBump(deps.b2b)]);
    people += results.length;
  }
  // Companies this batch created that no published person uses any more.
  let companies = 0;
  const list = [...touched];
  for (let i = 0; i < list.length; i += PAGE) {
    const ids = list.slice(i, i + PAGE);
    const { results } = await deps.b2b
      .prepare(
        `SELECT co.id FROM companies co WHERE co.id IN (SELECT value FROM json_each(?1)) AND co.batch_id = ?2 AND co.publish_status <> 'withdrawn'
         AND NOT EXISTS (SELECT 1 FROM contacts c WHERE c.company_id = co.id AND c.publish_status = 'published')`,
      )
      .bind(j(ids), batchId)
      .all<{ id: string }>();
    const gone = results.map((r) => r.id);
    const at = now().toISOString();
    await deps.b2b.batch([
      ...(gone.length ? [deps.b2b.prepare("UPDATE companies SET publish_status = 'withdrawn', version = version + 1, updated_at = ? WHERE id IN (SELECT value FROM json_each(?))").bind(at, j(gone)), ...removeB2BStatements(deps.b2b, "companies", gone)] : []),
      companyPeopleStatement(deps.b2b, ids),
      b2bVersionBump(deps.b2b),
    ]);
    companies += gone.length;
  }
  const at = now().toISOString();
  await deps.b2b
    .prepare("UPDATE normalize_batches SET status = 'withdrawn', withdrawn_at = COALESCE(withdrawn_at, ?), withdrawn_by = COALESCE(withdrawn_by, ?), withdraw_reason = COALESCE(withdraw_reason, ?), updated_at = ? WHERE batch_id = ?")
    .bind(at, actor, why, at, batchId)
    .run();
  await auditStatement(deps.core, { actor, action: "datamgmt.batch_withdrawn", targetType: "normalize_batch", targetId: batchId, detail: { product: "b2b", people, companies } }, at).run();
  return { ok: true, people, companies };
}

