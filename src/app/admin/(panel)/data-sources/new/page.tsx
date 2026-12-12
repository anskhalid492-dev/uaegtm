import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader } from "@/components/admin/page-header";
import { SourceForm } from "@/components/admin/source-form";
import { getAdminAccess } from "@/lib/admin/guard";

export const dynamic = "force-dynamic";

export default async function NewDataSourcePage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;

  return (
    <>
      <PageHeader title="Add data source" description="New sources start with usage pending review and publishing blocked." />
      <SourceForm />
    </>
  );
}
