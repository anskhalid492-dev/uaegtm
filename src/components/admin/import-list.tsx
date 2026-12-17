// Import list with filters (W3.4), shared by Import center and Background jobs. Server component:
// filters come from the URL and run in the database query (listJobs). No new controls.
import Link from "next/link";
import { AdminFilters, pick } from "@/components/admin/admin-filters";
import { JobsTable } from "@/components/admin/data-ops-tables";
import { PRODUCT_LABELS, PRODUCTS } from "@/lib/data-sources/model";
import { listSources } from "@/lib/data-sources/repo";
import type { Db } from "@/lib/db/types";
import { listJobs } from "@/lib/imports/repo";
import { STATUS_LABELS, type ImportStatus } from "@/lib/imports/state";

type SP = Record<string, string | string[] | undefined>;

export async function ImportList({ core, sp, path, hrefBase }: { core: Db; sp: SP; path: string; hrefBase?: string }) {
  const sources = await listSources(core);
  const status = pick(sp.status, Object.keys(STATUS_LABELS) as ImportStatus[]);
  const product = pick(sp.product, PRODUCTS);
  const source = pick(sp.source, sources.map((s) => s.id));
  const before = typeof sp.before === "string" ? sp.before : undefined;
  const { jobs, nextBefore } = await listJobs(core, { before, status: status || undefined, product: product || undefined, sourceId: source || undefined });
  const values = { status, product, source };
  const qs = new URLSearchParams(Object.entries(values).filter(([, v]) => v) as [string, string][]);
  const withQs = (extra?: string) => `${path}${qs.size || extra ? "?" : ""}${qs.toString()}${qs.size && extra ? "&" : ""}${extra ?? ""}`;
  const filtered = Object.values(values).some(Boolean);
  return (
    <>
      <AdminFilters
        label="Filter imports"
        clearHref={path}
        values={values}
        fields={[
          { kind: "select", name: "status", label: "Status", all: "Any status", options: Object.entries(STATUS_LABELS) },
          { kind: "select", name: "product", label: "Product", all: "All products", options: Object.entries(PRODUCT_LABELS) },
          { kind: "select", name: "source", label: "Data source", all: "All sources", options: sources.map((s) => [s.id, s.name] as const) },
        ]}
      />
      {filtered && jobs.length === 0 ? (
        <p className="rounded border border-line px-4 py-6 text-sm text-muted">No imports match these filters.</p>
      ) : (
        <JobsTable jobs={jobs} hrefBase={hrefBase} />
      )}
      {(before !== undefined || nextBefore) && (
        <nav aria-label="Pages" className="mt-4 flex gap-4 text-sm">
          {before !== undefined && <Link href={withQs()} className="text-muted hover:text-ink">Newest</Link>}
          {nextBefore && <Link href={withQs(`before=${encodeURIComponent(nextBefore)}`)} className="text-muted hover:text-ink">Older</Link>}
        </nav>
      )}
    </>
  );
}
