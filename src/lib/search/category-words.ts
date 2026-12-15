// Keyword → category matching, done at query time from the taxonomy in the core DB (names in English
// and Arabic plus aliases). Category words are not stored per business: that would cost writes for every
// business and go stale whenever an admin renames a category.

import type { Db } from "@/lib/db/types";
import { normalizeTerm } from "@/lib/reference/normalize";

/** Node ids (with all their sub-categories) whose name or alias has a word starting with `word`. */
export type CategoryMatcher = (word: string) => Promise<string[]>;

type Node = { id: string; parent_id: string | null; words: string[] };

export function matcherFromNodes(nodes: Node[]): CategoryMatcher {
  const children = new Map<string, string[]>();
  for (const n of nodes) if (n.parent_id) children.set(n.parent_id, [...(children.get(n.parent_id) ?? []), n.id]);
  const withDescendants = (id: string, out: Set<string>) => {
    if (out.has(id)) return;
    out.add(id);
    for (const c of children.get(id) ?? []) withDescendants(c, out);
  };
  return async (word) => {
    const out = new Set<string>();
    if (word.length < 2) return [];
    for (const n of nodes) if (n.words.some((w) => w.startsWith(word))) withDescendants(n.id, out);
    return [...out];
  };
}

/** Loads active categories once per `ttlMs` (the taxonomy is small: hundreds to a few thousand rows). */
export function taxonomyMatcher(core: Db, ttlMs = 5 * 60_000): CategoryMatcher {
  let cached: { at: number; m: CategoryMatcher } | null = null;
  return async (word) => {
    if (!cached || Date.now() - cached.at > ttlMs) {
      const { results } = await core
        .prepare(
          `SELECT n.id, n.parent_id, n.name_en, n.name_ar, (SELECT json_group_array(alias) FROM taxonomy_aliases a WHERE a.node_id = n.id) AS aliases
           FROM taxonomy_nodes n WHERE n.status = 'active'`,
        )
        .all<{ id: string; parent_id: string | null; name_en: string; name_ar: string | null; aliases: string }>();
      const nodes = results.map((r) => ({
        id: r.id,
        parent_id: r.parent_id,
        words: [r.name_en, r.name_ar ?? "", ...(JSON.parse(r.aliases) as string[])].flatMap((s) => normalizeTerm(s).split(" ")).filter((w) => w.length >= 2),
      }));
      cached = { at: Date.now(), m: matcherFromNodes(nodes) };
    }
    return cached.m(word);
  };
}

export const noCategoryWords: CategoryMatcher = async () => [];
