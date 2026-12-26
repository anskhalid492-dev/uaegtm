import { AccessDenied } from "@/components/admin/access-denied";
import { BlogTabs } from "@/components/admin/blog/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { BlogSettingsForm } from "@/components/admin/blog/managers";
import { getSettings } from "@/lib/blog/service";

// Admin → Blog → Settings: open or close the public Blog, and whether search engines may index it.
export const dynamic = "force-dynamic";

export default async function BlogSettingsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const s = await getSettings(await getCoreDb());
  return (
    <>
      <PageHeader title="Blog settings" />
      <BlogTabs current="settings" />
      <BlogSettingsForm open={s.open} indexing={s.indexing} />
    </>
  );
}
