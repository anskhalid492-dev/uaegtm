import { AccessDenied } from "@/components/admin/access-denied";
import { IdentityChecks } from "@/components/admin/datamgmt/identity-checks";
import { OverviewTable } from "@/components/admin/datamgmt/overview-table";
import { PageHeader } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listDatasets } from "@/lib/datamgmt/overview";
import { formatUaeTime } from "@/lib/format";
import { lastRuns } from "@/lib/identity/operations";
import { importEnv } from "@/lib/imports/env";

export const dynamic = "force-dynamic";

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="border-s border-line ps-4 first:border-s-0 first:ps-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
      {hint && <dd className="text-xs text-muted">{hint}</dd>}
    </div>
  );
}

export default async function DataOverviewPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const env = await importEnv();
  const rows = await listDatasets(env.core, env.intakeFor);
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((a, r) => a + f(r), 0);
  const n = (x: number) => x.toLocaleString("en-US");
  const checked = rows.filter((r) => r.summary);
  const local = env.intakeFor("local");
  const published = await local.prepare("SELECT COUNT(*) AS n FROM locations WHERE publish_status = 'published' AND duplicate_of IS NULL").first<{ n: number }>();
  const runs = env.identity ? await lastRuns(local) : [];
  // Phase 3.1: pairs found by Normalise live in the identity database; earlier check signals in review items.
  const matchOpen = env.identity ? ((await env.identity.prepare("SELECT COUNT(*) AS n FROM match_candidates WHERE status = 'open'").first<{ n: number }>())?.n ?? 0) : 0;

  return (
    <>
      <PageHeader
        title="Data overview"
        description="Every dataset, counted from the databases. Staged records are unpublished: customers can't search or export them. Run checks to find what needs a person's decision."
      />
      <dl className="mb-6 flex flex-wrap gap-x-5 gap-y-3" aria-label="Totals">
        <Stat label="Datasets" value={n(rows.length)} />
        <Stat label="Staged records" value={n(sum((r) => r.staged))} />
        <Stat label="Rejected rows" value={n(sum((r) => r.job?.rejected ?? 0))} hint="in latest imports" />
        <Stat label="Open review items" value={n(sum((r) => r.openTotal))} />
        <Stat label="Duplicate/branch candidates" value={n(env.identity ? matchOpen : sum((r) => (r.open.duplicate_candidate ?? 0) + (r.open.branch_candidate ?? 0)))} hint={env.identity ? "to review in Duplicates & branches" : undefined} />
        <Stat label="Published records" value={n(published?.n ?? 0)} hint="each source needs approved usage and publishing" />
      </dl>
      <OverviewTable
        rows={rows.map((r) => ({
          sourceId: r.sourceId,
          name: r.name,
          product: r.product,
          jobStatus: r.job?.status ?? null,
          jobId: r.job?.id ?? null,
          staged: r.staged,
          rejected: r.job?.rejected ?? null,
          open: r.openTotal,
          candidates: (r.open.duplicate_candidate ?? 0) + (r.open.branch_candidate ?? 0),
          checked: r.checkedAt ? formatUaeTime(r.checkedAt) : null,
          geo: r.summary && r.summary.records ? `${n(r.summary.geography.matched)} of ${n(r.summary.records)}` : null,
          cat: r.summary && r.summary.records ? `${n(r.summary.category.matched)} of ${n(r.summary.records)}` : null,
          readiness: r.readiness,
        }))}
      />
      {checked.length === 0 && rows.length > 0 && <p className="mt-3 text-sm text-muted">No dataset has been checked yet.</p>}
      {env.identity && <div className="mt-6"><IdentityChecks available={!!env.normalizeWorkflow} runs={runs.map((r) => ({ ...r, when: formatUaeTime(r.started_at) }))} /></div>}
    </>
  );
}
