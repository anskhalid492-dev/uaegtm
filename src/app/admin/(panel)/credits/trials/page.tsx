import { AccessDenied } from "@/components/admin/access-denied";
import { CreditTabs } from "@/components/admin/credit-tabs";
import { TrialSettingsForm } from "@/components/admin/credits-admin";
import { PageHeader, StatCard } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getTrialSettings } from "@/lib/credits/settings";
import { listTrialAttempts, suspiciousTrialActivity, trialUsage } from "@/lib/credits/trials";
import { getCoreDb } from "@/lib/db/core";
import { TrialTables } from "./tables";

export const dynamic = "force-dynamic";

export default async function TrialsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const core = await getCoreDb();
  const [t, attempts, suspicious, usage] = await Promise.all([getTrialSettings(core), listTrialAttempts(core), suspiciousTrialActivity(core), trialUsage(core)]);
  const n = (v: number) => v.toLocaleString("en-US");
  return (
    <div className="space-y-6">
      <PageHeader title="Credit management" description="Free trial rules, every trial decision, and patterns worth a look. To grant a trial despite the rules, open the workspace's credit page." />
      <CreditTabs active="trials" />
      <section aria-label="Trial usage" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Trials granted" value={n(usage.trials)} />
        <StatCard label="Trial credits granted" value={n(usage.granted)} />
        <StatCard label="Still available" value={n(usage.available)} />
        <StatCard label="Expired unused" value={n(usage.expired)} hint="Recorded as expiry entries in the ledger" />
        <StatCard label="Used, reserved or removed" value={n(usage.other)} />
      </section>
      <TrialSettingsForm initial={t} />
      <TrialTables attempts={attempts} suspicious={suspicious} />
    </div>
  );
}
