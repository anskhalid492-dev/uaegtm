// Places and category mappings for Normalise. Every chunk needs them and they change rarely, so each
// isolate keeps one copy per database for a minute instead of re-reading every place and mapping per
// chunk (rows read are billed). An admin edit reaches running imports within a minute.
import type { Db } from "@/lib/db/types";
import { buildGeoIndex, type GeoIndex } from "@/lib/reference/geography";
import { buildCategoryIndex, type CategoryIndex } from "@/lib/reference/taxonomy";

type Indexes = { geo: GeoIndex; categories: CategoryIndex };
const TTL_MS = 60_000;
const cache = new WeakMap<Db, { at: number; value: Promise<Indexes> }>();

export function referenceIndexes(core: Db): Promise<Indexes> {
  const hit = cache.get(core);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = Promise.all([buildGeoIndex(core), buildCategoryIndex(core)]).then(([geo, categories]) => ({ geo, categories }));
  value.catch(() => cache.delete(core));
  cache.set(core, { at: Date.now(), value });
  return value;
}
