import { AccessDenied } from "@/components/admin/access-denied";
import { PackageManager } from "@/components/admin/press/press-admin";
import { PressTabs } from "@/components/admin/press/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import * as press from "@/lib/press/service";

// Admin → Marketing → Press & Media Kit → Press kit ZIP (C-144).
export const dynamic = "force-dynamic";

export default async function Page() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [pkgs, items] = await Promise.all([press.packages(core), press.items(core, { status: "published" })]);
  const included = items.filter((i) => i.inPackage && i.downloadable && i.source !== "external" && i.kind !== "case_image").map((i) => ({ title: i.title, format: i.format, bytes: i.bytes }));
  return (
    <>
      <PageHeader title="Press kit ZIP" description="Build the downloadable package from what is published. The current package stays public until a new one is built and published." />
      <PressTabs current="packages" />
      <PackageManager packages={pkgs} included={included} />
    </>
  );
}
