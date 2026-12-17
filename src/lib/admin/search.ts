// Global admin search architecture.
// Search is a set of providers; each returns typed results. Today only the
// navigation provider exists. Record providers (people, companies, imports…)
// plug in later through the same interface, so the search UI never changes.

import { adminHref, allNavItems } from "./nav";

export type SearchResult = {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  group: string;
  /** e.g. "Planned · Phase 3" for sections not built yet. */
  badge?: string;
};

export interface SearchProvider {
  id: string;
  label: string;
  search(query: string, limit: number): Promise<SearchResult[]> | SearchResult[];
}

const norm = (s: string) => s.toLowerCase().normalize("NFKD");

export const navigationSearchProvider: SearchProvider = {
  id: "navigation",
  label: "Go to",
  search(query, limit) {
    const q = norm(query.trim());
    const items = allNavItems();
    const scored = items
      .map((i) => {
        const hay = norm(`${i.label} ${i.section} ${i.purpose}`);
        const label = norm(i.label);
        const score = !q ? 1 : label.startsWith(q) ? 3 : label.includes(q) ? 2 : hay.includes(q) ? 1 : 0;
        return { i, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(({ i }) => ({
      id: `nav:${i.slug || "dashboard"}`,
      title: i.label,
      subtitle: i.section,
      href: adminHref(i.slug),
      group: "Go to",
      badge: i.status === "planned" ? `Planned · ${i.phase}` : i.status === "deferred" ? "Deferred" : undefined,
    }));
  },
};

export async function runSearch(providers: SearchProvider[], query: string, limitPerProvider = 8) {
  const results = await Promise.all(providers.map((p) => p.search(query, limitPerProvider)));
  return results.flat();
}
