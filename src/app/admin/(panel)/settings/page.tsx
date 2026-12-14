import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getCoreDb } from "@/lib/db/core";
import { formatUaeTime } from "@/lib/format";
import { getContactEmail } from "@/lib/settings/contact";
import { ContactEmailForm } from "./form";

export const dynamic = "force-dynamic";

export default async function GeneralSettingsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [email, saved] = await Promise.all([getContactEmail(core), core.prepare("SELECT updated_at, updated_by FROM app_settings WHERE key = 'contact_email'").first<{ updated_at: string; updated_by: string }>()]);
  return (
    <>
      <PageHeader title="General settings" description="Platform-wide settings. Every change is recorded in the audit log." />
      <ContactEmailForm initial={email} lastSaved={saved ? `${formatUaeTime(saved.updated_at)} by ${saved.updated_by}` : "Default, never changed"} />
    </>
  );
}
