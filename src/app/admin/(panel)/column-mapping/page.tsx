import { AccessDenied } from "@/components/admin/access-denied";
import { TemplatesTable } from "@/components/admin/data-ops-tables";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { listTemplates } from "@/lib/imports/workflow";

export const dynamic = "force-dynamic";

export default async function ColumnMappingPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const templates = await listTemplates(await getCoreDb());

  return (
    <>
      <PageHeader
        title="Field mapping"
        description="Saved field-mapping templates: which source column goes to which standard field, kept as a custom attribute, or ignored. Apply one in an import's mapping step (suggestions are made automatically from column names); each save creates a new version."
      />
      <TemplatesTable
        templates={templates.map((t) => ({
          id: t.id,
          name: t.name,
          version: t.version,
          product: t.product,
          sourceName: t.sourceName,
          mapped: t.mapping.columns.filter((c) => c.action === "map").length,
          extra: t.mapping.columns.filter((c) => c.action === "extra").length,
          ignored: t.mapping.columns.filter((c) => c.action === "ignore").length,
          createdAt: t.createdAt,
          createdBy: t.createdBy,
        }))}
      />
    </>
  );
}
