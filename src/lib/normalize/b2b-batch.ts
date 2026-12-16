// Normalise step for B2B imports (Phase 3.3, C-53/C-54; schema docs/architecture/b2b-schema.md).
// Staged rows (one person + their company per row) → draft contacts and companies in the B2B database,
// contact points and links in the identity database. Built for throughput: a chunk costs a fixed number
// of round trips whatever its size (every multi-row write is one statement over a JSON list).
//
// Per chunk, in this order (D1 is atomic within one database only):
//   1. suppression check for every record, profile and contact value (one call; fails closed)
//   2. three reads in parallel: contacts, companies, contact points with their current owners
//   3. matching (in memory). Never merges on a name: an exact LinkedIn profile or work email plus a
//      similar name joins an existing record; anything weaker becomes a review group.
//   4. identity DB: contact points, links, closed links, review groups (one atomic batch; idempotent)
//   5. private R2: per-field provenance detail (before the rows that point to it)
//   6. B2B DB: tags, companies, contacts, employment history, provenance AND the checkpoint, in one
//      atomic batch. A crash before it repeats the chunk; every step above is idempotent.
// Drafts are never searchable or exportable. Publishing is a separate, approved step.

import { auditStatement } from "@/lib/audit/log";
import type { Db, DbStatement } from "@/lib/db/types";
import { dedupCandidates, dedupKey, encryptValue, type ContactKeys, type ContactKind } from "@/lib/identity/crypto";
import { groupStatements } from "@/lib/identity/group-writes";
import { deterministicId } from "@/lib/identity/ids";
import type { JobMapping } from "@/lib/imports/mapping";
import { hmacHex } from "@/lib/privacy/keys";
import { checkSubjects, type PrivacyCtx, type Subject } from "@/lib/privacy/suppression";
import { similarity } from "@/lib/reference/geography";
import { sourceKey } from "@/lib/sources/key";
import { normalizeB2B, type B2BContactPoint, type B2BDraft, type CompanyDraft, type Tag } from "./b2b";
import { REAL_DATA_PROCESSING_APPROVED, type BatchStatus } from "./batch";
import { encodeSocials } from "./compact";
import { encodeDetail, type DetailStore } from "./provenance-store";
import { referenceIndexes } from "./reference-cache";
import { RULESET_VERSION } from "./rules";

export type B2BDeps = { core: Db; b2b: Db; identity: Db; contactKeys: ContactKeys; privacy: PrivacyCtx; history: DetailStore; actor: string; now?: () => Date };

export type B2BCounts = {
  records: number;
  unchanged: number;
  contactsCreated: number;
  contactsUpdated: number;
  contactsLinked: number;
  companiesCreated: number;
  companiesUpdated: number;
  roleChanges: number;
  olderObservations: number;
  alreadyPublished: number;
  skippedNoPerson: number;
  suppressedRecords: number;
  suppressedContacts: number;
  contactPoints: number;
  newContactPoints: number;
  recycledEmails: number;
  groupMembers: number;
  problems: Record<string, number>;
};
const EMPTY: B2BCounts = { records: 0, unchanged: 0, contactsCreated: 0, contactsUpdated: 0, contactsLinked: 0, companiesCreated: 0, companiesUpdated: 0, roleChanges: 0, olderObservations: 0, alreadyPublished: 0, skippedNoPerson: 0, suppressedRecords: 0, suppressedContacts: 0, contactPoints: 0, newContactPoints: 0, recycledEmails: 0, groupMembers: 0, problems: {} };

/** Contact links and review groups name B2B entities like this (and suppression uses `b2b:contact:<id>`). */
export const contactRef = (id: string) => `b2b:${id}`;
export const companyRef = (id: string) => `b2b:${id}`;

const j = (v: unknown) => JSON.stringify(v);
const iso = (deps: { now?: () => Date }) => (deps.now?.() ?? new Date()).toISOString();

export function b2bDetailKey(sourceKey: string, jobId: string, ruleVersion: number, part: number): string {
  return `provenance/b2b/${sourceKey}/${jobId}/r${ruleVersion}/${part}.ndjson.gz`;
}

/**
 * Dictionary ids for keywords and technologies: small sequential numbers (a company holds ~35 of them,
 * so short ids matter for storage). Each isolate remembers the ids it has seen; only names it hasn't
 * seen cost a read, and only names nobody has stored cost a write.
 */
const tagCache = new WeakMap<Db, Map<string, number>>();
export async function tagIds(b2b: Db, tags: Iterable<Pick<Tag, "kind" | "name" | "label">>): Promise<Map<string, number>> {
  let known = tagCache.get(b2b);
  if (!known) tagCache.set(b2b, (known = new Map()));
  const key = (t: { kind: string; name: string }) => `${t.kind}\u0000${t.name}`;
  const want = new Map<string, Pick<Tag, "kind" | "name" | "label">>();
  for (const t of tags) if (!known.has(key(t))) want.set(key(t), t);
  const look = async (list: Pick<Tag, "kind" | "name" | "label">[]) => {
    if (!list.length) return;
    const { results } = await b2b
      .prepare("SELECT id, kind, name FROM tags WHERE (kind, name) IN (SELECT value->>0, value->>1 FROM json_each(?))")
      .bind(j(list.map((t) => [t.kind, t.name])))
      .all<{ id: number; kind: string; name: string }>();
    for (const r of results) {
      known!.set(key(r), r.id);
      want.delete(key(r));
    }
  };
  await look([...want.values()]);
  if (want.size) {
    const { results } = await b2b
      .prepare("INSERT INTO tags (kind, name, label) SELECT value->>0, value->>1, value->>2 FROM json_each(?) WHERE true ON CONFLICT DO NOTHING RETURNING id, kind, name")
      .bind(j([...want.values()].map((t) => [t.kind, t.name, t.label])))
      .all<{ id: number; kind: string; name: string }>();
    for (const r of results) {
      known.set(key(r), r.id);
      want.delete(key(r));
    }
    await look([...want.values()]); // stored meanwhile by another run
  }
  return known;
}

export async function startB2BNormalize(deps: { core: Db; b2b: Db; now?: () => Date }, jobId: string, actor: string): Promise<{ ok: true; batchId: string; status: BatchStatus } | { ok: false; error: string }> {
  const job = await deps.core
    .prepare("SELECT j.id, j.status, j.source_id, s.product, s.data_kind FROM import_jobs j JOIN data_sources s ON s.id = j.source_id WHERE j.id = ?")
    .bind(jobId)
    .first<{ id: string; status: string; source_id: string; product: string; data_kind: string }>();
  if (!job) return { ok: false, error: "Import not found." };
  // C-49 / L3: storing contact values in the identity database is real personal data processing.
  if (job.data_kind !== "synthetic" && !REAL_DATA_PROCESSING_APPROVED)
    return { ok: false, error: "This is a real dataset. Contact-level processing of real data waits for the legal review (L3); only synthetic test data can be normalised for now." };
  if (job.product !== "b2b") return { ok: false, error: "This isn't a B2B import." };
  if (job.status !== "completed") return { ok: false, error: "Only a completed import can be normalised." };
  const batchId = await deterministicId("nb", jobId, String(RULESET_VERSION));
  const at = iso(deps);
  const existing = await deps.b2b.prepare("SELECT status FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<{ status: BatchStatus }>();
  if (existing && !["failed", "cancelled"].includes(existing.status)) return { ok: true, batchId, status: existing.status };
  await deps.b2b
    .prepare(
      `INSERT INTO normalize_batches (batch_id, source_id, job_id, rule_version, status, counts, created_at, updated_at) VALUES (?, ?, ?, ?, 'running', ?, ?, ?)
       ON CONFLICT (batch_id) DO UPDATE SET status = 'running', error = NULL, updated_at = excluded.updated_at WHERE normalize_batches.status IN ('failed','cancelled')`,
    )
    .bind(batchId, job.source_id, jobId, RULESET_VERSION, j(EMPTY), at, at)
    .run();
  await auditStatement(deps.core, { actor, action: "datamgmt.normalize_started", targetType: "import_job", targetId: jobId, detail: { batchId, ruleVersion: RULESET_VERSION, resumed: !!existing, product: "b2b" } }, at).run();
  return { ok: true, batchId, status: "running" };
}

type Staged = { id: number; record_key: string; fields: string; file_id: string; row_number: number };
type BatchRow = { batch_id: string; source_id: string; job_id: string; rule_version: number; status: BatchStatus; next_staged_id: number; counts: string };
type CompanyRow = { id: string; name: string; name_normalized: string; alt_name: string | null; domain: string | null; linkedin_slug: string | null; website: string | null; industry: string | null; industry_code: string | null; employees: number | null; size_band: string | null; annual_revenue: number | null; founded_year: number | null; hq_country: string | null; hq_emirate: string | null; hq_place_id: string | null; hq_city: string | null; hq_address: string | null; description: string | null; socials: string | null; tag_ids: string | null; publish_status: string };
type ContactRow = { id: string; name_normalized: string; linkedin_slug: string | null; company_id: string | null; title: string | null; record_hash: string | null; publish_status: string; role_seen_from: string; first_seen_at: string; last_seen_at: string };
type CpRow = { id: string; dedup_key: string; value_enc: string; owner_type: string | null; owner_ref: string | null; role: string | null };

/** Columns filled from a company draft; an existing value is never replaced automatically (newest ≠ most accurate). */
const COMPANY_COLUMNS = ["name", "name_normalized", "alt_name", "domain", "linkedin_slug", "website", "industry", "industry_code", "employees", "size_band", "annual_revenue", "founded_year", "hq_country", "hq_emirate", "hq_place_id", "hq_city", "hq_address", "description", "socials", "tag_ids"] as const;
type CompanyValues = Record<(typeof COMPANY_COLUMNS)[number], string | number | null>;
const CONTACT_COLUMNS = ["first_name", "last_name", "full_name", "name_normalized", "linkedin_slug", "company_id", "title", "title_normalized", "seniority", "seniority_method", "function", "function_method", "department", "department_method", "country", "emirate", "place_id", "city", "email_status_source"] as const;

function companyValues(c: CompanyDraft, ids: Map<string, number>): CompanyValues {
  const tags = c.tags.length ? j(c.tags.map((t) => ids.get(`${t.kind}\u0000${t.name}`)).filter((x) => x !== undefined)) : null;
  return {
    name: c.name.slice(0, 300),
    name_normalized: c.nameNormalized,
    alt_name: c.altName,
    domain: c.domain,
    linkedin_slug: c.linkedinSlug,
    website: c.website,
    industry: c.industry,
    industry_code: c.industryCode,
    employees: c.employees,
    size_band: c.sizeBand,
    annual_revenue: c.annualRevenue,
    founded_year: c.foundedYear,
    hq_country: c.hqCountry,
    hq_emirate: c.hqEmirate,
    hq_place_id: c.hqPlaceId,
    hq_city: c.hqCity,
    hq_address: c.hqAddress,
    description: c.description?.slice(0, 2000) ?? null,
    socials: c.socials.length ? encodeSocials(c.socials) : null,
    tag_ids: tags,
  };
}

type GroupSignal = "same_name" | "shared_domain" | "shared_phone" | "shared_email" | "shared_linkedin";
type Plan = {
  s: Staged;
  d: B2BDraft;
  contactId: string;
  mode: "new" | "own" | "linked";
  linkMethod: "own" | "linkedin" | "email";
  companyId: string | null;
  points: (B2BContactPoint & { cpId: string })[];
  recordHash: string;
  roleChange: boolean;
  older: boolean;
  /** This source's own record, seen before with the same content. */
  unchanged: boolean;
};

/** Processes the next chunk. Returns done = true once every staged record of the import is normalised. */
export async function normalizeB2BChunk(deps: B2BDeps, batchId: string, limit = 250): Promise<{ done: boolean; processed: number }> {
  const at = iso(deps);
  const batch = await deps.b2b.prepare("SELECT batch_id, source_id, job_id, rule_version, status, next_staged_id, counts FROM normalize_batches WHERE batch_id = ?").bind(batchId).first<BatchRow>();
  if (!batch) throw new Error("Normalisation batch not found");
  if (batch.status !== "running") return { done: true, processed: 0 };
  const [{ results: rows }, ctx] = await Promise.all([
    deps.b2b.prepare("SELECT id, record_key, fields, file_id, row_number FROM staged_records WHERE job_id = ? AND id > ? ORDER BY id LIMIT ?").bind(batch.job_id, batch.next_staged_id, limit).all<Staged>(),
    loadContext(deps.core, batch.job_id),
  ]);
  if (!rows.length) {
    await finishB2BNormalize(deps, batch, at);
    return { done: true, processed: 0 };
  }
  const src = batch.source_id;
  const sk = sourceKey(src);
  // When our files showed these facts: the import's own date (never an assumed employment date).
  const observedAt = ctx.observedAt;
  const counts: B2BCounts = { ...EMPTY, problems: {} };
  const dedupKeyBytes = deps.contactKeys.dedup.keys.get(deps.contactKeys.dedup.current)!;

  // 1. Normalise and check suppression (one call for the chunk; throws = fail closed).
  const drafts = rows.map((s) => {
    const fields = JSON.parse(s.fields) as Record<string, unknown>;
    return { s, fields, d: normalizeB2B(fields, ctx.normalize) };
  });
  const ownIds = await Promise.all(drafts.map(({ s }) => deterministicId("ct", src, s.record_key)));
  const subjects = new Map<string, Subject>();
  for (const [i, { s, fields, d }] of drafts.entries()) {
    const linkedin = typeof fields["person.linkedin_url"] === "string" ? [{ kind: "linkedin" as const, value: fields["person.linkedin_url"] as string }] : [];
    subjects.set(`r:${s.id}`, { sourceRecords: [`${src}:${s.record_key}`, `${sk}:${s.record_key}`], contactIds: [`b2b:contact:${ownIds[i]}`], identifiers: linkedin });
    for (const p of d.points) subjects.set(`i:${p.kind}:${p.value}`, { identifiers: [{ kind: p.kind, value: p.value }] });
  }
  const candidatesByValue = new Map<string, string[]>();
  for (const { d } of drafts)
    for (const p of d.points) {
      const k = `${p.kind}:${p.value}`;
      if (!candidatesByValue.has(k)) candidatesByValue.set(k, await dedupCandidates(deps.contactKeys, p.kind as ContactKind, p.value));
    }
  const allKeys = [...candidatesByValue.values()].flat();
  const contactSlugs = [...new Set(drafts.map(({ d }) => d.contact?.linkedinSlug).filter((v): v is string => !!v))];
  const co = drafts.map(({ d }) => d.company).filter((c): c is CompanyDraft => !!c);
  const coSlugs = [...new Set(co.map((c) => c.linkedinSlug).filter((v): v is string => !!v))];
  const coDomains = [...new Set(co.map((c) => c.domain).filter((v): v is string => !!v))];
  const coNames = [...new Set(co.map((c) => c.nameNormalized).filter(Boolean))];

  // 2. Suppression and the three reads, in parallel.
  const [blocked, { results: contactRows }, { results: companyRows }, { results: cpRows }] = await Promise.all([
    checkSubjects(deps.privacy, subjects),
    deps.b2b
      .prepare(
        `SELECT id, name_normalized, linkedin_slug, company_id, title, record_hash, publish_status, role_seen_from, first_seen_at, last_seen_at FROM contacts
         WHERE id IN (SELECT value FROM json_each(?1)) OR linkedin_slug IN (SELECT value FROM json_each(?2))`,
      )
      .bind(j(ownIds), j(contactSlugs))
      .all<ContactRow>(),
    deps.b2b
      .prepare(
        `SELECT id, ${COMPANY_COLUMNS.join(", ")}, publish_status FROM companies
         WHERE (linkedin_slug IN (SELECT value FROM json_each(?1)) OR domain IN (SELECT value FROM json_each(?2)) OR name_normalized IN (SELECT value FROM json_each(?3))) AND publish_status <> 'withdrawn' LIMIT 5000`,
      )
      .bind(j(coSlugs), j(coDomains), j(coNames))
      .all<CompanyRow>(),
    allKeys.length
      ? deps.identity
          .prepare(
            `SELECT c.id, c.dedup_key, c.value_enc, l.owner_type, l.owner_ref, l.role FROM contact_points c
             LEFT JOIN contact_links l ON l.contact_point_id = c.id AND l.owner_type IN ('contact','company') AND l.valid_to IS NULL
             WHERE c.dedup_key IN (SELECT value FROM json_each(?))`,
          )
          .bind(j(allKeys))
          .all<CpRow>()
      : Promise.resolve({ results: [] as CpRow[] }),
  ]);

  const contacts = new Map(contactRows.map((r) => [r.id, r]));
  const contactsBySlug = new Map<string, ContactRow[]>();
  for (const r of contactRows) if (r.linkedin_slug) contactsBySlug.set(r.linkedin_slug, [...(contactsBySlug.get(r.linkedin_slug) ?? []), r]);
  const companies = new Map(companyRows.map((r) => [r.id, r]));
  const cpByKey = new Map<string, string>();
  const erased = new Set<string>();
  const owners = new Map<string, { type: string; ref: string; role: string }[]>(); // cp id → current B2B owners
  for (const r of cpRows) {
    cpByKey.set(r.dedup_key, r.id);
    if (r.value_enc === "") erased.add(r.id);
    if (r.owner_ref) owners.set(r.id, [...(owners.get(r.id) ?? []), { type: r.owner_type!, ref: r.owner_ref, role: r.role! }]);
  }

  // Contact point ids: existing ones, or deterministic new ones (computed now so matching can use them).
  const idStmts: DbStatement[] = [];
  const cpIdByValue = new Map<string, string>();
  const newPoints: unknown[][] = [];
  const cpOf = async (p: B2BContactPoint) => {
    const k = `${p.kind}:${p.value}`;
    const known = cpIdByValue.get(k);
    if (known) return known;
    const existing = candidatesByValue.get(k)!.map((h) => cpByKey.get(h)).find(Boolean);
    let id: string;
    if (existing) {
      id = existing;
      if (erased.has(existing)) {
        // Erased earlier and permitted again (this chunk's suppression check passed): stored again.
        const enc = await encryptValue(deps.contactKeys, p.kind as ContactKind, p.value);
        idStmts.push(deps.identity.prepare("UPDATE contact_points SET value_enc = ?, enc_key_version = ?, updated_at = ? WHERE id = ? AND value_enc = ''").bind(enc.enc, enc.version, at, existing));
      }
    } else {
      const dk = await dedupKey(deps.contactKeys, p.kind as ContactKind, p.value);
      const enc = await encryptValue(deps.contactKeys, p.kind as ContactKind, p.value);
      id = await deterministicId("cp", dk.key);
      newPoints.push([id, p.kind, dk.key, dk.version, enc.enc, enc.version, p.kind === "phone" ? p.lineType : null, p.kind === "phone" ? p.country : null, p.kind === "email" ? p.emailDomain : null]);
      counts.newContactPoints++;
    }
    cpIdByValue.set(k, id);
    return id;
  };

  // Keyword and technology ids (usually all known already: no round trip).
  const tagIdMap = await tagIds(deps.b2b, drafts.flatMap(({ d }) => d.company?.tags ?? []));

  // 3. Matching.
  const groups = new Map<string, { entity: "contact" | "company"; signal: GroupSignal; value: string; refs: Set<string> }>();
  const group = (entity: "contact" | "company", signal: GroupSignal, value: string, refs: string[]) => {
    const k = `${entity}|${signal}|${value}`;
    if (!groups.has(k)) groups.set(k, { entity, signal, value, refs: new Set() });
    for (const r of refs) groups.get(k)!.refs.add(r);
  };
  const companyWrites = new Map<string, { values: CompanyValues; isNew: boolean }>();
  const pool: CompanyRow[] = [...companyRows];

  async function resolveCompany(c: CompanyDraft, s: Staged): Promise<string> {
    const values = companyValues(c, tagIdMap);
    const similar = (r: CompanyRow, min: number) => similarity(r.name_normalized, c.nameNormalized) >= min || (!!r.alt_name && similarity(r.alt_name.toLowerCase(), c.nameNormalized) >= min);
    let hit: CompanyRow | undefined;
    if (c.linkedinSlug) {
      const same = pool.filter((r) => r.linkedin_slug === c.linkedinSlug);
      hit = same.find((r) => similar(r, 0.5) || (!!c.domain && r.domain === c.domain));
      if (!hit && same.length) group("company", "shared_linkedin", c.linkedinSlug, same.map((r) => companyRef(r.id)));
    }
    if (!hit && c.domain) {
      // A shared domain alone is never enough (groups, subsidiaries, hosting): the profile must not
      // conflict and the name must be similar.
      hit = pool.find((r) => r.domain === c.domain && (!r.linkedin_slug || !c.linkedinSlug || r.linkedin_slug === c.linkedinSlug) && similar(r, 0.6));
    }
    let id: string;
    if (hit) id = hit.id;
    else {
      id = await deterministicId("co", c.linkedinSlug ? `li:${c.linkedinSlug}` : c.domain ? `dom:${c.domain}|${c.nameNormalized}` : `src:${src}|${s.record_key}`);
      if (!companies.has(id) && !companyWrites.has(id)) {
        const row = { id, ...values, publish_status: "draft" } as unknown as CompanyRow;
        pool.push(row);
        companies.set(id, row);
        companyWrites.set(id, { values, isNew: true });
        counts.companiesCreated++;
      } else hit = companies.get(id);
    }
    // Review signals: other companies with the same domain or the same name (never merged).
    const ref = companyRef(id);
    if (c.domain) {
      const others = pool.filter((r) => r.domain === c.domain && r.id !== id);
      if (others.length) group("company", "shared_domain", c.domain, [ref, ...others.map((r) => companyRef(r.id))]);
    }
    const sameName = pool.filter((r) => r.name_normalized === c.nameNormalized && r.id !== id);
    if (sameName.length) group("company", "same_name", c.nameNormalized, [ref, ...sameName.map((r) => companyRef(r.id))]);
    // Existing company: fill empty fields only; published companies are refreshed in a later, reviewed step.
    if (hit && hit.publish_status === "draft" && !companyWrites.get(id)?.isNew) {
      const fill = Object.fromEntries(COMPANY_COLUMNS.filter((k) => hit![k] === null && values[k] !== null).map((k) => [k, values[k]]));
      if (Object.keys(fill).length) {
        const prev = companyWrites.get(id)?.values ?? ({} as CompanyValues);
        companyWrites.set(id, { values: { ...prev, ...fill } as CompanyValues, isNew: false });
        Object.assign(hit, fill);
      }
    }
    return id;
  }

  const plans: Plan[] = [];
  const closeLinks: { cpId: string; ref: string }[] = [];
  const closeOthers: { ref: string; keep: string[] }[] = [];
  for (const [i, { s, d }] of drafts.entries()) {
    counts.records++;
    for (const p of d.problems) counts.problems[`${p.field}: ${p.code}`] = (counts.problems[`${p.field}: ${p.code}`] ?? 0) + 1;
    const rb = blocked.get(`r:${s.id}`);
    if (rb === "all") {
      counts.suppressedRecords++;
      continue;
    }
    if (!d.contact) {
      counts.skippedNoPerson++;
      continue;
    }
    const kept = d.points.filter((p) => {
      const fieldBlocked = rb instanceof Set && rb.has(p.kind);
      const valueBlocked = blocked.get(`i:${p.kind}:${p.value}`) === "all";
      if (fieldBlocked || valueBlocked) counts.suppressedContacts++;
      return !fieldBlocked && !valueBlocked;
    });
    const companyId = d.company ? await resolveCompany(d.company, s) : null;
    const points = await Promise.all(kept.map(async (p) => ({ ...p, cpId: await cpOf(p) })));

    // Which contact: this source's own record, or an existing one by exact profile or work email.
    const ownId = ownIds[i];
    let mode: Plan["mode"] = contacts.has(ownId) ? "own" : "new";
    let linkMethod: Plan["linkMethod"] = "own";
    let contactId = ownId;
    const c = d.contact;
    if (mode === "new" && c.linkedinSlug) {
      const same = (contactsBySlug.get(c.linkedinSlug) ?? []).filter((r) => r.id !== ownId);
      const hit = same.find((r) => similarity(r.name_normalized, c.nameNormalized) >= 0.5);
      if (hit) {
        mode = "linked";
        linkMethod = "linkedin";
        contactId = hit.id;
      } else if (same.length) group("contact", "shared_linkedin", c.linkedinSlug, [contactRef(ownId), ...same.map((r) => contactRef(r.id))]);
    }
    const work = points.find((p) => p.role === "work_email");
    if (work) {
      const holders = (owners.get(work.cpId) ?? []).filter((o) => o.type === "contact" && o.role === "work_email" && o.ref !== contactRef(contactId));
      for (const h of holders) {
        const other = contacts.get(h.ref.slice(4));
        const bothProfiles = !!(other?.linkedin_slug && c.linkedinSlug && other.linkedin_slug !== c.linkedinSlug);
        if (mode === "new" && !bothProfiles && other && similarity(other.name_normalized, c.nameNormalized) >= 0.7) {
          mode = "linked";
          linkMethod = "email";
          contactId = other.id;
          continue;
        }
        // A work address now on a different person: the earlier holding ends here (recycled mailbox).
        if (bothProfiles) {
          closeLinks.push({ cpId: work.cpId, ref: h.ref });
          counts.recycledEmails++;
        }
        group("contact", "shared_email", work.cpId, [contactRef(contactId), h.ref]);
      }
    }
    const existing = contacts.get(contactId);
    if (existing && existing.publish_status !== "draft") {
      counts.alreadyPublished++; // refreshing published records is a later, reviewed step
      continue;
    }
    // Keyed fingerprint of everything this record contributes: unchanged records write nothing new.
    const recordHash = (await hmacHex(dedupKeyBytes, j({ v: d.ruleVersion, c: d.contact, co: companyId, p: points.map((p) => [p.kind, p.value, p.role]) }))).slice(0, 32);
    const older = !!existing && observedAt < existing.last_seen_at;
    const roleChange = mode === "own" && !!existing && !older && (existing.company_id !== companyId || (existing.title ?? null) !== (c.title ?? null));
    if (older) counts.olderObservations++;
    const unchanged = mode === "own" && existing?.record_hash === recordHash;
    if (unchanged) counts.unchanged++;
    else if (mode === "own" && !older) counts.contactsUpdated++;
    else if (mode === "linked") counts.contactsLinked++;
    else counts.contactsCreated++;
    if (roleChange) {
      counts.roleChanges++;
      closeOthers.push({ ref: contactRef(contactId), keep: points.filter((p) => p.role === "work_email").map((p) => p.cpId) });
    }
    plans.push({ s, d, contactId, mode, linkMethod, companyId, points, recordHash, roleChange, older, unchanged });
    if (mode === "new") {
      const row: ContactRow = { id: contactId, name_normalized: c.nameNormalized, linkedin_slug: c.linkedinSlug, company_id: companyId, title: c.title, record_hash: recordHash, publish_status: "draft", role_seen_from: observedAt, first_seen_at: observedAt, last_seen_at: observedAt };
      contacts.set(contactId, row);
      if (c.linkedinSlug) contactsBySlug.set(c.linkedinSlug, [...(contactsBySlug.get(c.linkedinSlug) ?? []), row]);
    }
    // Later rows in this chunk see these links as current.
    for (const p of points) {
      const ref = p.owner === "contact" ? contactRef(contactId) : companyRef(companyId!);
      const list = owners.get(p.cpId) ?? [];
      if (!list.some((o) => o.ref === ref && o.role === p.role)) owners.set(p.cpId, [...list, { type: p.owner, ref, role: p.role }]);
    }
  }
  counts.contactPoints = cpIdByValue.size;

  // Shared switchboards: one company number on several companies is a review group (not a merge).
  for (const [cp, list] of owners) {
    const cos = list.filter((o) => o.type === "company" && o.role === "switchboard");
    if (cos.length >= 2) group("company", "shared_phone", cp, cos.map((o) => o.ref));
  }

  // 4. Identity DB: one atomic batch.
  if (newPoints.length)
    idStmts.push(
      deps.identity
        .prepare(
          `INSERT INTO contact_points (id, kind, dedup_key, dedup_key_version, value_enc, enc_key_version, line_type, country, email_domain, format_status, created_at, updated_at)
           SELECT value->>0, value->>1, value->>2, value->>3, value->>4, value->>5, value->>6, value->>7, value->>8, 'valid', ?2, ?2 FROM json_each(?1) WHERE true ON CONFLICT (dedup_key) DO NOTHING`,
        )
        .bind(j(newPoints), at),
    );
  const links: unknown[][] = [];
  for (const p of plans)
    for (const pt of p.points)
      if (!p.older || pt.owner === "company")
        links.push([pt.cpId, pt.owner, pt.owner === "contact" ? contactRef(p.contactId) : companyRef(p.companyId!), pt.role, p.s.record_key]);
  if (links.length)
    idStmts.push(
      deps.identity
        .prepare(
          `INSERT INTO contact_links (contact_point_id, owner_type, owner_ref, role, source_id, source_record_key, valid_from, created_at)
           SELECT value->>0, value->>1, value->>2, value->>3, ?2, value->>4, ?3, ?4 FROM json_each(?1) WHERE true ON CONFLICT DO NOTHING`,
        )
        .bind(j(links), sk, observedAt, at),
    );
  // A recycled address: the earlier holder's link ends when our files first show the new holder.
  for (const c of closeLinks)
    idStmts.push(deps.identity.prepare("UPDATE contact_links SET valid_to = ? WHERE contact_point_id = ? AND owner_type = 'contact' AND owner_ref = ? AND role = 'work_email' AND valid_to IS NULL").bind(observedAt, c.cpId, c.ref));
  // A role change: the person's earlier work addresses are no longer current.
  for (const c of closeOthers)
    idStmts.push(
      deps.identity
        .prepare("UPDATE contact_links SET valid_to = ? WHERE owner_ref = ? AND owner_type = 'contact' AND role = 'work_email' AND valid_to IS NULL AND contact_point_id NOT IN (SELECT value FROM json_each(?))")
        .bind(observedAt, c.ref, j(c.keep)),
    );
  const real = [...groups.values()].filter((g) => g.refs.size >= 2);
  for (const g of real) counts.groupMembers += g.refs.size;
  idStmts.push(...groupStatements(deps.identity, await Promise.all(real.map(async (g) => ({ id: await deterministicId("mg", g.entity, g.signal, g.value), entityType: g.entity, signal: g.signal, refs: [...g.refs] }))), at));
  if (idStmts.length) await deps.identity.batch(idStmts);

  // 5. Per-field provenance detail to private R2, before the rows that point to it.
  const part = rows[0].id;
  const changed = plans.filter((p) => !p.unchanged);
  if (changed.length) {
    const detail = [];
    for (const p of changed) {
      const fields: Record<string, { c: string | null; h: string }> = {};
      for (const [k, v] of Object.entries(JSON.parse(p.s.fields) as Record<string, unknown>))
        if (v !== null && v !== "" && !k.endsWith("_match")) fields[k] = { c: ctx.headerOf.get(k) ?? null, h: (await hmacHex(dedupKeyBytes, j(v))).slice(0, 16) };
      detail.push({ entity_id: p.contactId, company_id: p.companyId, source_id: sk, staged_record_id: p.s.id, fields });
    }
    await deps.history.put(b2bDetailKey(sk, batch.job_id, batch.rule_version, part), await encodeDetail(detail as never));
  }

  // 6. B2B DB: one atomic batch, checkpoint included.
  const stmts: DbStatement[] = [];
  const newCompanies = [...companyWrites].filter(([, w]) => w.isNew).map(([id, w]) => ({ id, ...w.values }));
  if (newCompanies.length)
    stmts.push(
      deps.b2b
        .prepare(
          `INSERT INTO companies (id, ${COMPANY_COLUMNS.join(", ")}, batch_id, rule_version, created_at, updated_at)
           SELECT value->>'id', ${COMPANY_COLUMNS.map((k) => `value->>'${k}'`).join(", ")}, ?2, ?3, ?4, ?4 FROM json_each(?1) WHERE true ON CONFLICT (id) DO NOTHING`,
        )
        .bind(j(newCompanies), batch.batch_id, batch.rule_version, at),
    );
  const fills = [...companyWrites].filter(([, w]) => !w.isNew).map(([id, w]) => ({ id, ...w.values }));
  if (fills.length)
    stmts.push(
      deps.b2b
        .prepare(
          `UPDATE companies SET ${COMPANY_COLUMNS.map((k) => `${k} = COALESCE(${k}, (SELECT value->>'${k}' FROM json_each(?1) WHERE value->>'id' = companies.id))`).join(", ")},
             version = version + 1, updated_at = ?2
           WHERE id IN (SELECT value->>'id' FROM json_each(?1)) AND publish_status = 'draft'`,
        )
        .bind(j(fills), at),
    );
  counts.companiesUpdated += fills.length;

  const contactValues = (p: Plan) => {
    const c = p.d.contact!;
    return { id: p.contactId, first_name: c.firstName, last_name: c.lastName, full_name: c.fullName.slice(0, 300), name_normalized: c.nameNormalized, linkedin_slug: c.linkedinSlug, company_id: p.companyId, title: c.title?.slice(0, 300) ?? null, title_normalized: c.titleNormalized, seniority: c.seniority, seniority_method: c.seniorityMethod, function: c.function, function_method: c.functionMethod, department: c.department, department_method: c.departmentMethod, country: c.country, emirate: c.emirate, place_id: c.placeId, city: c.city, email_status_source: c.emailStatusSource, record_key: p.s.record_key, record_hash: p.recordHash };
  };
  const inserts = plans.filter((p) => p.mode === "new").map(contactValues);
  if (inserts.length)
    stmts.push(
      deps.b2b
        .prepare(
          `INSERT INTO contacts (id, ${CONTACT_COLUMNS.join(", ")}, role_seen_from, first_seen_at, last_seen_at, origin_source_id, origin_record_key, record_hash, batch_id, rule_version, created_at, updated_at)
           SELECT value->>'id', ${CONTACT_COLUMNS.map((k) => `value->>'${k}'`).join(", ")}, ?2, ?2, ?2, ?3, value->>'record_key', value->>'record_hash', ?4, ?5, ?6, ?6 FROM json_each(?1) WHERE true
           ON CONFLICT (id) DO NOTHING`,
        )
        .bind(j(inserts), observedAt, sk, batch.batch_id, batch.rule_version, at),
    );
  // Earlier roles: written only when a newer file shows a different company or title. The dates say
  // when our files showed the earlier role, never when the person joined or left.
  const history = plans
    .filter((p) => p.roleChange)
    .map((p) => {
      const e = contacts.get(p.contactId)!;
      return [p.contactId, e.role_seen_from, e.last_seen_at, e.company_id, e.title];
    });
  if (history.length)
    stmts.push(
      deps.b2b
        .prepare("INSERT INTO employment_history (contact_id, seen_from, seen_until, company_id, title, source_id) SELECT value->>0, value->>1, value->>2, value->>3, value->>4, ?2 FROM json_each(?1) WHERE true ON CONFLICT DO NOTHING")
        .bind(j(history), sk),
    );
  // Changed own records (a re-export of this source): current values replaced, except admin
  // corrections, which always win. An older file never replaces newer values.
  const updates = plans.filter((p) => p.mode === "own" && !p.older && !p.unchanged).map((p) => ({ ...contactValues(p), role_change: p.roleChange ? 1 : 0 }));
  if (updates.length)
    stmts.push(
      deps.b2b
        .prepare(
          `UPDATE contacts SET ${CONTACT_COLUMNS.map(
            (k) => `${k} = CASE WHEN EXISTS (SELECT 1 FROM b2b_corrections WHERE entity_type = 'contact' AND entity_id = contacts.id AND field = '${k}') THEN ${k} ELSE (SELECT value->>'${k}' FROM json_each(?1) WHERE value->>'id' = contacts.id) END`,
          ).join(", ")},
             role_seen_from = CASE WHEN (SELECT value->>'role_change' FROM json_each(?1) WHERE value->>'id' = contacts.id) = 1 THEN ?2 ELSE role_seen_from END,
             record_hash = (SELECT value->>'record_hash' FROM json_each(?1) WHERE value->>'id' = contacts.id),
             last_seen_at = MAX(last_seen_at, ?2), batch_id = ?3, rule_version = ?4, version = version + 1, updated_at = ?5
           WHERE id IN (SELECT value->>'id' FROM json_each(?1)) AND publish_status = 'draft'`,
        )
        .bind(j(updates), observedAt, batch.batch_id, batch.rule_version, at),
    );
  // Seen again (unchanged, linked from another source, or an older file): observation dates only.
  const seen = plans.filter((p) => p.mode === "linked" || (p.mode === "own" && (p.older || p.unchanged))).map((p) => p.contactId);
  const seenNeedingWrite = seen.filter((id) => {
    const e = contacts.get(id)!;
    return observedAt > e.last_seen_at || observedAt < e.first_seen_at;
  });
  if (seenNeedingWrite.length)
    stmts.push(
      deps.b2b
        .prepare("UPDATE contacts SET last_seen_at = MAX(last_seen_at, ?2), first_seen_at = MIN(first_seen_at, ?2) WHERE id IN (SELECT value FROM json_each(?1))")
        .bind(j(seenNeedingWrite), observedAt),
    );
  // Attribution: one row per entity and source record (detail in R2).
  // A company gets its own row only from the record that created or filled it; every other row about
  // it is already traceable through the contact's row (storage: one company row per person avoided).
  const prov: unknown[][] = [];
  const attributed = new Set<string>();
  for (const p of changed) {
    prov.push(["contact", p.contactId, p.s.id, p.s.file_id, p.s.row_number, p.recordHash, p.linkMethod]);
    if (p.companyId && companyWrites.has(p.companyId) && !attributed.has(p.companyId)) {
      attributed.add(p.companyId);
      prov.push(["company", p.companyId, p.s.id, p.s.file_id, p.s.row_number, p.recordHash, companyWrites.get(p.companyId)!.isNew ? "own" : "domain"]);
    }
  }
  if (prov.length)
    stmts.push(
      deps.b2b
        .prepare(
          `INSERT INTO b2b_provenance (entity_type, entity_id, source_id, staged_record_id, job_id, file_id, row_number, rule_version, observed_at, record_hash, selected, link_method, detail_part, updated_at)
           SELECT value->>0, value->>1, ?2, value->>2, ?3, value->>3, value->>4, ?4, ?5, value->>5, 1, value->>6, ?6, ?7 FROM json_each(?1) WHERE true
           ON CONFLICT (entity_type, entity_id, source_id, staged_record_id) DO UPDATE SET job_id = excluded.job_id, rule_version = excluded.rule_version, observed_at = excluded.observed_at,
             record_hash = excluded.record_hash, link_method = excluded.link_method, detail_part = excluded.detail_part, updated_at = excluded.updated_at`,
        )
        .bind(j(prov), sk, batch.job_id, batch.rule_version, observedAt, part, at),
    );
  const merged = mergeCounts(JSON.parse(batch.counts) as B2BCounts, counts);
  stmts.push(
    deps.b2b
      .prepare("UPDATE normalize_batches SET next_staged_id = ?, counts = ?, updated_at = ? WHERE batch_id = ? AND next_staged_id = ? AND status = 'running'")
      .bind(rows[rows.length - 1].id, j(merged), at, batchId, batch.next_staged_id),
  );
  await deps.b2b.batch(stmts);
  return { done: false, processed: rows.length };
}

function mergeCounts(a: B2BCounts, b: B2BCounts): B2BCounts {
  const out = { ...EMPTY, ...a, problems: { ...a.problems } };
  for (const k of Object.keys(EMPTY) as (keyof B2BCounts)[]) if (k !== "problems") (out[k] as number) = ((a[k] as number) ?? 0) + (b[k] as number);
  for (const [k, v] of Object.entries(b.problems)) out.problems[k] = (out.problems[k] ?? 0) + v;
  return out;
}

// A completed job's mapping and date never change: kept per isolate (small, bounded).
const jobCache = new Map<string, Promise<{ mapping: string | null; created_at: string } | null>>();
async function loadContext(core: Db, jobId: string) {
  const [{ geo, categories }, job] = await Promise.all([
    referenceIndexes(core),
    (() => {
      let job = jobCache.get(jobId);
      if (!job) {
        job = core.prepare("SELECT mapping, created_at FROM import_jobs WHERE id = ?").bind(jobId).first<{ mapping: string | null; created_at: string }>();
        job.catch(() => jobCache.delete(jobId));
        jobCache.set(jobId, job);
        if (jobCache.size > 50) jobCache.delete(jobCache.keys().next().value!);
      }
      return job;
    })(),
  ]);
  const headerOf = new Map<string, string>();
  const mapping = job?.mapping ? (JSON.parse(job.mapping) as JobMapping) : null;
  for (const f of Object.values(mapping?.files ?? {})) for (const c of f.columns) if (c.action === "map" && !headerOf.has(c.target)) headerOf.set(c.target, c.header);
  return { normalize: { geo, categories }, headerOf, observedAt: job?.created_at ?? new Date().toISOString() };
}

async function finishB2BNormalize(deps: B2BDeps, batch: BatchRow, at: string): Promise<void> {
  // Bookkeeping for reconciliation (identity rows written for this batch), as for Local Business.
  const [ct, cps] = await Promise.all([
    deps.b2b.prepare("SELECT COUNT(*) AS n FROM contacts WHERE batch_id = ?").bind(batch.batch_id).first<{ n: number }>(),
    deps.identity
      .prepare("SELECT COUNT(DISTINCT contact_point_id) AS n FROM contact_links WHERE source_id = ? AND owner_type IN ('contact','company')")
      .bind(sourceKey(batch.source_id))
      .first<{ n: number }>(),
  ]);
  await deps.identity
    .prepare(
      `INSERT INTO identity_batches (batch_id, source_id, job_id, records, organizations, contact_points, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)
       ON CONFLICT (batch_id) DO UPDATE SET records = excluded.records, contact_points = excluded.contact_points, updated_at = excluded.updated_at`,
    )
    .bind(batch.batch_id, batch.source_id, batch.job_id, ct?.n ?? 0, cps?.n ?? 0, at)
    .run();
  const r = await deps.b2b.prepare("UPDATE normalize_batches SET status = 'normalized', updated_at = ? WHERE batch_id = ? AND status = 'running'").bind(at, batch.batch_id).run();
  if ((r.meta?.changes ?? 0) > 0)
    await auditStatement(deps.core, { actor: deps.actor, action: "datamgmt.normalize_completed", targetType: "import_job", targetId: batch.job_id, detail: { batchId: batch.batch_id, counts: JSON.parse(batch.counts), product: "b2b" } }, at).run();
}
