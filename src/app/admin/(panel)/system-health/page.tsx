import { AccessDenied } from "@/components/admin/access-denied";
import { PageHeader, Panel, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { getAppEnv } from "@/lib/app-env";
import { getCoreDb } from "@/lib/db/core";
import { readinessChecks } from "@/lib/launch/readiness";
import { DEDUP_PREFIX, ENC_PREFIX } from "@/lib/identity/crypto";
import { UsagePanel } from "@/components/admin/usage-panel";
import { currentUsage } from "@/lib/usage/env";
import { decide } from "@/lib/usage/guard";
import { loadKeyFamily, loadPrivacyKeys, type KeyStatus, type PrivacyKeyEnv } from "@/lib/privacy/keys";
import type { JournalStore } from "@/lib/privacy/journal";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import Link from "next/link";
import { readOverview } from "@/lib/admin/overview";
import { HealthChecks } from "./health-checks";
import { PrivacyKeyGenerator } from "./privacy-key";

export const dynamic = "force-dynamic";

export default async function SystemHealthPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { env } = await getCloudflareContext({ async: true });
  const appEnv = getAppEnv(env as { APP_ENV?: string });
  const keys = await loadPrivacyKeys(env as unknown as PrivacyKeyEnv);
  const core = await getCoreDb();
  const [checks, overview] = await Promise.all([readinessChecks(core, appEnv, new Date(), keys, (env as unknown as { FILES?: JournalStore }).FILES), readOverview(core)]);
  const failures = [
    { n: overview.billing.failedEvents, label: "failed payment events", href: "/admin/billing/events?status=failed" },
    { n: overview.imports.failed, label: "failed imports", href: "/admin/jobs?status=failed" },
    { n: overview.backups.failedLast7Days, label: "failed backups in the last 7 days", href: "/admin/backups" },
  ];
  const nextVersion = keys.ok ? Math.max(...keys.versions) + 1 : 1;
  const worker = appEnv === "production" ? "uaegtm" : "uaegtm-staging";
  // Contact value keys (ADR-0009) are needed only where the identity database exists.
  const hasIdentity = !!(env as unknown as { IDENTITY_DB?: unknown }).IDENTITY_DB;
  const contactKeys = hasIdentity
    ? [
        { prefix: DEDUP_PREFIX, label: "De-duplication key", status: await loadKeyFamily(env as unknown as PrivacyKeyEnv, DEDUP_PREFIX, { name: "HMAC", hash: "SHA-256" }) },
        { prefix: ENC_PREFIX, label: "Encryption key", status: await loadKeyFamily(env as unknown as PrivacyKeyEnv, ENC_PREFIX, { name: "AES-GCM" }) },
      ]
    : [];
  const next = (s: KeyStatus) => (s.ok ? Math.max(...s.versions) + 1 : 1);
  // Usage of the whole account (C-50). Reading failures are shown, never hidden.
  const usage = await currentUsage().catch((e: unknown) => ({ ok: false as const, reason: e instanceof Error ? e.message : "Usage could not be read" }));
  const usageState = usage.ok ? { ...usage, decision: decide(usage.reading, { add: {} }) } : usage;

  return (
    <>
      <PageHeader
        title="System health"
        description="Checks the database, cache, file storage, job queue and configured secrets in this environment. Running the checks writes a small test value to the cache, file storage and queue, then removes the stored file. Each run is recorded in the audit log."
      />
      <Panel title="Pre-launch safeguards" description={`Read from the ${appEnv} database when this page loaded. In production these must all pass until launch is approved.`} className="mb-6">
        <ul className="divide-y divide-line">
          {checks.map((c) => (
            <li key={c.key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <span>
                <span className="font-medium">{c.label}</span>
                <span className="block text-muted">{c.detail}</span>
              </span>
              <StatusBadge tone={c.ok ? "ok" : "error"}>{c.ok ? "Pass" : "Check"}</StatusBadge>
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Failures elsewhere" description="Counted from the database when this page loaded." className="mb-6">
        <ul className="divide-y divide-line">
          {failures.map((f) => (
            <li key={f.label} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <span><span className="font-medium tabular-nums">{f.n.toLocaleString("en-US")}</span> {f.label}</span>
              {f.n > 0 ? <Link href={f.href} className="text-brand-green underline-offset-2 hover:underline">Open<span className="sr-only"> {f.label}</span></Link> : <StatusBadge tone="ok">None</StatusBadge>}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Suppression hashing key" description="Suppressed emails, phones and LinkedIn profiles are stored only as keyed hashes. Imports and privacy checks refuse to run without a key." className="mb-6">
        <PrivacyKeyGenerator nextVersion={nextVersion} worker={worker} />
      </Panel>
      {contactKeys.length > 0 && (
        <Panel title="Contact value keys" description="Emails and phone numbers in the identity database are stored encrypted, and found again through a keyed fingerprint. Imports into the identity database refuse to run until both keys are set. Each key is separate from the suppression key." className="mb-6">
          {contactKeys.map((k) => (
            <div key={k.prefix} className="border-b border-line last:border-0">
              <div className="flex items-center justify-between gap-3 px-4 pt-3 text-sm">
                <span className="font-medium">{k.label}</span>
                <StatusBadge tone={k.status.ok ? "ok" : "error"}>{k.status.ok ? `Set (version ${k.status.versions.join(", ")})` : "Not set"}</StatusBadge>
              </div>
              {!k.status.ok && k.status.reason !== `Secret ${k.prefix}_1 is not set` && <p className="px-4 pt-1 text-sm text-muted">{k.status.reason}</p>}
              <PrivacyKeyGenerator nextVersion={next(k.status)} worker={worker} prefix={k.prefix} />
            </div>
          ))}
        </Panel>
      )}
      <UsagePanel state={usageState} />
      <HealthChecks />
    </>
  );
}
