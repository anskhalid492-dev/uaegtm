import { AccessDenied } from "@/components/admin/access-denied";
import { ItemManager } from "@/components/admin/press/press-admin";
import { PressTabs } from "@/components/admin/press/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import * as press from "@/lib/press/service";

// Admin → Marketing → Press & Media Kit → Brand assets (C-144).
export const dynamic = "force-dynamic";

export default async function Page() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const items = await press.items(core, { kinds: ["logo", "symbol", "icon", "guideline"] });
  return (
    <>
      <PageHeader title="Brand assets" description="Logos, the symbol, icons and brand guideline files. Official files ship with the site and are rebuilt from scripts/brand; uploads are checked by their contents." />
      <PressTabs current="assets" />
      <ItemManager kinds={["logo", "symbol", "icon", "guideline"]} items={items} title="Brand files" accept="image/svg+xml,image/png,image/jpeg,image/webp,application/pdf" hint="SVG, PNG, JPEG or WebP up to 5 MB; brand guidelines as PDF up to 20 MB." />
    </>
  );
}
