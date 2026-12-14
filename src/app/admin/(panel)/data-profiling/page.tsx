import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { EmptyState, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DataProfilingListPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { results } = await (await getCoreDb())
    .prepare(
      `SELECT s.id, s.name, s.product, j.created_at, j.rows_processed FROM data_sources s
         JOIN import_jobs j ON j.id = (SELECT id FROM import_jobs x WHERE x.source_id = s.id AND x.status = 'completed' ORDER BY x.created_at DESC LIMIT 1)
        ORDER BY s.name COLLATE NOCASE`,
    )
    .all<{ id: string; name: string; product: string; created_at: string; rows_processed: number | null }>();
  return (
    <>
      <PageHeader title="Data profiling" description="Column-by-column profile of each dataset's latest completed import: completeness, types, damage, mapping, and privacy and licence classes. Aggregates only; no record values." />
      {results.length === 0 ? (
        <EmptyState title="No imported datasets yet" body="Complete an import in the Import center to profile it here." />
      ) : (
        <ul className="divide-y divide-line rounded border border-line">
          {results.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <Link href={`/admin/data-profiling/${r.id}`} className="font-medium underline-offset-2 hover:underline">
                {r.name}
              </Link>
              <span className="text-muted">
                {(r.rows_processed ?? 0).toLocaleString("en-US")} rows imported {formatUaeTime(r.created_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
