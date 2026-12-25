import { AccessDenied } from "@/components/admin/access-denied";
import { HelpSettingsForm } from "@/components/admin/help/managers";
import { HelpTabs } from "@/components/admin/help/tabs";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { getSettings } from "@/lib/help/service";

export const dynamic = "force-dynamic";

export default async function HelpSettingsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [s, slugs] = await Promise.all([getSettings(core), core.prepare("SELECT slug FROM help_articles ORDER BY slug").all<{ slug: string }>()]);
  return (
    <>
      <PageHeader title="Help Center" description="Settings for the public Help Center. Every change is audited." />
      <HelpTabs current="settings" />
      <HelpSettingsForm initial={s} slugs={slugs.results.map((x) => x.slug)} />
    </>
  );
}
