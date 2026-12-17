import { AccessDenied } from "@/components/admin/access-denied";
import { ImportList } from "@/components/admin/import-list";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: PageProps<"/admin/jobs">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  return (
    <>
      <PageHeader
        title="Background jobs"
        description="Import jobs and their status. Every status change is recorded with who or what made it."
      />
      <ImportList core={await getCoreDb()} sp={await searchParams} path="/admin/jobs" />
    </>
  );
}
