// Which referenced records can be put in a list right now: published, visible in search, and (for
// people and businesses) not suppressed. Reads the product databases; fails closed when the privacy
// check can't run.
import type { Db } from "@/lib/db/types";
import type { PrivacyGuard } from "@/lib/search/d1-local";
import type { Exists } from "./service";

const j = (v: unknown) => JSON.stringify(v);

export function existsIn(deps: { b2b: Db; local: Db; guard: PrivacyGuard }): Exists {
  return async (refs) => {
    const people = refs.filter((r) => r.startsWith("b2b:ct_")).map((r) => r.slice(4));
    const companies = refs.filter((r) => r.startsWith("b2b:co_")).map((r) => r.slice(4));
    const places = refs.filter((r) => r.startsWith("local:")).map((r) => r.slice(6));
    const [p, c, l] = await Promise.all([
      people.length
        ? deps.b2b
            .prepare("SELECT p.contact_id AS id, c.origin_source_id || ':' || c.origin_record_key AS sr FROM search_people p JOIN contacts c ON c.id = p.contact_id WHERE p.contact_id IN (SELECT value FROM json_each(?)) AND p.visible = 1 AND c.publish_status = 'published'")
            .bind(j(people))
            .all<{ id: string; sr: string }>()
        : { results: [] },
      companies.length ? deps.b2b.prepare("SELECT company_id AS id FROM search_companies WHERE company_id IN (SELECT value FROM json_each(?)) AND visible = 1").bind(j(companies)).all<{ id: string }>() : { results: [] },
      places.length
        ? deps.local
            .prepare("SELECT s.location_id AS id, l.origin_source_id || ':' || l.origin_record_key AS sr FROM search_local s JOIN locations l ON l.id = s.location_id WHERE s.location_id IN (SELECT value FROM json_each(?)) AND s.visible = 1 AND l.publish_status = 'published'")
            .bind(j(places))
            .all<{ id: string; sr: string }>()
        : { results: [] },
    ]);
    const pr = p.results as { id: string; sr: string }[];
    const lr = l.results as { id: string; sr: string }[];
    const blocked = pr.length || lr.length ? await deps.guard([...pr.map((x) => ({ id: `b2b:${x.id}`, sourceRecord: x.sr, contactId: `b2b:contact:${x.id}` })), ...lr.map((x) => ({ id: `local:${x.id}`, sourceRecord: x.sr }))]) : new Set<string>();
    const ok = [...pr.map((x) => `b2b:${x.id}`), ...(c.results as { id: string }[]).map((x) => `b2b:${x.id}`), ...lr.map((x) => `local:${x.id}`)];
    return new Set(ok.filter((r) => !blocked.has(r)));
  };
}
