// Shared loaders for the public Blog routes (C-141): page numbers from the address, cover images for a list of
// cards, and which author and tag pages exist (so links are only drawn to pages that are really there).
import type { Db } from "@/lib/db/types";
import { authors, mediaByIds, tags, TAG_PAGE_MIN, type Card } from "./service";

export const pageParam = (v: string | string[] | undefined) => {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > 1 && n < 10_000 ? n : 1;
};
export const coversOf = (core: Db, cards: Card[]) => mediaByIds(core, cards.map((c) => c.cover).filter((x): x is string => !!x));
/** Author pages exist for authors with at least three published articles; tag pages as service.publicTag says. */
export async function pageSets(core: Db) {
  const [a, t] = await Promise.all([authors(core), tags(core)]);
  return { authorPages: new Set(a.filter((x) => x.articles >= 3).map((x) => x.slug)), tagPages: new Set(t.filter((x) => x.archive && x.articles >= TAG_PAGE_MIN).map((x) => x.slug)) };
}
export const AUTHOR_PAGE_MIN = 3;
