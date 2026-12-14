import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { TrialSettingsForm } from "@/components/admin/credits-admin";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getTrialSettings } from "@/lib/credits/settings";
import { listTrialAttempts, suspiciousTrialActivity } from "@/lib/credits/trials";
import { getCoreDb } from "@/lib/db/core";
import { TrialTables } from "./tables";

export const dynamic = "force-dynamic";

export default async function TrialsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [t, attempts, suspicious] = await Promise.all([getTrialSettings(core), listTrialAttempts(core), suspiciousTrialActivity(core)]);
  return (
    <div className="space-y-6">
      <PageHeader title="Credit management" description="Free trial rules, every trial decision, and patterns worth a look. To grant a trial despite the rules, open the workspace's credit page." />
      <CreditTabs active="trials" />
      <TrialSettingsForm initial={t} />
      <TrialTables attempts={attempts} suspicious={suspicious} />
    </div>
  );
}
