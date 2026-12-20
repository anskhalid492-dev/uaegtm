// List statistics (MCP analyze_list, C-90): how many records are still available, how many have an
// email or phone ON FILE, and the industry / emirate (and, for businesses, category) breakdown.
// Counts only, from the search index rows: never contact values. Unavailable (unpublished, removed or
// suppressed) records are counted as such, using the same privacy check as list pages (resolveRefs).

import type { Db } from "@/lib/db/types";
import { COMPANY_FLAG_BITS, PEOPLE_FLAG_BITS } from "@/lib/search/b2b-index";
import type { PrivacyGuard } from "@/lib/search/d1-local";
import { FLAG_BITS } from "@/lib/search/local-index";
import { resolveRefs } from "./resolve";

export type ListAnalysis = {
  analyzed: number;
  available: number;
  unavailable: number;
  withEmail: number;
  withPhone: number;
  industries: { value: string; count: number }[];
  emirates: { value: string; count: number }[];
  categories: { value: string; count: number }[];
};

const top = (m: Map<string, number>, n = 15) =>
  [...m.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, n)
    .map(([value, count]) => ({ value, count }));
const bump = (m: Map<string, number>, k: string | null) => m.set(k ?? "Not specified", (m.get(k ?? "Not specified") ?? 0) + 1);

export async function analyzeRefs(deps: { b2b: Db; local: Db; core: Db; guard: PrivacyGuard }, refs: string[]): Promise<ListAnalysis> {
  const resolved = await resolveRefs(deps, refs);
  const ok = resolved.filter((r) => !("unavailable" in r)).map((r) => r.ref);
  const ids = (p: string, cut: number) => ok.filter((r) => r.startsWith(p)).map((r) => r.slice(cut));
  const j = (v: unknown) => JSON.stringify(v);
  const people = ids("b2b:ct_", 4);
  const companies = ids("b2b:co_", 4);
  const places = ids("local:", 6);
  const [p, c, l] = await Promise.all([
    people.length ? deps.b2b.prepare("SELECT flags, industry, emirate FROM search_people WHERE contact_id IN (SELECT value FROM json_each(?)) AND visible = 1").bind(j(people)).all<{ flags: number; industry: string | null; emirate: string | null }>() : { results: [] },
    companies.length ? deps.b2b.prepare("SELECT flags, industry, hq_emirate AS emirate FROM search_companies WHERE company_id IN (SELECT value FROM json_each(?)) AND visible = 1").bind(j(companies)).all<{ flags: number; industry: string | null; emirate: string | null }>() : { results: [] },
    places.length ? deps.local.prepare("SELECT flags, emirate_code AS emirate, primary_node_id AS node FROM search_local WHERE location_id IN (SELECT value FROM json_each(?)) AND visible = 1").bind(j(places)).all<{ flags: number; emirate: string | null; node: string | null }>() : { results: [] },
  ]);
  const industries = new Map<string, number>();
  const emirates = new Map<string, number>();
  const nodes = new Map<string, number>();
  let withEmail = 0;
  let withPhone = 0;
  for (const r of p.results as { flags: number; industry: string | null; emirate: string | null }[]) {
    if (r.flags & PEOPLE_FLAG_BITS.email) withEmail++;
    if (r.flags & PEOPLE_FLAG_BITS.direct_phone) withPhone++;
    bump(industries, r.industry);
    bump(emirates, r.emirate);
  }
  for (const r of c.results as { flags: number; industry: string | null; emirate: string | null }[]) {
    if (r.flags & COMPANY_FLAG_BITS.generic_email) withEmail++;
    if (r.flags & COMPANY_FLAG_BITS.phone) withPhone++;
    bump(industries, r.industry);
    bump(emirates, r.emirate);
  }
  for (const r of l.results as { flags: number; emirate: string | null; node: string | null }[]) {
    if (r.flags & FLAG_BITS.email) withEmail++;
    if (r.flags & FLAG_BITS.phone) withPhone++;
    bump(emirates, r.emirate);
    bump(nodes, r.node);
  }
  // Names, not ids, for emirates and categories.
  const [em, cat] = await Promise.all([
    deps.core.prepare("SELECT code, name_en FROM emirates").all<{ code: string; name_en: string }>(),
    nodes.size ? deps.core.prepare("SELECT id, name_en FROM taxonomy_nodes WHERE id IN (SELECT value FROM json_each(?))").bind(j([...nodes.keys()])).all<{ id: string; name_en: string }>() : { results: [] },
  ]);
  const emName = new Map(em.results.map((r) => [r.code, r.name_en]));
  const catName = new Map((cat.results as { id: string; name_en: string }[]).map((r) => [r.id, r.name_en]));
  const rename = (m: Map<string, number>, names: Map<string, string>) => {
    const out = new Map<string, number>();
    for (const [k, v] of m) out.set(names.get(k) ?? k, (out.get(names.get(k) ?? k) ?? 0) + v);
    return out;
  };
  return {
    analyzed: refs.length,
    available: ok.length,
    unavailable: refs.length - ok.length,
    withEmail,
    withPhone,
    industries: top(industries),
    emirates: top(rename(emirates, emName)),
    categories: top(rename(nodes, catName)),
  };
}
