// Habibi research: the report's shape and the conversion of chosen suggestions into real searches. Pure, so
// the research page can build the review screen in the browser; the server re-validates everything it saves.
export type Audience = {
  name: string;
  why: string;
  /** Local business category id from the vocabulary, or null. */
  category: string | null;
  categoryLabel: string | null;
  /** A company industry value from the vocabulary, or null. */
  industry: string | null;
  /** Words for the Keywords filter (always present: the fallback when there's no category). */
  keywords: string;
};
export type Role = { title: string; why: string; seniority: string[]; function: string | null };
export type Report = {
  product: string;
  purpose: string;
  audiences: Audience[];
  emirates: string[];
  characteristics: string[];
  roles: Role[];
  nextSteps: string[];
  /** Words the customer used that UAEGTM can't search (e.g. budgets, intent). */
  unsupported: string[];
};
export type SearchPlan = { label: string; path: string; params: string; basis: "category" | "keywords" | "industry" | "role" };

/**
 * Turns the selected suggestions into real searches with supported filters only. Audiences with a category
 * share one Local businesses search; each one without becomes its own Keywords search; roles become People
 * searches (job title + seniority + function), limited to the chosen emirates.
 */
export function planSearches(sel: { audiences: Audience[]; emirates: string[]; roles: Role[] }): SearchPlan[] {
  const out: SearchPlan[] = [];
  const em: Record<string, string> = sel.emirates.length ? { emirate: sel.emirates.join(",") } : {};
  const withCat = sel.audiences.filter((a) => a.category);
  if (withCat.length) out.push({ label: `Local businesses: ${withCat.map((a) => a.categoryLabel).join(", ")}`, path: "/app/search", params: new URLSearchParams({ category: withCat.map((a) => a.category!).join(","), ...em }).toString(), basis: "category" });
  for (const a of sel.audiences.filter((x) => !x.category)) out.push({ label: `Local businesses with "${a.keywords}" (keyword match)`, path: "/app/search", params: new URLSearchParams({ q: a.keywords, ...em }).toString(), basis: "keywords" });
  const inds = [...new Set(sel.audiences.map((a) => a.industry).filter((x): x is string => !!x))];
  if (inds.length) out.push({ label: `Companies in ${inds.join(", ")}`, path: "/app/companies", params: new URLSearchParams({ industry: inds.join(","), ...em }).toString(), basis: "industry" });
  for (const r of sel.roles) {
    const q: Record<string, string> = { title: r.title.toLowerCase(), ...em };
    if (r.seniority.length) q.seniority = r.seniority.join(",");
    if (r.function) q.function = r.function;
    if (inds.length) q.industry = inds.join(",");
    out.push({ label: `People: ${r.title}`, path: "/app/people", params: new URLSearchParams(q).toString(), basis: "role" });
  }
  return out;
}

