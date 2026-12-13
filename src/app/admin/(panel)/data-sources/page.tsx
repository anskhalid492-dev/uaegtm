import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { SourcesTable } from "@/components/admin/data-ops-tables";
import { buttonClass, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listSources } from "@/lib/data-sources/repo";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function DataSourcesPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sources = await listSources(await getCoreDb());

  return (
    <>
      <PageHeader
        title="Data sources"
        description="Every database is registered here before it's imported. Records from a source can only be published once its usage is approved and publishing is switched on."
        actions={
          <Link href="/admin/data-sources/new" className={buttonClass()}>
            Add data source
          </Link>
        }
      />
      <SourcesTable sources={sources} />
    </>
  );
}
