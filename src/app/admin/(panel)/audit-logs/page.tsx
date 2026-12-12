import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { AuditTable } from "@/components/admin/data-ops-tables";
import { PageHeader } from "@/components/admin/page-header";
import { getAdminAccess } from "@/lib/admin/guard";
import { listAudit } from "@/lib/audit/log";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function AuditLogsPage({ searchParams }: PageProps<"/admin/audit-logs">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const raw = (await searchParams).before;
  const before = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : undefined;
  const { rows, nextBefore } = await listAudit(await getCoreDb(), { before });

  return (
    <>
      <PageHeader
        title="Audit logs"
        description="Sign-ins and every change made in the admin panel, newest first. Failed sign-ins are recorded without the typed email or password."
      />
      <AuditTable rows={rows} />
      {(before !== undefined || nextBefore !== null) && (
        <nav aria-label="Pages" className="mt-4 flex gap-4 text-sm">
          {before !== undefined && <Link href="/admin/audit-logs" className="text-muted hover:text-ink">Newest</Link>}
          {nextBefore !== null && <Link href={`/admin/audit-logs?before=${nextBefore}`} className="text-muted hover:text-ink">Older</Link>}
        </nav>
      )}
    </>
  );
}
