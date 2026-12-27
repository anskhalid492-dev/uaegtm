import Link from "next/link";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { ColumnsTable } from "@/components/admin/datamgmt/columns-table";
import { NormalizePanel } from "@/components/admin/datamgmt/normalize-panel";
import { RunChecks } from "@/components/admin/datamgmt/run-checks";
import { EmptyState, PageHeader, Panel, StatusBadge } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { listDatasets } from "@/lib/datamgmt/overview";
import { datasetProfile } from "@/lib/datamgmt/profiling";
import { KIND_LABEL, REVIEW_KINDS } from "@/lib/datamgmt/review";
import { formatUaeTime } from "@/lib/format";
import { importEnv } from "@/lib/imports/env";
import { emirateName } from "@/lib/imports/transform";
import { REAL_DATA_PROCESSING_APPROVED } from "@/lib/normalize/batch";
import { GOOGLE_CONTENT_LICENCE_CLEARED, publicationReadiness } from "@/lib/normalize/publish";
import { b2bNormalizeStatus, normalizeStatus } from "@/lib/normalize/status";
import { b2bPublicationReadiness } from "@/lib/normalize/b2b-publish";
import { getCloudflareContext } from "@opennextjs/cloudflare";

export const dynamic = "force-dynamic";
const n = (x: number) => x.toLocaleString("en-US");
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : 0);

export default async function DataProfilingPage({ params }: PageProps<"/admin/data-profiling/[id]">) {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const { id } = await params;
  const env = await importEnv();
  const p = await datasetProfile(env.core, id);
  if (!p) notFound();
  const ds = (await listDatasets(env.core, env.intakeFor)).find((d) => d.sourceId === id);
  const rows = p.dataRows;
  const norm =
    p.source.product === "local"
      ? await normalizeStatus(env.core, env.intakeFor("local"), env.identity, id)
      : p.source.product === "b2b"
        ? await b2bNormalizeStatus(env.core, env.intakeFor("b2b"), env.identity, id)
        : null;
  const { env: raw } = await getCloudflareContext({ async: true });
  const publish = norm?.product === "b2b" && norm.batch
    ? await b2bPublicationReadiness({ core: env.core, b2b: env.intakeFor("b2b"), identity: env.identity, appEnv: (raw as unknown as { APP_ENV?: string }).APP_ENV }, norm.batch.batch_id)
    : norm?.product === "local" && norm.batch ? await publicationReadiness({ core: env.core, local: env.intakeFor("local"), identity: env.identity, appEnv: (raw as unknown as { APP_ENV?: string }).APP_ENV }, norm.batch.batch_id) : null;
  const c = p.checks?.summary;
  const damagedCols = p.columns.filter((x) => x.scientific > 0);
  const readiness: Array<{ label: string; ok: boolean; detail: string }> = [
    { label: "Usage permission", ok: p.source.usagePermission === "approved", detail: p.source.usagePermission === "approved" ? "Approved" : `Currently "${p.source.usagePermission}"` },
    { label: "Founder approval for real data (C-148)", ok: REAL_DATA_PROCESSING_APPROVED, detail: REAL_DATA_PROCESSING_APPROVED ? "Approved by the founder" : "Not approved: launch blocker" },
    { label: "Listing content licence (C-09)", ok: GOOGLE_CONTENT_LICENCE_CLEARED || !p.columns.some((x) => x.cls.note?.includes("C-09")), detail: GOOGLE_CONTENT_LICENCE_CLEARED ? "Cleared by the founder (C-148)" : p.columns.some((x) => x.cls.note?.includes("C-09")) ? "Listing columns with an unconfirmed licence: launch blocker" : "No such columns" },
    { label: "Damaged columns", ok: damagedCols.length === 0, detail: damagedCols.length ? `${damagedCols.length} column(s) with values lost to Excel: re-export as text` : "None" },
    { label: "Places mapped", ok: !!c && c.geography.review === 0, detail: c ? `${n(c.geography.matched)} of ${n(c.records)} records` : "Run checks" },
    { label: "Categories mapped", ok: !!c && c.category.review === 0, detail: c ? `${n(c.category.matched)} of ${n(c.records)} records` : "Run checks" },
    { label: "Normalised records", ok: norm?.batch?.status === "normalized", detail: norm?.batch ? `Normalise step: ${norm.batch.status}` : p.source.product === "local" ? "Not normalised yet" : "B2B arrives in Phase 3.7" },
    { label: "Publishing", ok: !!publish?.ok, detail: publish ? (publish.ok ? "Ready" : `Blocked: ${publish.checks.filter((x) => !x.ok).map((x) => x.label).join(", ")}`) : "Normalise first" },
  ];

  return (
    <>
      <PageHeader
        title={p.source.name}
        description="Profile of the latest completed import. Aggregates only: possibly personal columns are counted, never shown."
        actions={
          <Link href="/admin/data-profiling" className="text-sm text-muted hover:text-ink">
            All datasets
          </Link>
        }
      />
      {ds && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded border border-line px-4 py-3 text-sm">
          <span>
            {n(ds.staged)} staged records · {n(ds.openTotal)} open review items · {ds.checkedAt ? `checked ${formatUaeTime(ds.checkedAt)}` : "never checked"}
          </span>
          <RunChecks sourceId={ds.sourceId} label={ds.checkedAt ? "Re-run checks" : "Run checks"} />
        </div>
      )}
      {!p.job ? (
        <EmptyState title="No completed import" body="This source has no completed import to profile yet." />
      ) : (
        <div className="space-y-6">
          <Panel title="Dataset">
            <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div><dt className="text-muted">Files</dt><dd>{p.files.map((f) => f.name).join(", ")}</dd></div>
              <div><dt className="text-muted">Imported</dt><dd>{formatUaeTime(p.job.createdAt)} by {p.job.createdBy}</dd></div>
              <div><dt className="text-muted">Collection method</dt><dd>{p.source.collectionMethod}</dd></div>
              <div><dt className="text-muted">Lines in file</dt><dd>{n(p.files.reduce((a, f) => a + f.rows, 0))} ({n(p.files.reduce((a, f) => a + f.emptyRows, 0))} empty)</dd></div>
              <div><dt className="text-muted">Data rows</dt><dd>{n(rows)}</dd></div>
              <div><dt className="text-muted">Columns</dt><dd>{n(p.columns.length)}</dd></div>
              <div><dt className="text-muted">Imported / rejected / duplicate</dt><dd>{n(p.job.processed ?? 0)} / {n(p.job.rejected ?? 0)} / {n(p.job.duplicate ?? 0)}</dd></div>
              <div><dt className="text-muted">Parse errors</dt><dd>{n(p.files.reduce((a, f) => a + f.parseErrors, 0))}</dd></div>
              <div><dt className="text-muted">Last checked</dt><dd>{p.checks ? `${formatUaeTime(p.checks.at)} by ${p.checks.by}` : "Never"}</dd></div>
            </dl>
          </Panel>

          <Panel title="Import readiness" description="Every row must pass before any record can be published.">
            <ul className="divide-y divide-line text-sm">
              {readiness.map((r) => (
                <li key={r.label} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span><span className="font-medium">{r.label}</span><span className="block text-muted">{r.detail}</span></span>
                  <StatusBadge tone={r.ok ? "ok" : "warn"}>{r.ok ? "Pass" : "Not ready"}</StatusBadge>
                </li>
              ))}
            </ul>
          </Panel>

          {norm && <NormalizePanel status={norm} available={!!env.identity && !!env.normalizeWorkflow} readiness={publish} />}

          <Panel title={`Columns (${p.columns.length})`} description="Fill rate, type, damage and mapping for every source column, with its privacy and licence class.">
            <ColumnsTable
              sourceId={id}
              rows={p.columns.map((x) => ({
                header: x.header, targetLabel: x.targetLabel, action: x.action, inferred: x.inferred, filled: x.filled, filledPct: pct(x.filled, rows),
                distinct: x.distinctCapped ? `${n(x.distinct)}+` : n(x.distinct), damaged: x.scientific, issues: x.otherIssues,
                privacy: x.cls.privacy, licence: x.cls.licence, note: x.cls.note, confirmed: x.cls.confirmed,
              }))}
            />
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Geographic distribution" description={c ? "Emirate and area values as written in the source, and the place each maps to." : "Run checks to map areas to places."}>
              {c ? (
                <div className="space-y-4 text-sm">
                  <ul>{c.emirates.map((e) => <li key={e.code ?? "none"} className="flex justify-between"><span>{e.code ? emirateName(e.code) : "No emirate"}</span><span className="tabular-nums">{n(e.n)}</span></li>)}</ul>
                  {c.areas.length === 0 ? <p className="text-muted">The source has no area values.</p> : <table className="w-full">
                    <thead><tr className="text-left text-xs text-muted"><th className="py-1">Area as written</th><th>Maps to</th><th className="text-right">Records</th></tr></thead>
                    <tbody className="divide-y divide-line">
                      {c.areas.map((a) => (
                        <tr key={a.value}><td className="py-1.5" dir="auto">{a.value}</td><td>{a.place ?? <StatusBadge tone="warn">In review</StatusBadge>}</td><td className="text-right tabular-nums">{n(a.n)}</td></tr>
                      ))}
                    </tbody>
                  </table>}
                </div>
              ) : (
                <p className="text-sm text-muted">Not checked yet.</p>
              )}
            </Panel>
            <Panel title="Review summary" description="Open items for this dataset.">
              <ul className="divide-y divide-line text-sm">
                {REVIEW_KINDS.map((k) => (
                  <li key={k} className="flex justify-between py-1.5">
                    <Link href={`/admin/review-queue?source=${id}&kind=${k}`} className="underline-offset-2 hover:underline">{KIND_LABEL[k]}</Link>
                    <span className="tabular-nums">{n(p.open[k] ?? 0)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          {p.profile && (
            <Panel title="Validation" description="Per mapped field: how many values were usable and which problems the import found.">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-muted"><th className="py-1">Field</th><th className="pe-6 text-right">Filled</th><th>Problems</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {p.profile.fields.map((f) => (
                    <tr key={f.key}>
                      <td className="py-1.5">{f.label}</td>
                      <td className="pe-6 text-right tabular-nums">{n(f.filled)}</td>
                      <td className="text-muted">{Object.entries(f.problems).map(([k, v]) => `${k.replace(/_/g, " ")}: ${n(v)}`).join(", ") || "None"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
          )}
        </div>
      )}
    </>
  );
}
