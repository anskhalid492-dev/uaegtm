import { AccessDenied } from "@/components/admin/access-denied";
import { TemplatesTable } from "@/components/admin/data-ops-tables";
import { PageHeader } from "@/components/admin/page-header";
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
        title="Column mapping"
        description="Saved mapping templates. Apply one while mapping an import to reuse it for the next refresh of the same source. Each save creates a new version."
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
