import { AccessDenied } from "@/components/admin/access-denied";
import { ItemManager } from "@/components/admin/press/press-admin";
import { PressTabs } from "@/components/admin/press/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import * as press from "@/lib/press/service";

// Admin → Marketing → Press & Media Kit → Screenshots (C-144).
export const dynamic = "force-dynamic";

export default async function Page() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const items = await press.items(core, { kinds: ["screenshot"] });
  return (
    <>
      <PageHeader title="Screenshots" description="Real UAEGTM screens only, on synthetic demonstration data. Never upload screens with customer data, contact values or keys." />
      <PressTabs current="screenshots" />
      <ItemManager kinds={["screenshot"]} items={items} title="Screenshots" accept="image/png,image/jpeg,image/webp" hint="PNG, JPEG or WebP up to 10 MB." />
    </>
  );
}
