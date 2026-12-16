// Contact and company profiles (Phase 3.3 step 6b). Only published, visible records; a suppressed
// person is never shown (privacy check per view, fails closed). Contact VALUES are never included:
// only which kinds are on file ("Work email on file"), because reveals stay off until L3. A person's
// LinkedIn profile URL is personal data too, so it is treated like a contact value.
// Derived values say how they were derived; the source's email status is labelled as its claim.

import type { Db } from "@/lib/db/types";
import { companyRef, contactRef } from "@/lib/normalize/b2b-batch";
import { decodeSocials } from "@/lib/normalize/compact";
import type { PrivacyGuard } from "@/lib/search/d1-local";

const ID = { contact: /^ct_[a-f0-9]{24}$/, company: /^co_[a-f0-9]{24}$/ };
/** What is on file for an owner, by the kind of link (never the value). */
export type OnFile = { workEmail: boolean; personalEmail: boolean; directPhone: boolean; linkedin: boolean; companyPhone: boolean; genericEmail: boolean };
export type Derived = { value: string | null; method: "source" | "rule" | null };
export type PersonRef = { id: string; name: string; title: string | null; seniority: string | null };

export type PersonProfile = {
  id: string;
  name: string;
  title: string | null;
  seniority: Derived;
  function: Derived;
  department: string | null;
  country: string | null;
  emirate: string | null;
  city: string | null;
  /** As the source reported it (e.g. "verified"): a source claim, not our verification. */
  emailStatusSource: string | null;
  onFile: OnFile;
  company: { id: string; name: string; domain: string | null; industry: string | null; sizeBand: string | null; hqCountry: string | null; hqEmirate: string | null } | null;
  /** Earlier roles, with the dates our files showed them (never hire or leave dates). */
  history: { seenFrom: string; seenUntil: string; title: string | null; companyId: string | null; companyName: string | null }[];
  firstSeenAt: string;
  lastSeenAt: string;
  roleSeenFrom: string;
  colleagues: PersonRef[];
  colleaguesTotal: number;
};

export type CompanyProfile = {
  id: string;
  name: string;
  altName: string | null;
  domain: string | null;
  website: string | null;
  linkedinUrl: string | null;
  industry: string | null;
  sizeBand: string | null;
  employees: number | null;
  /** As reported by the source; the currency isn't stated. */
  annualRevenue: number | null;
  foundedYear: number | null;
  companyType: string | null;
  hq: { country: string | null; emirate: string | null; city: string | null; address: string | null };
  description: string | null;
  socials: { network: string; url: string }[];
  keywords: string[];
  technologies: string[];
  onFile: Pick<OnFile, "companyPhone" | "genericEmail">;
  people: PersonRef[];
  peopleTotal: number;
};

const COLLEAGUES = 25;

async function onFile(identity: Db, refs: string[]): Promise<Map<string, Set<string>>> {
  if (!refs.length) return new Map();
  const { results } = await identity
    .prepare(
      `SELECT l.owner_ref, l.role FROM contact_links l JOIN contact_points c ON c.id = l.contact_point_id
       WHERE l.owner_ref IN (SELECT value FROM json_each(?)) AND l.valid_to IS NULL AND c.value_enc <> '' GROUP BY l.owner_ref, l.role`,
    )
    .bind(JSON.stringify(refs))
    .all<{ owner_ref: string; role: string }>();
  const out = new Map<string, Set<string>>();
  for (const r of results) out.set(r.owner_ref, (out.get(r.owner_ref) ?? new Set()).add(r.role));
  return out;
}

/** Published people of a company, in name order, without suppressed people (bounded). */
async function peopleAt(b2b: Db, guard: PrivacyGuard, companyId: string, except: string | null, limit: number): Promise<{ list: PersonRef[]; total: number }> {
  const [{ results }, n] = await Promise.all([
    b2b
      .prepare(
        `SELECT p.contact_id, p.name, p.title, p.seniority, c.origin_source_id || ':' || c.origin_record_key AS sr FROM search_people p JOIN contacts c ON c.id = p.contact_id
         WHERE p.company_id = ? AND p.visible = 1 AND p.contact_id <> ? ORDER BY p.sort_key, p.doc LIMIT ?`,
      )
      .bind(companyId, except ?? "", limit)
      .all<{ contact_id: string; name: string; title: string | null; seniority: string | null; sr: string }>(),
    b2b.prepare("SELECT people AS n FROM search_companies WHERE company_id = ? AND visible = 1").bind(companyId).first<{ n: number }>(),
  ]);
  const blocked = results.length ? await guard(results.map((r) => ({ id: r.contact_id, sourceRecord: r.sr, contactId: `b2b:contact:${r.contact_id}` }))) : new Set<string>();
  return { list: results.filter((r) => !blocked.has(r.contact_id)).map((r) => ({ id: r.contact_id, name: r.name, title: r.title, seniority: r.seniority })), total: n?.n ?? 0 };
}

export async function personProfile(deps: { b2b: Db; identity: Db | null; guard: PrivacyGuard }, id: string): Promise<PersonProfile | null> {
  if (!ID.contact.test(id)) return null;
  const r = await deps.b2b
    .prepare(
      `SELECT c.*, c.origin_source_id || ':' || c.origin_record_key AS sr FROM contacts c JOIN search_people p ON p.contact_id = c.id
       WHERE c.id = ? AND c.publish_status = 'published' AND p.visible = 1`,
    )
    .bind(id)
    .first<Record<string, string | null> & { sr: string }>();
  if (!r) return null;
  if ((await deps.guard([{ id, sourceRecord: r.sr, contactId: `b2b:contact:${id}` }])).size) return null;
  const companyId = r.company_id;
  const [co, hist, files, mates] = await Promise.all([
    companyId ? deps.b2b.prepare("SELECT id, name, domain, industry, size_band, hq_country, hq_emirate FROM companies WHERE id = ? AND publish_status = 'published'").bind(companyId).first<Record<string, string | null>>() : null,
    deps.b2b
      .prepare("SELECT h.seen_from, h.seen_until, h.title, h.company_id, co.name AS company_name FROM employment_history h LEFT JOIN companies co ON co.id = h.company_id AND co.publish_status = 'published' WHERE h.contact_id = ? ORDER BY h.seen_from DESC LIMIT 20")
      .bind(id)
      .all<{ seen_from: string; seen_until: string; title: string | null; company_id: string | null; company_name: string | null }>(),
    deps.identity ? onFile(deps.identity, [contactRef(id), ...(companyId ? [companyRef(companyId)] : [])]) : Promise.resolve(new Map<string, Set<string>>()),
    companyId ? peopleAt(deps.b2b, deps.guard, companyId, id, COLLEAGUES) : Promise.resolve({ list: [], total: 0 }),
  ]);
  const mine = files.get(contactRef(id)) ?? new Set();
  const theirs = companyId ? (files.get(companyRef(companyId)) ?? new Set()) : new Set();
  return {
    id,
    name: r.full_name!,
    title: r.title,
    seniority: { value: r.seniority, method: r.seniority_method as Derived["method"] },
    function: { value: r.function, method: r.function_method as Derived["method"] },
    department: r.department,
    country: r.country,
    emirate: r.emirate,
    city: r.city,
    emailStatusSource: r.email_status_source,
    onFile: { workEmail: mine.has("work_email"), personalEmail: mine.has("personal"), directPhone: mine.has("direct_phone"), linkedin: !!r.linkedin_slug, companyPhone: theirs.has("switchboard"), genericEmail: theirs.has("generic_email") },
    company: co ? { id: co.id!, name: co.name!, domain: co.domain, industry: co.industry, sizeBand: co.size_band, hqCountry: co.hq_country, hqEmirate: co.hq_emirate } : null,
    history: hist.results.map((h) => ({ seenFrom: h.seen_from, seenUntil: h.seen_until, title: h.title, companyId: h.company_name ? h.company_id : null, companyName: h.company_name })),
    firstSeenAt: r.first_seen_at!,
    lastSeenAt: r.last_seen_at!,
    roleSeenFrom: r.role_seen_from!,
    colleagues: mates.list,
    colleaguesTotal: Math.max(0, mates.total - 1),
  };
}

export async function companyProfile(deps: { b2b: Db; identity: Db | null; guard: PrivacyGuard }, id: string): Promise<CompanyProfile | null> {
  if (!ID.company.test(id)) return null;
  const r = await deps.b2b
    .prepare("SELECT c.* FROM companies c JOIN search_companies s ON s.company_id = c.id WHERE c.id = ? AND c.publish_status = 'published' AND s.visible = 1")
    .bind(id)
    .first<Record<string, string | number | null>>();
  if (!r) return null;
  const tagIds = r.tag_ids ? (JSON.parse(r.tag_ids as string) as number[]) : [];
  const [tags, files, people] = await Promise.all([
    tagIds.length ? deps.b2b.prepare("SELECT kind, label FROM tags WHERE id IN (SELECT value FROM json_each(?)) ORDER BY label").bind(JSON.stringify(tagIds)).all<{ kind: string; label: string }>() : Promise.resolve({ results: [] as { kind: string; label: string }[] }),
    deps.identity ? onFile(deps.identity, [companyRef(id)]) : Promise.resolve(new Map<string, Set<string>>()),
    peopleAt(deps.b2b, deps.guard, id, null, 50),
  ]);
  const theirs = files.get(companyRef(id)) ?? new Set();
  const s = (k: string) => (r[k] as string | null) ?? null;
  const n = (k: string) => (r[k] as number | null) ?? null;
  return {
    id,
    name: s("name")!,
    altName: s("alt_name"),
    domain: s("domain"),
    website: s("website"),
    linkedinUrl: s("linkedin_slug") ? `https://www.linkedin.com/company/${encodeURIComponent(s("linkedin_slug")!)}` : null,
    industry: s("industry"),
    sizeBand: s("size_band"),
    employees: n("employees"),
    annualRevenue: n("annual_revenue"),
    foundedYear: n("founded_year"),
    companyType: s("company_type"),
    hq: { country: s("hq_country"), emirate: s("hq_emirate"), city: s("hq_city"), address: s("hq_address") },
    description: s("description"),
    socials: decodeSocials(s("socials")).map((x) => ({ network: x.network, url: x.url })),
    keywords: tags.results.filter((t) => t.kind === "keyword").map((t) => t.label),
    technologies: tags.results.filter((t) => t.kind === "technology").map((t) => t.label),
    onFile: { companyPhone: theirs.has("switchboard"), genericEmail: theirs.has("generic_email") },
    people: people.list,
    peopleTotal: people.total,
  };
}
