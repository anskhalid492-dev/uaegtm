"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatBytes, formatCount, formatUaeTime } from "@/lib/format";
import { api } from "@/lib/imports/browser/client";
import { StatusBadge } from "@/components/ui";

export type BackupRow = {
  id: string;
  database: string;
  databaseLabel: string;
  trigger: "scheduled" | "manual";
  status: "running" | "succeeded" | "failed" | "expired";
  startedAt: string;
  finishedAt: string | null;
  sizeBytes: number | null;
  rows: number | null;
  tables: number | null;
  error: string | null;
};
export type DrillRow = {
  id: string;
  backupLabel: string;
  status: "running" | "passed" | "failed";
  startedAt: string;
  finishedAt: string | null;
  tablesChecked: number;
  mismatches: string[];
  error: string | null;
};

const primary = "rounded bg-brand-green px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-green-hover disabled:opacity-50";
const secondary = "rounded border border-line-strong px-2.5 py-1 text-xs text-ink hover:border-ink disabled:opacity-50";
const tone = (s: string) => (s === "succeeded" || s === "passed" ? "ok" : s === "failed" ? "error" : s === "running" ? "warn" : "neutral");
const label: Record<string, string> = { running: "Running", succeeded: "Succeeded", failed: "Failed", expired: "Deleted (retention)", passed: "Passed" };

function duration(a: string, b: string | null) {
  if (!b) return "—";
  const s = Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

export function BackupsPanel(props: {
  configured: boolean;
  missing: string[];
  drillAvailable: boolean;
  settings: { enabled: boolean; frequency: "daily" | "monthly"; retentionDays: number };
  backups: BackupRow[];
  drills: DrillRow[];
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(props.settings.enabled);
  const [frequency, setFrequency] = useState(props.settings.frequency);
  const [days, setDays] = useState(String(props.settings.retentionDays));
  const saved = props.settings;
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const active = props.backups.some((b) => b.status === "running") || props.drills.some((d) => d.status === "running");

  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(t);
  }, [active, router]);

  async function act(key: string, fn: () => Promise<unknown>, done: string) {
    setBusy(key);
    setNote(null);
    try {
      await fn();
      setNote({ ok: true, text: done });
      router.refresh();
    } catch (e) {
      setNote({ ok: false, text: e instanceof Error ? e.message : "Something went wrong." });
    }
    setBusy(null);
  }

  return (
    <div className="space-y-10">
      {!props.configured && (
        <div role="alert" className="max-w-3xl space-y-1 rounded border border-warn bg-warn-tint px-4 py-3 text-sm">
          <p className="font-medium">Backups aren&apos;t set up in this environment yet.</p>
          <p>Missing: {props.missing.join(", ")}. See the backup runbook in the docs for the setup steps.</p>
        </div>
      )}

      <section aria-labelledby="layers-h" className="max-w-3xl space-y-2 text-sm">
        <h2 id="layers-h" className="text-base font-semibold">How data is protected</h2>
        <p>
          <span className="font-medium">Time Travel</span> (built into Cloudflare D1, always on): any database can be restored to any minute of the last 30 days. It&apos;s
          the fastest way to undo a mistake.
        </p>
        <p>
          <span className="font-medium">{saved.frequency === "daily" ? "Daily" : "Monthly"} backup files</span> (this page): a SQL copy of each database{" "}
          {saved.frequency === "daily" ? "every night" : "on the 1st of every month"} at 02:00 UAE time, stored privately with row counts and a checksum.
          Restore drills prove they work. They&apos;re in the same Cloudflare account, so download one now and then to keep a copy elsewhere.
        </p>
      </section>

      <section aria-labelledby="settings-h" className="max-w-3xl space-y-4">
        <h2 id="settings-h" className="text-base font-semibold">Settings</h2>
        <div className="flex flex-wrap items-end gap-6 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-brand-green" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            Scheduled backups on
          </label>
          <fieldset className="space-y-1">
            <legend className="block text-muted">How often</legend>
            <div className="flex gap-4">
              {(["daily", "monthly"] as const).map((f) => (
                <label key={f} className="flex items-center gap-2">
                  <input type="radio" name="backup-frequency" className="h-4 w-4 accent-brand-green" checked={frequency === f} onChange={() => setFrequency(f)} />
                  {f === "daily" ? "Daily (every night)" : "Monthly (the 1st)"}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="space-y-1">
            <span className="block text-muted">Keep backup files for (days)</span>
            <input type="number" min={7} max={365} className="w-24 rounded border border-line-strong px-2 py-1.5 tabular-nums" value={days} onChange={(e) => setDays(e.target.value)} />
          </label>
          <button
            type="button"
            className={primary}
            disabled={busy !== null}
            onClick={() => act("settings", () => api("/api/admin/backups/settings", { method: "PUT", json: { enabled, frequency, retentionDays: Number(days) } }), "Settings saved.")}
          >
            Save settings
          </button>
        </div>
        <p className="text-sm">
          Now: {saved.enabled ? `${saved.frequency === "daily" ? "daily" : "monthly"} backups at 02:00 UAE, kept ${saved.retentionDays} days` : "scheduled backups are off (manual backups still work)"}.
        </p>
        <p className="text-xs text-muted">The 2 newest successful backups of each database are always kept, whatever their age.</p>
      </section>

      <section aria-labelledby="hist-h" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="hist-h" className="text-base font-semibold">Backups</h2>
          <button
            type="button"
            className={primary}
            disabled={!props.configured || busy !== null || active}
            onClick={() => act("run", () => api("/api/admin/backups/run", { method: "POST", json: {} }), "Backup started. Each database is briefly unavailable while it's exported.")}
          >
            {active ? "Backup running…" : "Back up now"}
          </button>
        </div>
        {note && (
          <p role="status" className={`text-sm ${note.ok ? "text-brand-green-hover" : "text-danger"}`}>
            {note.text}
          </p>
        )}
        {props.backups.length === 0 ? (
          <p className="rounded border border-line px-4 py-6 text-sm text-muted">No backups yet. The first runs tonight at 02:00 UAE time, or start one with “Back up now”.</p>
        ) : (
          <div className="overflow-x-auto rounded border border-line">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Backup history, newest first</caption>
              <thead>
                <tr className="border-b border-line-strong text-left text-xs text-muted">
                  <th scope="col" className="px-3 py-2 font-medium">Started</th>
                  <th scope="col" className="px-3 py-2 font-medium">Database</th>
                  <th scope="col" className="px-3 py-2 font-medium">Status</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Size</th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">Rows</th>
                  <th scope="col" className="px-3 py-2 font-medium">Took</th>
                  <th scope="col" className="px-3 py-2 font-medium">Trigger</th>
                  <th scope="col" className="px-3 py-2 font-medium"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {props.backups.map((b) => (
                  <tr key={b.id} className="border-b border-line align-top last:border-0">
                    <td className="whitespace-nowrap px-3 py-2">{formatUaeTime(b.startedAt)}</td>
                    <td className="px-3 py-2">{b.databaseLabel}</td>
                    <td className="px-3 py-2">
                      <StatusBadge tone={tone(b.status)}>{label[b.status]}</StatusBadge>
                      {b.error && <p className="mt-1 max-w-sm text-xs text-danger">{b.error}</p>}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{b.sizeBytes !== null ? formatBytes(b.sizeBytes) : "—"}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{b.rows !== null ? `${formatCount(b.rows)} in ${b.tables} tables` : "—"}</td>
                    <td className="px-3 py-2">{duration(b.startedAt, b.finishedAt)}</td>
                    <td className="px-3 py-2 capitalize">{b.trigger}</td>
                    <td className="space-x-2 whitespace-nowrap px-3 py-2 text-right">
                      {b.status === "succeeded" && (
                        <>
                          <a href={`/api/admin/backups/${b.id}/download`} className={secondary}>
                            Download
                          </a>
                          <button
                            type="button"
                            className={secondary}
                            disabled={!props.drillAvailable || busy !== null || active}
                            title={props.drillAvailable ? undefined : "No drill database is configured"}
                            onClick={() => act(`drill-${b.id}`, () => api(`/api/admin/backups/${b.id}/drill`, { method: "POST" }), "Restore drill started.")}
                          >
                            Restore drill
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="drills-h" className="space-y-3">
        <h2 id="drills-h" className="text-base font-semibold">Restore drills</h2>
        <p className="max-w-3xl text-sm text-muted">
          A drill restores a backup into a separate, empty drill database (never a live one) and checks that every table has exactly the rows the backup recorded.
        </p>
        {props.drills.length === 0 ? (
          <p className="rounded border border-line px-4 py-6 text-sm text-muted">No drills yet. Run one from a successful backup above.</p>
        ) : (
          <ul className="divide-y divide-line rounded border border-line text-sm">
            {props.drills.map((d) => (
              <li key={d.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
                <StatusBadge tone={tone(d.status)}>{label[d.status]}</StatusBadge>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p>
                    {d.backupLabel} · {formatUaeTime(d.startedAt)} · took {duration(d.startedAt, d.finishedAt)}
                  </p>
                  {d.status === "passed" && <p className="text-xs text-muted">All {d.tablesChecked} tables restored with matching row counts.</p>}
                  {d.mismatches.length > 0 && <p className="text-xs text-danger">Mismatched tables: {d.mismatches.join(", ")}</p>}
                  {d.error && <p className="text-xs text-danger">{d.error}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
