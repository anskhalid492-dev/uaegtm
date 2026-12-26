import { AccessDenied } from "@/components/admin/access-denied";
import { ItemManager, RowManager } from "@/components/admin/press/press-admin";
import { PressTabs } from "@/components/admin/press/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import * as press from "@/lib/press/service";

// Admin → Marketing → Press & Media Kit → Results (C-144).
export const dynamic = "force-dynamic";

export default async function Page() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [rows, images] = await Promise.all([press.cases(core), press.items(core, { kinds: ["case_image"] })]);
  return (
    <>
      <PageHeader title="Results & case studies" description="Only verified results with approved evidence. The section stays hidden on the public page until a result is published." />
      <PressTabs current="cases" />
      <RowManager kind="case" rows={rows} images={images} title="Results" addLabel="Add a result" />
      <div className="mt-10"><ItemManager kinds={["case_image"]} items={images} title="Result images" accept="image/png,image/jpeg,image/webp" hint="PNG, JPEG or WebP up to 5 MB. Shown only with a published result." /></div>
    </>
  );
}
