import Link from "next/link";
import { AccessDenied } from "@/components/admin/access-denied";
import { ImportList } from "@/components/admin/import-list";
import { buttonClass, PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: PageProps<"/admin/imports">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  return (
    <>
      <PageHeader
        title="Import center"
        description="Upload a source's files, map their columns, profile and validate them, then import them as staged (unpublished) records. Refreshing a source isn't built yet: upload the new file as a new import."
        actions={
          <Link href="/admin/imports/new" className={buttonClass()}>
            New import
          </Link>
        }
      />
      <ImportList core={await getCoreDb()} sp={await searchParams} path="/admin/imports" hrefBase="/admin/imports" />
    </>
  );
}
