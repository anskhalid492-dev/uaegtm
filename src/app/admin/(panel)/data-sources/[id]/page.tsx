import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader } from "@/components/admin/page-header";
import { SourceForm } from "@/components/admin/source-form";
import { getAdminAccess } from "@/lib/admin/guard";
import { getSource } from "@/lib/data-sources/repo";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DataSourcePage({ params }: PageProps<"/admin/data-sources/[id]">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { id } = await params;
  const source = await getSource(await getCoreDb(), id);
  if (!source) notFound();

  return (
    <>
      <PageHeader title={source.name} description={`Created ${formatUaeTime(source.createdAt)} by ${source.createdBy} · last updated ${formatUaeTime(source.updatedAt)} by ${source.updatedBy}`} />
      {/* key: a saved edit reloads the form with the new version */}
      <SourceForm key={source.version} source={source} />
    </>
  );
}
