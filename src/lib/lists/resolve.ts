// What a list page shows for each reference: the current published record, or "no longer available"
// (unpublished, removed or suppressed). Names only: never contact values.
import type { Db } from "@/lib/db/types";
import type { PrivacyGuard } from "@/lib/search/d1-local";

export type Resolved = { ref: string; name: string; detail: string | null; href: string } | { ref: string; unavailable: true };
const j = (v: unknown) => JSON.stringify(v);

export async function resolveRefs(deps: { b2b: Db; local: Db; guard: PrivacyGuard }, refs: string[]): Promise<Resolved[]> {
  const ids = (p: string, cut: number) => refs.filter((r) => r.startsWith(p)).map((r) => r.slice(cut));
  const people = ids("b2b:ct_", 4);
  const companies = ids("b2b:co_", 4);
  const places = ids("local:", 6);
  const [p, c, l] = await Promise.all([
    people.length
      ? deps.b2b
          .prepare("SELECT p.contact_id AS id, p.name, p.title, p.company_name, c.origin_source_id || ':' || c.origin_record_key AS sr FROM search_people p JOIN contacts c ON c.id = p.contact_id WHERE p.contact_id IN (SELECT value FROM json_each(?)) AND p.visible = 1")
          .bind(j(people))
          .all<{ id: string; name: string; title: string | null; company_name: string | null; sr: string }>()
      : { results: [] },
    companies.length ? deps.b2b.prepare("SELECT company_id AS id, name, domain FROM search_companies WHERE company_id IN (SELECT value FROM json_each(?)) AND visible = 1").bind(j(companies)).all<{ id: string; name: string; domain: string | null }>() : { results: [] },
    places.length
      ? deps.local
          .prepare("SELECT s.location_id AS id, s.name, l.origin_source_id || ':' || l.origin_record_key AS sr FROM search_local s JOIN locations l ON l.id = s.location_id WHERE s.location_id IN (SELECT value FROM json_each(?)) AND s.visible = 1")
          .bind(j(places))
          .all<{ id: string; name: string; sr: string }>()
      : { results: [] },
  ]);
  const pr = p.results as { id: string; name: string; title: string | null; company_name: string | null; sr: string }[];
  const lr = l.results as { id: string; name: string; sr: string }[];
  const blocked = pr.length || lr.length ? await deps.guard([...pr.map((x) => ({ id: `b2b:${x.id}`, sourceRecord: x.sr, contactId: `b2b:contact:${x.id}` })), ...lr.map((x) => ({ id: `local:${x.id}`, sourceRecord: x.sr }))]) : new Set<string>();
  const found = new Map<string, Resolved>();
  for (const x of pr) found.set(`b2b:${x.id}`, { ref: `b2b:${x.id}`, name: x.name, detail: [x.title, x.company_name].filter(Boolean).join(" at ") || null, href: `/app/people/${x.id}` });
  for (const x of c.results as { id: string; name: string; domain: string | null }[]) found.set(`b2b:${x.id}`, { ref: `b2b:${x.id}`, name: x.name, detail: x.domain, href: `/app/companies/${x.id}` });
  for (const x of lr) found.set(`local:${x.id}`, { ref: `local:${x.id}`, name: x.name, detail: null, href: `/app/search/${x.id}` });
  return refs.map((r) => (found.has(r) && !blocked.has(r) ? found.get(r)! : { ref: r, unavailable: true as const }));
}
