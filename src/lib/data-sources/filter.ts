// Data source registry filters (W3.3). The registry is small (one row per database family), so the
// filters run in memory on the list the page already loads; every value comes from the URL.
import { DATA_KINDS, PRODUCTS, REFRESH_CADENCES, SOURCE_STATUSES, USAGE_PERMISSIONS, type DataSource } from "./model";

export type SourceFilter = {
  q?: string;
  product?: (typeof PRODUCTS)[number] | "";
  usage?: (typeof USAGE_PERMISSIONS)[number] | "";
  publish?: "allowed" | "blocked" | "";
  status?: (typeof SOURCE_STATUSES)[number] | "";
  cadence?: (typeof REFRESH_CADENCES)[number] | "";
  kind?: (typeof DATA_KINDS)[number] | "";
};

const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T | "" => (typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : "");

/** Parses search params into a filter; anything unknown is ignored. */
export function parseSourceFilter(sp: Record<string, string | string[] | undefined>): Required<SourceFilter> {
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 100) : "";
  return {
    q,
    product: oneOf(sp.product, PRODUCTS),
    usage: oneOf(sp.usage, USAGE_PERMISSIONS),
    publish: oneOf(sp.publish, ["allowed", "blocked"] as const),
    status: oneOf(sp.status, SOURCE_STATUSES),
    cadence: oneOf(sp.cadence, REFRESH_CADENCES),
    kind: oneOf(sp.kind, DATA_KINDS),
  };
}

export function filterSources<T extends DataSource>(sources: T[], f: SourceFilter): T[] {
  const q = (f.q ?? "").toLowerCase();
  return sources.filter(
    (s) =>
      (!q || s.name.toLowerCase().includes(q) || s.owner.toLowerCase().includes(q)) &&
      (!f.product || s.product === f.product) &&
      (!f.usage || s.usagePermission === f.usage) &&
      (!f.publish || s.publishAllowed === (f.publish === "allowed")) &&
      (!f.status || s.status === f.status) &&
      (!f.cadence || s.refreshCadence === f.cadence) &&
      (!f.kind || s.dataKind === f.kind),
  );
}

/** What still stands between a source and publishing, in order. Empty = its records may be published. */
export function publicationBlockers(s: Pick<DataSource, "usagePermission" | "publishAllowed" | "status">): string[] {
  const out: string[] = [];
  if (s.status === "archived") out.push("The source is archived.");
  if (s.usagePermission === "pending") out.push("Usage permission is still pending review.");
  if (s.usagePermission === "restricted") out.push("Usage is restricted: records from this source can't be published.");
  if (s.usagePermission === "approved" && !s.publishAllowed) out.push("Usage is approved, but publishing is switched off.");
  return out;
}
