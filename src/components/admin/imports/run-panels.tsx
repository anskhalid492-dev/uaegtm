"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Product } from "@/lib/data-sources/model";
import { formatBytes, formatCount, formatUaeTime } from "@/lib/format";
import { api } from "@/lib/imports/browser/client";
import type { CatalogField } from "@/lib/imports/catalog";
import type { Counts } from "@/lib/imports/pipeline";
import type { ImportReport, Profile } from "@/lib/imports/runs";
import { StatusBadge } from "../status-badge";
import { buttonPrimary, buttonQuiet, buttonSecondary } from "./shared";

export type Progress = { run: "validate" | "import"; rowsDone: number; bytesDone: number; bytesTotal: number; updatedAt: string } | null;

const PROBLEM_LABELS: Record<string, string> = {
  invalid_email: "invalid email",
  invalid_phone: "invalid phone",
  scientific_notation: "damaged by Excel",
  invalid_url: "invalid web address",
  invalid_number: "not a number",
  invalid_boolean: "not yes/no",
  invalid_date: "invalid date",
  out_of_range: "out of range",
  unknown_emirate: "not an emirate",
  too_long: "too long",
};
const REJECT_LABELS: Record<string, string> = { missing_identity: "Can't identify the record", missing_name: "Business name missing" };

const pct = (n: number, d: number) => (d > 0 ? `${Math.round((n / d) * 100)}%` : "—");

/** Polls the page while a background run is going. */
function useAutoRefresh(active: boolean, ms = 2500) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), ms);
    return () => clearInterval(t);
  }, [active, ms, router]);
}

export function RunningPanel({ title, body, progress }: { title: string; body: string; progress: Progress }) {
  useAutoRefresh(true);
  const fraction = progress && progress.bytesTotal > 0 ? progress.bytesDone / progress.bytesTotal : 0;
  return (
    <section aria-labelledby="run-h" className="max-w-2xl space-y-4" aria-live="polite">
      <h2 id="run-h" className="text-base font-semibold">{title}</h2>
      <p className="text-sm text-muted">{body}</p>
      <div className="h-2 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)} aria-label={title}>
        <div className="h-full bg-brand-green transition-[width] duration-500" style={{ width: `${Math.max(2, Math.round(fraction * 100))}%` }} />
      </div>
      <p className="text-sm tabular-nums">
        {progress ? (
          <>
            {formatCount(progress.rowsDone)} rows · {formatBytes(progress.bytesDone)} of {formatBytes(progress.bytesTotal)}
            <span className="text-muted"> · updated {formatUaeTime(progress.updatedAt)}</span>
          </>
        ) : (
          <span className="text-muted">Starting…</span>
        )}
      </p>
      <p className="text-xs text-muted">You can leave this page; the work continues in the background.</p>
    </section>
  );
}

function Stat({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "warn" | "error" }) {
  return (
    <div className="border-l-2 border-line py-1 pl-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className={`text-xl font-semibold tabular-nums ${tone === "error" ? "text-danger" : tone === "warn" ? "text-warn" : ""}`}>{value}</dd>
      {note && <dd className="text-xs text-muted">{note}</dd>}
    </div>
  );
}

type PreviewFile = { records: Array<{ row: number; fields: Record<string, unknown>; extra: Record<string, string> | null }>; rejected: Array<{ row: number; reason: string; values: Record<string, string> }> };

function Preview({ jobId, catalog, files }: { jobId: string; catalog: CatalogField[]; files: Profile["files"] }) {
  const [data, setData] = useState<Record<string, PreviewFile> | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    api<{ files: Record<string, PreviewFile> }>(`/api/admin/imports/${jobId}/preview`)
      .then((r) => live && setData(r.files))
      .catch((e) => live && setError(e instanceof Error ? e.message : "Couldn't load the preview."));
    return () => {
      live = false;
    };
  }, [jobId]);
  if (error) return <p className="text-sm text-danger">{error}</p>;
  if (!data) return <p className="text-sm text-muted">Loading preview…</p>;
  const label = (k: string) => catalog.find((f) => f.key === k)?.label ?? k;

  return (
    <div className="space-y-8">
      {files.map((f) => {
        const p = data[f.id];
        if (!p) return null;
        const keys = [...new Set(p.records.flatMap((r) => Object.keys(r.fields)))].filter((k) => !k.endsWith("_match")).slice(0, 7);
        return (
          <div key={f.id} className="space-y-4">
            {files.length > 1 && <h4 className="text-sm font-medium">{f.name}</h4>}
            <div className="overflow-x-auto rounded border border-line">
              <table className="w-full border-collapse text-xs">
                <caption className="sr-only">First cleaned records of {f.name}</caption>
                <thead className="bg-white">
                  <tr className="border-b border-line-strong text-left text-muted">
                    <th scope="col" className="px-2 py-1.5 font-medium">Row</th>
                    {keys.map((k) => (
                      <th key={k} scope="col" className="px-2 py-1.5 font-medium">
                        {label(k)}
                      </th>
                    ))}
                    <th scope="col" className="px-2 py-1.5 font-medium">Extra fields</th>
                  </tr>
                </thead>
                <tbody>
                  {p.records.map((r) => (
                    <tr key={r.row} className="border-b border-line last:border-0 align-top">
                      <td className="px-2 py-1.5 tabular-nums text-muted">{r.row}</td>
                      {keys.map((k) => (
                        <td key={k} className="max-w-[14rem] truncate px-2 py-1.5" title={String(r.fields[k] ?? "")}>
                          {Array.isArray(r.fields[k]) ? (r.fields[k] as string[]).join(", ") : String(r.fields[k] ?? "")}
                        </td>
                      ))}
                      <td className="px-2 py-1.5 tabular-nums text-muted">{r.extra ? Object.keys(r.extra).length : 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {p.rejected.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-sm font-medium">First rejected rows</h4>
                <ul className="divide-y divide-line rounded border border-line text-xs">
                  {p.rejected.map((r) => (
                    <li key={r.row} className="space-y-0.5 px-3 py-2">
                      <p>
                        <span className="tabular-nums text-muted">Row {r.row}:</span> <span className="text-danger">{r.reason}</span>
                      </p>
                      <p className="truncate text-muted">
                        {Object.entries(r.values)
                          .filter(([, v]) => v)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(" · ") || "(empty values)"}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const AVAILABILITY: Record<Product, Array<[string, string]>> = {
  b2b: [["person.email", "Email"], ["person.phone", "Direct phone"], ["company.phone", "Company phone"], ["company.website", "Website"], ["person.linkedin_url", "LinkedIn"]],
  local: [["business.phone", "Phone"], ["business.email", "Email"], ["business.website", "Website"], ["business.place_id", "Google place ID"], ["business.emirate", "Emirate"]],
  creator: [],
};

export function ProfilePanel({ jobId, product, catalog, profile }: { jobId: string; product: Product; catalog: CatalogField[]; profile: Profile }) {
  const router = useRouter();
  const t = profile.totals;
  const dataRows = t.rows - t.emptyRows;
  const toImport = t.created + t.updated;
  const [busy, setBusy] = useState<"approve" | "back" | "rerun" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(kind: "approve" | "back" | "rerun") {
    setBusy(kind);
    setError(null);
    try {
      await api(`/api/admin/imports/${jobId}/${kind === "approve" ? "approve" : kind === "back" ? "back-to-mapping" : "validate"}`, { method: "POST" });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(null);
    }
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="prof-h" className="space-y-4">
        <div>
          <h2 id="prof-h" className="text-base font-semibold">Profile and validation</h2>
          <p className="text-sm text-muted">Every row of the stored file was cleaned and checked on the server. Nothing has been imported yet. Finished {formatUaeTime(profile.finishedAt)}.</p>
        </div>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Stat label="Data rows" value={formatCount(dataRows)} note={t.emptyRows ? `${formatCount(t.emptyRows)} empty rows skipped` : undefined} />
          <Stat label="Unique valid records" value={formatCount(t.valid)} note={pct(t.valid, dataRows)} />
          <Stat label="New for this source" value={formatCount(t.created)} />
          <Stat label="Already imported" value={formatCount(t.updated + t.unchanged)} note={`${formatCount(t.updated)} changed, ${formatCount(t.unchanged)} unchanged`} />
          <Stat label="Duplicates in file" value={formatCount(t.duplicates)} tone={t.duplicates ? "warn" : undefined} />
          <Stat label="Rejected rows" value={formatCount(t.rejected)} tone={t.rejected ? "error" : undefined} />
          <Stat label="On suppression list" value={formatCount(t.suppressed)} tone={t.suppressed ? "warn" : undefined} />
          <Stat label="Values left out" value={formatCount(t.warnings)} note="invalid values, rows kept" tone={t.warnings ? "warn" : undefined} />
        </dl>
      </section>

      <section aria-labelledby="avail-h" className="space-y-3">
        <h3 id="avail-h" className="text-sm font-semibold">Contact availability (valid records)</h3>
        <dl className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          {AVAILABILITY[product].map(([key, label]) => (
            <Stat key={key} label={label} value={pct(t.filled[key] ?? 0, t.valid)} note={`${formatCount(t.filled[key] ?? 0)} records`} />
          ))}
        </dl>
      </section>

      {Object.keys(t.rejectReasons).length > 0 && (
        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Why rows were rejected</h3>
          <ul className="space-y-1 text-sm">
            {Object.entries(t.rejectReasons).map(([code, n]) => (
              <li key={code}>
                <span className="tabular-nums font-medium">{formatCount(n)}</span> · {REJECT_LABELS[code] ?? code}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="fields-h" className="space-y-3">
        <h3 id="fields-h" className="text-sm font-semibold">Completeness by field</h3>
        <div className="overflow-x-auto rounded border border-line">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Completeness and invalid values per field</caption>
            <thead>
              <tr className="border-b border-line-strong text-left text-xs text-muted">
                <th scope="col" className="px-3 py-2 font-medium">Field</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Filled</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Complete</th>
                <th scope="col" className="px-3 py-2 font-medium">Invalid values (left out)</th>
              </tr>
            </thead>
            <tbody>
              {profile.fields.map((f) => (
                <tr key={f.key} className="border-b border-line last:border-0">
                  <td className="px-3 py-1.5">{f.label}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{formatCount(f.filled)}</td>
                  <td className="px-3 py-1.5 text-right tabular-nums">{pct(f.filled, t.valid)}</td>
                  <td className="px-3 py-1.5 text-xs">
                    {Object.entries(f.problems)
                      .map(([p, n]) => `${formatCount(n)} ${PROBLEM_LABELS[p] ?? p}`)
                      .join(", ") || <span className="text-muted">—</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {profile.dimensions.length > 0 && (
        <section aria-labelledby="dist-h" className="space-y-3">
          <h3 id="dist-h" className="text-sm font-semibold">Distribution (valid records)</h3>
          <div className="grid gap-6 sm:grid-cols-2">
            {profile.dimensions.map((d) => (
              <div key={d.dim} className="space-y-2">
                <p className="text-sm font-medium">
                  {d.label} <span className="font-normal text-muted">· {formatCount(d.distinct)} different values</span>
                </p>
                <ul className="space-y-1">
                  {d.top.map((v) => (
                    <li key={v.value} className="grid grid-cols-[1fr_auto] items-center gap-3 text-sm">
                      <span className="relative truncate">
                        <span aria-hidden className="absolute inset-y-0 left-0 rounded-sm bg-brand-green-tint" style={{ width: `${(v.n / d.top[0].n) * 100}%` }} />
                        <span className="relative px-1.5" dir="auto">
                          {v.value}
                        </span>
                      </span>
                      <span className="tabular-nums text-muted">{formatCount(v.n)}</span>
                    </li>
                  ))}
                </ul>
                {d.distinct > d.top.length && <p className="text-xs text-muted">Showing the top {d.top.length}.</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {(profile.encoding.mojibake > 0 || profile.encoding.invalidChars > 0 || t.parseErrors > 0) && (
        <section className="space-y-1 text-sm">
          <h3 className="font-semibold">Encoding and format</h3>
          {profile.encoding.mojibake > 0 && <p>{formatCount(profile.encoding.mojibake)} value(s) look garbled (e.g. &quot;Ã¼&quot;). They are imported as they are.</p>}
          {profile.encoding.invalidChars > 0 && <p className="text-danger">{formatCount(profile.encoding.invalidChars)} value(s) contain invalid characters.</p>}
          {t.parseErrors > 0 && <p>{formatCount(t.parseErrors)} row(s) had quoting problems.</p>}
        </section>
      )}

      <section aria-labelledby="prev-h" className="space-y-3">
        <h3 id="prev-h" className="text-sm font-semibold">Preview of cleaned records</h3>
        <Preview jobId={jobId} catalog={catalog} files={profile.files} />
      </section>

      <div className="space-y-3 border-t border-line pt-4">
        {error && (
          <p role="alert" className="rounded border border-danger bg-danger-tint px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={buttonPrimary} disabled={busy !== null || toImport === 0} onClick={() => act("approve")}>
            {busy === "approve" ? "Starting…" : `Approve and import ${formatCount(toImport)} record${toImport === 1 ? "" : "s"}`}
          </button>
          <button type="button" className={buttonSecondary} disabled={busy !== null} onClick={() => act("back")}>
            Back to mapping
          </button>
          <button type="button" className={buttonQuiet} disabled={busy !== null} onClick={() => act("rerun")}>
            Run validation again
          </button>
          <a href={`/api/admin/imports/${jobId}/errors?run=validate`} className={buttonQuiet}>
            Download error report (CSV)
          </a>
        </div>
        {toImport === 0 && t.valid > 0 && (
          <p role="status" className="text-sm">
            Nothing to import: every valid record in this file is already imported from this source, unchanged.
          </p>
        )}
        <p className="text-xs text-muted">Imported records are staged and unpublished. They can&apos;t be searched or exported until publishing is approved for this source.</p>
      </div>
    </div>
  );
}

export function ReportPanel({ jobId, report }: { jobId: string; report: ImportReport }) {
  const t: Counts = report.totals;
  const minutes = report.durationMs !== null ? report.durationMs / 60000 : null;
  return (
    <section aria-labelledby="rep-h" className="space-y-8">
      <div>
        <h2 id="rep-h" className="text-base font-semibold">Import report</h2>
        <p className="text-sm text-muted">
          Finished {formatUaeTime(report.finishedAt)}
          {minutes !== null && ` · took ${minutes < 1 ? `${Math.max(1, Math.round(minutes * 60))} seconds` : `${minutes.toFixed(1)} minutes`}`}. Records are staged and unpublished.
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Stat label="Rows processed" value={formatCount(t.rows - t.emptyRows)} />
        <Stat label="New records" value={formatCount(t.created)} />
        <Stat label="Updated" value={formatCount(t.updated)} />
        <Stat label="Skipped (unchanged)" value={formatCount(t.unchanged)} />
        <Stat label="Duplicates" value={formatCount(t.duplicates)} tone={t.duplicates ? "warn" : undefined} />
        <Stat label="Rejected" value={formatCount(t.rejected)} tone={t.rejected ? "error" : undefined} />
        <Stat label="Suppressed" value={formatCount(t.suppressed)} tone={t.suppressed ? "warn" : undefined} />
        <Stat label="Values left out" value={formatCount(t.warnings)} tone={t.warnings ? "warn" : undefined} />
      </dl>
      {report.warnings.length > 0 && (
        <ul className="space-y-1 text-sm">
          {report.warnings.map((w) => (
            <li key={w} className="flex gap-2">
              <StatusBadge tone="warn">Warning</StatusBadge>
              {w}
            </li>
          ))}
        </ul>
      )}
      {report.files.length > 1 && (
        <ul className="space-y-1 text-sm">
          {report.files.map((f) => (
            <li key={f.id}>
              <span className="font-medium">{f.name}</span>: {formatCount(f.counts.created)} new, {formatCount(f.counts.updated)} updated, {formatCount(f.counts.rejected)} rejected
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-3">
        <a href={`/admin/imports/${jobId}/records`} className={buttonPrimary}>
          View imported records
        </a>
        <a href={`/api/admin/imports/${jobId}/errors?run=import`} className={buttonSecondary}>
          Download error report (CSV)
        </a>
      </div>
    </section>
  );
}

export function FailedPanel({ jobId, reason }: { jobId: string; reason: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function resume() {
    setBusy(true);
    try {
      await api(`/api/admin/imports/${jobId}/approve`, { method: "POST" });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't resume.");
      setBusy(false);
    }
  }
  return (
    <section className="max-w-2xl space-y-4">
      <h2 className="text-base font-semibold">The import stopped</h2>
      <p role="alert" className="rounded border border-danger bg-danger-tint px-3 py-2 text-sm text-danger">
        {reason ?? "The import failed after several retries."}
      </p>
      <p className="text-sm text-muted">Resuming continues from the last finished chunk. Rows already imported are not imported again.</p>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-3">
        <button type="button" className={buttonPrimary} disabled={busy} onClick={resume}>
          {busy ? "Resuming…" : "Resume import"}
        </button>
        <a href={`/api/admin/imports/${jobId}/errors?run=import`} className={buttonQuiet}>
          Download error report (CSV)
        </a>
      </div>
    </section>
  );
}
