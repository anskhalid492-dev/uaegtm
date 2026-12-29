// Publication readiness and Publish for B2B batches (Phase 3.3). Publishing makes a normalised batch
// searchable: People and Companies search rows (presence flags only, never contact values), then the
// drafts become published. Duplicates, withdrawn and suppressed records are never published.
//
// Real data: every blocking check must pass (today L3 is open, so it never does).
// Staging preview: a SYNTHETIC batch may be published on staging or development only, so admins can
// try the customer screens. Enforced here on the server from the raw APP_ENV value (a missing or
// unknown value is never treated as staging), recorded on the batch and in the audit log, and never
// possible in production. On staging only ADMIN_EMAILS can sign in to the customer app.

import { auditStatement } from "@/lib/audit/log";
import type { Db } from "@/lib/db/types";
import { checkSubjects, type PrivacyCtx } from "@/lib/privacy/suppression";
import { normalizeTerm } from "@/lib/reference/normalize";
import { b2bVersionBump, bitsOf, companyPeopleStatement, companyStatements, COMPANY_FLAG_BITS, peopleStatements, PEOPLE_FLAG_BITS, removeB2BStatements, type CompanyDoc, type PersonDoc } from "@/lib/search/b2b-index";
import { sourceRefForms } from "@/lib/sources/key";
import { decodeSocials } from "./compact";
import { REAL_DATA_PROCESSING_APPROVED } from "./batch";
import { companyRef, contactRef } from "./b2b-batch";
import type { Check } from "./publish";

const j = (v: unknown) => JSON.stringify(v);
type Batch = { batch_id: string; source_id: string; status: string; updated_at: string; preview: number };

/** Staging preview is allowed only where APP_ENV explicitly says staging or development. */
export const previewEnvironment = (appEnv: string | undefined) => appEnv === "staging" || appEnv === "development";

export type B2BReadiness = { ok: boolean; preview: boolean; checks: Check[] };

export async function b2bPublicationReadiness(deps: { core: Db; b2b: Db; identity: Db | null; appEnv: string | undefined }, batchId: string): Promise<B2BReadiness> {
  const b = await deps.b2b.prepare("SELECT batch_id, source_id, status, updated_at, preview FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<Batch>();
  if (!b) return { ok: false, preview: false, checks: [{ key: "batch", label: "Normalised batch", ok: false, detail: "Not found" }] };
  const src = await deps.core.prepare("SELECT usage_permission, publish_allowed, data_kind FROM data_sources WHERE id = ?").bind(b.source_id).first<{ usage_permission: string; publish_allowed: number; data_kind: string }>();
  const finished = b.status === "normalized" || b.status === "published";
  const common: Check[] = [
    { key: "normalized", label: "Normalise step finished", ok: finished, detail: `Status: ${b.status}` },
    { key: "identity", label: "Identity database available", ok: !!deps.identity, detail: deps.identity ? "Bound" : "Not bound in this environment" },
  ];
  if (src?.data_kind === "synthetic") {
    const allowed = previewEnvironment(deps.appEnv);
    const checks = [...common, { key: "preview", label: "Staging preview (synthetic data)", ok: allowed, detail: allowed ? "Allowed here: visible only to admins who can sign in to staging" : "Synthetic data is never published in production" }];
    return { ok: checks.every((c) => c.ok), preview: true, checks };
  }
  const { results: runs } = await deps.b2b
    .prepare("SELECT kind, status, started_at FROM operation_runs r WHERE kind IN ('reconcile','privacy_sweep') AND started_at = (SELECT MAX(started_at) FROM operation_runs x WHERE x.kind = r.kind)")
    .all<{ kind: string; status: string; started_at: string }>();
  const run = new Map(runs.map((r) => [r.kind, r]));
  const fresh = (k: string) => {
    const r = run.get(k);
    return !!r && r.started_at >= b.updated_at && r.status !== "failed" && r.status !== "running";
  };
  const checks: Check[] = [
    ...common,
    { key: "permission", label: "Usage permission approved and publishing allowed", ok: src?.usage_permission === "approved" && src.publish_allowed === 1, detail: `Permission: ${src?.usage_permission ?? "unknown"}, publishing ${src?.publish_allowed ? "allowed" : "not allowed"}` },
    { key: "l3", label: "Founder approval for real data (C-148)", ok: REAL_DATA_PROCESSING_APPROVED, detail: REAL_DATA_PROCESSING_APPROVED ? "Approved by the founder" : "Not approved: launch blocker" },
    { key: "reconcile", label: "B2B databases reconciled since normalising", ok: fresh("reconcile") && run.get("reconcile")!.status === "ok", detail: run.get("reconcile") ? `Last run: ${run.get("reconcile")!.status}` : "Never run" },
    { key: "privacy", label: "B2B privacy sweep since normalising", ok: fresh("privacy_sweep"), detail: run.get("privacy_sweep") ? `Last run: ${run.get("privacy_sweep")!.status}` : "Never run" },
  ];
  return { ok: checks.every((c) => c.ok), preview: false, checks };
}

type ContactRow = { id: string; full_name: string; title: string | null; company_id: string | null; seniority: string | null; function: string | null; department: string | null; country: string | null; emirate: string | null; place_id: string | null; email_status_source: string | null; origin_source_id: string; origin_record_key: string; duplicate_of: string | null; publish_status: string; linkedin_slug: string | null };
type CompanyRow = { id: string; name: string; domain: string | null; website: string | null; linkedin_slug: string | null; industry: string | null; size_band: string | null; employees: number | null; annual_revenue: number | null; founded_year: number | null; company_type: string | null; hq_country: string | null; hq_emirate: string | null; hq_place_id: string | null; socials: string | null; tag_ids: string | null; duplicate_of: string | null; publish_status: string };

/** `readiness` must come from b2bPublicationReadiness for the same batch (tests may force it). */
export async function publishB2BBatch(
  deps: { core: Db; b2b: Db; identity: Db; privacy: PrivacyCtx; now?: () => Date },
  batchId: string,
  actor: string,
  readiness: { ok: boolean; preview: boolean },
): Promise<{ ok: true; people: number; companies: number; excluded: number } | { ok: false; error: string }> {
  if (!readiness.ok) return { ok: false, error: "Publishing is blocked: see the readiness checks." };
  const b = await deps.b2b.prepare("SELECT batch_id, source_id, status, updated_at, preview FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<Batch>();
  if (!b || !["normalized", "published"].includes(b.status)) return { ok: false, error: "Only a finished normalisation can be published." };
  const totals = { people: 0, companies: 0, excluded: 0 };
  for (let after = ""; ; ) {
    const r = await publishB2BChunk(deps, batchId, after);
    totals.people += r.people;
    totals.companies += r.companies;
    totals.excluded += r.excluded;
    if (r.done) break;
    after = r.after;
  }
  await finishB2BPublish(deps, batchId, actor, readiness.preview, totals);
  return { ok: true, ...totals };
}

/**
 * Publishes up to `pages` pages of 250 contacts after `after` (contact id order). A background job
 * calls it one step at a time (C-56): 150k real contacts took ~8 minutes as one web request, which
 * the browser never saw finish. Re-running a chunk repeats harmlessly: writes are upserts and the
 * status updates only touch drafts.
 */
export async function publishB2BChunk(
  deps: { core: Db; b2b: Db; identity: Db; privacy: PrivacyCtx; now?: () => Date },
  batchId: string,
  after: string,
  pages = 20,
  pageSize = 250,
): Promise<{ after: string; done: boolean; people: number; companies: number; excluded: number }> {
  const companiesDone = new Set<string>();
  let people = 0;
  let excluded = 0;
  for (let i = 0; i < pages; i++) {
    const r = await publishB2BPage(deps, batchId, after, companiesDone, pageSize);
    people += r.people;
    excluded += r.excluded;
    if (r.next === null) return { after, done: true, people, companies: companiesDone.size, excluded };
    after = r.next;
  }
  return { after, done: false, people, companies: companiesDone.size, excluded };
}

/** Marks the batch published and audits the totals; called once, after the last chunk. */
export async function finishB2BPublish(
  deps: { core: Db; b2b: Db; now?: () => Date },
  batchId: string,
  actor: string,
  preview: boolean,
  totals: { people: number; companies: number; excluded: number },
): Promise<void> {
  const at = (deps.now ?? (() => new Date()))().toISOString();
  await deps.b2b.prepare("UPDATE normalize_batches SET status = 'published', preview = ?, updated_at = ? WHERE batch_id = ?").bind(preview ? 1 : 0, at, batchId).run();
  await auditStatement(deps.core, { actor, action: "datamgmt.batch_published", targetType: "normalize_batch", targetId: batchId, detail: { product: "b2b", ...totals, preview } }, at).run();
}

async function publishB2BPage(
  deps: { core: Db; b2b: Db; identity: Db; privacy: PrivacyCtx; now?: () => Date },
  batchId: string,
  after: string,
  companiesDone: Set<string>,
  pageSize: number,
): Promise<{ next: string | null; people: number; excluded: number }> {
  const now = deps.now ?? (() => new Date());
  let excluded = 0;
    const { results: cs } = await deps.b2b
      .prepare(
        "SELECT id, full_name, title, company_id, seniority, function, department, country, emirate, place_id, email_status_source, origin_source_id, origin_record_key, duplicate_of, publish_status, linkedin_slug FROM contacts WHERE batch_id = ? AND id > ? ORDER BY id LIMIT ?",
      )
      .bind(batchId, after, pageSize)
      .all<ContactRow>();
    if (!cs.length) return { next: null, people: 0, excluded: 0 };
    const companyIds = [...new Set(cs.map((c) => c.company_id).filter((x): x is string => !!x))];
    const [refs, { results: cos }] = await Promise.all([
      sourceRefForms(deps.core, cs.map((c) => `${c.origin_source_id}:${c.origin_record_key}`)),
      deps.b2b
        .prepare("SELECT id, name, domain, website, linkedin_slug, industry, size_band, employees, annual_revenue, founded_year, company_type, hq_country, hq_emirate, hq_place_id, socials, tag_ids, duplicate_of, publish_status FROM companies WHERE id IN (SELECT value FROM json_each(?))")
        .bind(j(companyIds))
        .all<CompanyRow>(),
    ]);
    // One batched suppression check per page (fails closed), plus contact presence from identity.
    const owners = [...cs.map((c) => contactRef(c.id)), ...companyIds.map(companyRef)];
    const [blocked, { results: kinds }] = await Promise.all([
      checkSubjects(deps.privacy, new Map(cs.map((c, i) => [c.id, { sourceRecords: refs[i], contactIds: [`b2b:contact:${c.id}`] }]))),
      deps.identity
        .prepare(
          `SELECT l.owner_ref, l.role FROM contact_links l JOIN contact_points c ON c.id = l.contact_point_id
           WHERE l.owner_ref IN (SELECT value FROM json_each(?)) AND l.valid_to IS NULL AND c.value_enc <> '' GROUP BY l.owner_ref, l.role`,
        )
        .bind(j(owners))
        .all<{ owner_ref: string; role: string }>(),
    ]);
    const has = new Set(kinds.map((k) => `${k.owner_ref}|${k.role}`));
    const company = new Map(cos.map((c) => [c.id, c]));
    // Technologies filter (b2b/0006): which of these companies' tags are technologies. One read per page.
    const tagIds = [...new Set(cos.flatMap((c) => tagList(c.tag_ids)))];
    const techIds = new Set(
      tagIds.length
        ? (await deps.b2b.prepare("SELECT id FROM tags WHERE kind = 'technology' AND id IN (SELECT value FROM json_each(?))").bind(j(tagIds)).all<{ id: number }>()).results.map((t) => t.id)
        : [],
    );
    const techOf = (co: CompanyRow | undefined) => {
      const ids = co ? tagList(co.tag_ids).filter((id) => techIds.has(id)) : [];
      return ids.length ? `|${ids.join("|")}|` : "";
    };
    const at = now().toISOString();
    const out: PersonDoc[] = [];
    const remove: string[] = [];
    for (const c of cs) {
      if (c.duplicate_of || c.publish_status === "withdrawn" || blocked.get(c.id) === "all") {
        excluded++;
        remove.push(c.id);
        continue;
      }
      const co = c.company_id ? company.get(c.company_id) : undefined;
      const ref = contactRef(c.id);
      const present = [
        ...(has.has(`${ref}|work_email`) || has.has(`${ref}|personal`) ? ["email"] : []),
        ...(has.has(`${ref}|work_email`) ? ["work_email"] : []),
        ...(has.has(`${ref}|direct_phone`) ? ["direct_phone"] : []),
        ...(c.linkedin_slug ? ["linkedin"] : []),
        ...(co && has.has(`${companyRef(co.id)}|switchboard`) ? ["company_phone"] : []),
        ...(c.email_status_source === "verified" ? ["email_reported_verified"] : []),
      ];
      out.push({ contactId: c.id, name: c.full_name, title: c.title, companyId: co && !co.duplicate_of ? co.id : null, companyName: co?.name ?? null, seniority: c.seniority, function: c.function, department: c.department, country: c.country, emirate: c.emirate, placeId: c.place_id, industry: co?.industry ? normalizeTerm(co.industry) : null, sizeBand: co?.size_band ?? null, companyEmployees: co?.employees ?? null, flags: bitsOf(PEOPLE_FLAG_BITS, present), tech: techOf(co) });
    }
    const coDocs: CompanyDoc[] = cos
      .filter((co) => !co.duplicate_of && co.publish_status !== "withdrawn" && !companiesDone.has(co.id))
      .map((co) => {
        companiesDone.add(co.id);
        const socials = decodeSocials(co.socials).map((s) => s.network);
        const present = [...(co.website ? ["website"] : []), ...(co.linkedin_slug ? ["linkedin"] : []), ...(has.has(`${companyRef(co.id)}|switchboard`) ? ["phone"] : []), ...(has.has(`${companyRef(co.id)}|generic_email`) ? ["generic_email"] : []), ...socials];
        return { companyId: co.id, name: co.name, domain: co.domain, industry: co.industry ? normalizeTerm(co.industry) : null, sizeBand: co.size_band, employees: co.employees, annualRevenue: co.annual_revenue, foundedYear: co.founded_year, companyType: co.company_type, hqCountry: co.hq_country, hqEmirate: co.hq_emirate, hqPlaceId: co.hq_place_id, flags: bitsOf(COMPANY_FLAG_BITS, present) };
      });
    const published = out.map((d) => d.contactId);
    const stmts = [
      ...removeB2BStatements(deps.b2b, "people", remove),
      ...(await companyStatements(deps.b2b, coDocs, at)),
      ...(await peopleStatements(deps.b2b, out, at)),
      companyPeopleStatement(deps.b2b, companyIds),
      deps.b2b.prepare("UPDATE contacts SET publish_status = 'published', version = version + 1, updated_at = ?2 WHERE id IN (SELECT value FROM json_each(?1)) AND publish_status = 'draft'").bind(j(published), at),
      deps.b2b.prepare("UPDATE companies SET publish_status = 'published', version = version + 1, updated_at = ?2 WHERE id IN (SELECT value FROM json_each(?1)) AND publish_status = 'draft'").bind(j(coDocs.map((d) => d.companyId)), at),
      b2bVersionBump(deps.b2b),
    ];
    await deps.b2b.batch(stmts);
    return { next: cs[cs.length - 1].id, people: published.length, excluded };
}

/** A company's tag ids (stored as a JSON list); anything malformed counts as none. */
function tagList(raw: string | null): number[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : [];
  } catch {
    return [];
  }
}
