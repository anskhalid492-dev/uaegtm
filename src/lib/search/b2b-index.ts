// Writes the B2B search index (migration b2b/0003): People and Companies. Bulk statements (one per
// table for a whole page, C-53 §4), and a doc whose indexed content is unchanged writes nothing
// (index_hash), like the Local Business index (local-index.ts).

import type { Db, DbStatement } from "@/lib/db/types";
import { normalizeName } from "@/lib/reference/normalize";
import { termsOf } from "./local-index";

/** Yes/no facts packed into one integer (bit order is fixed: never reorder, only append). */
export const PEOPLE_FLAG_BITS = {
  /** A work or personal email is on file (the value stays hidden until unlocked). */
  email: 1,
  /** A direct phone of the person (never the company switchboard). */
  direct_phone: 2,
  linkedin: 4,
  /** The person's company has a main number. */
  company_phone: 8,
  /** The source reported the email as verified: a source claim, not our verification. */
  email_reported_verified: 16,
  /** A business email of the person: classified work_email by the C-54 domain rule (not a free/personal
   * provider). Personal addresses never set it, and nor does a missing email (C-71). */
  work_email: 32,
} as const;
export const COMPANY_FLAG_BITS = { website: 1, linkedin: 2, phone: 4, generic_email: 8, facebook: 16, x: 32 } as const;
export type PeopleFlag = keyof typeof PEOPLE_FLAG_BITS;
export type CompanyFlag = keyof typeof COMPANY_FLAG_BITS;
export const PEOPLE_FLAGS = Object.keys(PEOPLE_FLAG_BITS) as PeopleFlag[];
export const COMPANY_FLAGS = Object.keys(COMPANY_FLAG_BITS) as CompanyFlag[];
export const bitsOf = <K extends string>(table: Record<K, number>, present: Iterable<string>) => {
  let f = 0;
  for (const p of present) f |= table[p as K] ?? 0;
  return f;
};
export const listOf = <K extends string>(table: Record<K, number>, f: number): K[] => (Object.keys(table) as K[]).filter((k) => (f & table[k]) !== 0);

export type PersonDoc = {
  contactId: string;
  name: string;
  title: string | null;
  companyId: string | null;
  companyName: string | null;
  seniority: string | null;
  function: string | null;
  department: string | null;
  country: string | null;
  emirate: string | null;
  placeId: string | null;
  industry: string | null;
  sizeBand: string | null;
  /** The company's own headcount, copied as is (null = unknown, never estimated from the band). */
  companyEmployees: number | null;
  flags: number;
  /** The company's technology tag ids as "|id|id|" ('' when none), for the technologies filter (b2b/0006). */
  tech: string;
};
export type CompanyDoc = {
  companyId: string;
  name: string;
  domain: string | null;
  industry: string | null;
  sizeBand: string | null;
  employees: number | null;
  annualRevenue: number | null;
  foundedYear: number | null;
  companyType: string | null;
  hqCountry: string | null;
  hqEmirate: string | null;
  hqPlaceId: string | null;
  flags: number;
};

type Spec = { table: string; words: string; id: string; columns: string[] };
const PEOPLE: Spec = { table: "search_people", words: "search_people_words", id: "contact_id", columns: ["name", "sort_key", "title", "company_id", "company_name", "seniority", "function", "department", "country", "emirate", "place_id", "industry", "size_band", "company_employees", "flags", "tech"] };
const COMPANIES: Spec = { table: "search_companies", words: "search_companies_words", id: "company_id", columns: ["name", "sort_key", "domain", "industry", "size_band", "employees", "annual_revenue", "founded_year", "company_type", "hq_country", "hq_emirate", "hq_place_id", "flags"] };

async function hash(values: unknown[]): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(values))));
  return [...h.slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Statements that make these docs visible with exactly this content (run in one batch with
 * versionBump). Old keywords are removed by primary key through the lists stored on each row.
 */
async function upsert(db: Db, s: Spec, rows: { id: string; values: unknown[]; terms: string[] }[], at: string): Promise<DbStatement[]> {
  if (!rows.length) return [];
  const docs = await Promise.all(rows.map(async (r) => ({ id: r.id, values: r.values, terms: [...new Set(r.terms)], hash: await hash([r.values, [...new Set(r.terms)].sort()]) })));
  const list = JSON.stringify(docs.map((d) => [d.id, d.hash, ...d.values, JSON.stringify(d.terms)]));
  const n = s.columns.length;
  const ids = JSON.stringify(docs.map((d) => d.id));
  return [
    // Keywords of rows whose content changes (or that come back after being hidden).
    db
      .prepare(
        `DELETE FROM ${s.words} WHERE (term, sort_key, doc) IN (SELECT t.value, x.sort_key, x.doc FROM json_each(?1) d JOIN ${s.table} x ON x.${s.id} = d.value->>0, json_each(x.terms) t
         WHERE x.index_hash <> d.value->>1 OR x.visible = 0)`,
      )
      .bind(list),
    db
      .prepare(
        `INSERT INTO ${s.table} (${s.id}, index_hash, ${s.columns.join(", ")}, terms, visible, updated_at)
         SELECT value->>0, value->>1, ${s.columns.map((_, i) => `value->>${i + 2}`).join(", ")}, value->>${n + 2}, 1, ?2 FROM json_each(?1) WHERE true
         ON CONFLICT (${s.id}) DO UPDATE SET index_hash = excluded.index_hash, ${s.columns.map((c) => `${c} = excluded.${c}`).join(", ")}, terms = excluded.terms, visible = 1, updated_at = excluded.updated_at
         WHERE ${s.table}.index_hash <> excluded.index_hash OR ${s.table}.visible = 0`,
      )
      .bind(list, at),
    db.prepare(`INSERT OR IGNORE INTO ${s.words} (term, sort_key, doc) SELECT t.value, x.sort_key, x.doc FROM json_each(?1) d JOIN ${s.table} x ON x.${s.id} = d.value, json_each(x.terms) t`).bind(ids),
  ];
}

const sortKey = (name: string) => normalizeName(name) || name.toLowerCase();

export function peopleStatements(db: Db, docs: PersonDoc[], at: string): Promise<DbStatement[]> {
  return upsert(
    db,
    PEOPLE,
    docs.map((d) => ({
      id: d.contactId,
      values: [d.name, sortKey(d.name), d.title, d.companyId, d.companyName, d.seniority, d.function, d.department, d.country, d.emirate, d.placeId, d.industry, d.sizeBand, d.companyEmployees, d.flags, d.tech],
      terms: termsOf(d.name, d.title ? [d.title] : []),
    })),
    at,
  );
}

export function companyStatements(db: Db, docs: CompanyDoc[], at: string): Promise<DbStatement[]> {
  return upsert(
    db,
    COMPANIES,
    docs.map((d) => ({
      id: d.companyId,
      values: [d.name, sortKey(d.name), d.domain, d.industry, d.sizeBand, d.employees, d.annualRevenue, d.foundedYear, d.companyType, d.hqCountry, d.hqEmirate, d.hqPlaceId, d.flags],
      terms: termsOf(d.name, d.domain ? [d.domain.split(".")[0]] : []),
    })),
    at,
  );
}

/** Removes docs completely (duplicates, withdrawn, suppressed). */
export function removeB2BStatements(db: Db, kind: "people" | "companies", ids: string[]): DbStatement[] {
  if (!ids.length) return [];
  const s = kind === "people" ? PEOPLE : COMPANIES;
  const list = JSON.stringify(ids);
  return [
    db.prepare(`DELETE FROM ${s.words} WHERE (term, sort_key, doc) IN (SELECT t.value, x.sort_key, x.doc FROM ${s.table} x, json_each(x.terms) t WHERE x.${s.id} IN (SELECT value FROM json_each(?)))`).bind(list),
    db.prepare(`DELETE FROM ${s.table} WHERE ${s.id} IN (SELECT value FROM json_each(?))`).bind(list),
  ];
}

/** Recounts the published people of these companies (index-only count per company). */
export function companyPeopleStatement(db: Db, companyIds: string[]): DbStatement {
  return db
    .prepare(
      `UPDATE search_companies SET people = (SELECT COUNT(*) FROM search_people p WHERE p.company_id = search_companies.company_id AND p.visible = 1)
       WHERE company_id IN (SELECT value FROM json_each(?)) AND people <> (SELECT COUNT(*) FROM search_people p WHERE p.company_id = search_companies.company_id AND p.visible = 1)`,
    )
    .bind(JSON.stringify(companyIds));
}

export function b2bVersionBump(db: Db): DbStatement {
  return db.prepare("UPDATE search_b2b_state SET version = version + 1 WHERE id = 1");
}

/** Hides people at once (suppression found later); rows stay for a re-publish. */
export function hidePeopleStatement(db: Db, contactIds: string[], at: string): DbStatement {
  return db.prepare("UPDATE search_people SET visible = 0, updated_at = ? WHERE contact_id IN (SELECT value FROM json_each(?)) AND visible = 1").bind(at, JSON.stringify(contactIds));
}
