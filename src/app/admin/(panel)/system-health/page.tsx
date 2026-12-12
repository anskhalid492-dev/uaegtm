import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader } from "@/components/admin/page-header";
import { getAdminAccess } from "@/lib/admin/guard";
import { HealthChecks } from "./health-checks";

export const dynamic = "force-dynamic";

export default async function SystemHealthPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;

  return (
    <>
      <PageHeader
        title="System health"
        description="Checks the database, cache, file storage, job queue and configured secrets in this environment. Running the checks writes a small test value to the cache, file storage and queue, then removes the stored file."
      />
      <HealthChecks />
    </>
  );
}
