import { AccessDenied } from "@/components/admin/access-denied";
import { NewImportForm } from "@/components/admin/imports/new-import-form";
import { PageHeader } from "@/components/admin/page-header";
import { getAdminAccess } from "@/lib/admin/guard";
import { listSources } from "@/lib/data-sources/repo";
import { getCoreDb } from "@/lib/db/core";

export const dynamic = "force-dynamic";

export default async function NewImportPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const sources = (await listSources(await getCoreDb())).filter((s) => s.status === "active");

  return (
    <>
      <PageHeader title="New import" description="Every import belongs to a registered data source, so its collection method and usage permission travel with the records." />
      <NewImportForm sources={sources.map((s) => ({ id: s.id, name: s.name, product: s.product }))} />
    </>
  );
}
