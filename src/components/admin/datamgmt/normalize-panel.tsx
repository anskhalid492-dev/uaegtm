"use client";

// Normalise step of a dataset (Phase 3.1b): start, follow, cancel or resume, and the results.
// Counts only: no record values, so nothing personal is shown here.

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, ConfirmDialog, Notice, Panel, StatusBadge } from "@/components/ui";
import type { Check } from "@/lib/normalize/publish";
import type { B2BNormalizeStatus, NormalizeStatus } from "@/lib/normalize/status";
import { adminPost } from "./api";

const n = (x: number | undefined) => (x ?? 0).toLocaleString("en-US");
const STATUS: Record<string, { label: string; tone: "ok" | "warn" | "error" | "neutral" }> = {
  running: { label: "Running", tone: "warn" },
  normalized: { label: "Normalised (drafts)", tone: "ok" },
  failed: { label: "Failed", tone: "error" },
  cancelled: { label: "Cancelled", tone: "neutral" },
  published: { label: "Published", tone: "ok" },
  withdrawn: { label: "Withdrawn", tone: "neutral" },
};
const CANDIDATE: Record<string, string> = { possible_duplicate: "Possible duplicates", possible_branch: "Possible branches", conflicting_identity: "Conflicting identities" };

export function NormalizePanel({ status, available, readiness }: { status: NormalizeStatus | B2BNormalizeStatus; available: boolean; readiness: { ok: boolean; preview?: boolean; checks: Check[] } | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const b = status.batch;
  const running = b?.status === "running";
  const publishWaiting = publishing && b?.status === "normalized";

  // While running (or publishing in the background), refresh every few seconds so progress is visible.
  useEffect(() => {
    if (!running && !publishWaiting) return;
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [running, publishWaiting, router]);

  const act = async (body: Record<string, unknown>) => {
    setBusy(true);
    setErr(null);
    const r = await adminPost<{ started?: boolean }>("/api/admin/datamgmt", body);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    if (body.action === "normalize.publish" && r.data.started) setPublishing(true);
    router.refresh();
  };

  const b2b = status.product === "b2b";
  const c = b?.counts as (Record<string, number | undefined> & { problems?: Record<string, number> }) | undefined;
  const figures: [string, number | undefined][] =
    status.product === "b2b"
      ? [
          ["Draft contacts", status.contacts],
          ["Published contacts", status.published],
          ["Companies", status.companies],
          ["New contacts", c?.contactsCreated],
          ["Joined to an existing contact", c?.contactsLinked],
          ["Updated (re-export)", c?.contactsUpdated],
          ["Unchanged", c?.unchanged],
          ["Role changes kept as history", c?.roleChanges],
          ["Recycled work emails", c?.recycledEmails],
          ["Older file (newer values kept)", c?.olderObservations],
          ["Contact points", c?.contactPoints],
          ["of which new", c?.newContactPoints],
          ["Records left out (suppressed)", c?.suppressedRecords],
          ["Contact values left out (suppressed)", c?.suppressedContacts],
          ["Skipped (already published)", c?.alreadyPublished],
          ["Skipped (no person)", c?.skippedNoPerson],
        ]
      : [
          ["Draft businesses", status.drafts],
          ["Added to an existing business", c?.linkedExisting],
          ["Contact points", c?.contactPoints],
          ["of which new", c?.newContactPoints],
          ["Records left out (suppressed)", c?.suppressedRecords],
          ["Contact values left out (suppressed)", c?.suppressedContacts],
          ["Skipped (already published)", c?.alreadyPublished],
          ["Skipped (no name)", c?.skippedNoName],
          ["Skipped (outside the UAE)", c?.skippedOutsideUae],
        ];
  const problems = Object.entries(c?.problems ?? {}).sort((x, y) => y[1] - x[1]);
  const action =
    !b || b.status === "failed" || b.status === "cancelled" ? (
      <Button size="sm" variant="secondary" disabled={busy || !available || !status.staged} onClick={() => act({ action: "normalize.start", jobId: status.jobId })}>
        {busy ? "Starting…" : b ? "Resume" : "Normalise records"}
      </Button>
    ) : running ? (
      <Button size="sm" variant="quiet" disabled={busy} onClick={() => act({ action: "normalize.cancel", batchId: b.batch_id })}>
        Cancel
      </Button>
    ) : null;

  return (
    <Panel
      title="Normalise"
      description={
        b2b
          ? `Turns staged rows into draft contacts and companies (each company once), using rule set v${status.ruleVersion}. Never merges on a name. Drafts are never searchable or exportable.`
          : `Turns staged records into draft businesses with shared identities, using rule set v${status.ruleVersion}. Drafts are never searchable; publishing is a separate, later step.`
      }
      actions={
        <span className="flex items-center gap-2">
          {b && <StatusBadge tone={STATUS[b.status].tone}>{b.status === "published" && (b as { preview?: number }).preview ? "Published (staging preview)" : STATUS[b.status].label}</StatusBadge>}
          {action}
        </span>
      }
    >
      <div className="space-y-4 text-sm">
        {err && <Notice tone="error">{err}</Notice>}
        {publishWaiting && (
          <Notice tone="info" title="Publishing in the background">
            Published contacts go up as each part finishes; this page refreshes by itself. You can leave it, and the work carries on.
          </Notice>
        )}
        {!available && <Notice tone="info">Normalising needs the identity database, which exists on staging and previews only until Phase 3 reaches production.</Notice>}
        {b?.error && <Notice tone="error" title="The last run stopped">{b.error} Nothing partial is visible to customers; resuming continues from the last finished chunk.</Notice>}
        {!b ? (
          <p className="text-muted">{n(status.staged)} staged records in the latest import, not normalised yet.</p>
        ) : (
          <>
            <p>
              Processed <strong>{n(c?.records)}</strong> of {n(status.staged)} staged records{running ? "…" : "."}
            </p>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
              {figures.map(([label, v]) => (
                <div key={label as string} className="flex justify-between gap-3 border-b border-line py-1">
                  <dt className="text-muted">{label}</dt>
                  <dd className="tabular-nums">{n(v as number)}</dd>
                </div>
              ))}
            </dl>
            {status.product === "b2b" && (
              <B2BChecks checks={status.checks} busy={busy} onRun={() => act({ action: "identity.checks" })} canWithdraw={b.status === "published" || b.status === "normalized"} onWithdraw={(reason) => act({ action: "b2b.withdraw", batchId: b.batch_id, reason })} />
            )}
            {status.product === "b2b" ? (
              <p className="text-muted">Open review groups (shared work email, LinkedIn profile, domain or switchboard): {n(status.groups)}. Nothing is ever merged automatically.</p>
            ) : (
              <div>
                <h3 className="font-medium">Match candidates for review</h3>
                {status.candidates.length ? (
                  <ul className="mt-1 list-inside list-disc text-muted">
                    {status.candidates.map((x) => (
                      <li key={x.kind}>
                        {CANDIDATE[x.kind] ?? x.kind}: {n(x.n)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-muted">None. Nothing is ever merged automatically.</p>
                )}
              </div>
            )}
            {readiness && (b.status === "normalized" || b.status === "published") && (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-medium">Publication readiness</h3>
                  <Button size="sm" disabled={busy || publishing || !readiness.ok || b.status === "published"} onClick={() => act({ action: "normalize.publish", batchId: b.batch_id, product: status.product })}>
                    {b.status === "published" ? (readiness.preview ? "Published as preview" : "Published") : readiness.preview ? "Publish preview (staging only)" : "Publish"}
                  </Button>
                </div>
                <ul className="mt-1 divide-y divide-line">
                  {readiness.checks.map((c) => (
                    <li key={c.key} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                      <span>
                        {c.label}
                        <span className="block text-muted">{c.detail}</span>
                      </span>
                      <StatusBadge tone={c.ok ? "ok" : "warn"}>{c.ok ? "Pass" : "Blocked"}</StatusBadge>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {problems.length > 0 && (
              <div>
                <h3 className="font-medium">Reported by the rules</h3>
                <table className="mt-1 w-full text-left">
                  <tbody>
                    {problems.map(([k, v]) => (
                      <tr key={k} className="border-b border-line">
                        <td className="py-1 font-mono text-xs">{k}</td>
                        <td className="py-1 text-right tabular-nums">{n(v)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </Panel>
  );
}

const CHECK_LABEL: Record<string, string> = { reconcile: "Reconciliation", privacy_sweep: "Privacy sweep", retention: "Retention" };
const DATE = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dubai" });

/** B2B consistency checks (nightly, or on demand) and batch withdrawal. Counts only. */
function B2BChecks({ checks, busy, onRun, canWithdraw, onWithdraw }: { checks: { kind: string; status: string; startedAt: string; summary: Record<string, unknown> }[]; busy: boolean; onRun: () => void; canWithdraw: boolean; onWithdraw: (reason: string) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium">Consistency checks</h3>
        <span className="flex gap-2">
          <Button size="sm" variant="secondary" disabled={busy} onClick={onRun}>
            Run checks now
          </Button>
          {canWithdraw && (
            <Button size="sm" variant="danger" disabled={busy} onClick={() => setOpen(true)}>
              Withdraw batch
            </Button>
          )}
        </span>
      </div>
      {checks.length === 0 ? (
        <p className="text-muted">Not run yet. They run every night; required before real data is published.</p>
      ) : (
        <ul className="divide-y divide-line">
          {checks.map((c) => (
            <li key={c.kind} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
              <span>
                {CHECK_LABEL[c.kind] ?? c.kind}
                <span className="block text-xs text-muted">
                  {DATE.format(new Date(c.startedAt))} ·{" "}
                  {Object.entries(c.summary)
                    .filter(([k, v]) => typeof v === "number" && k !== "people" && k !== "peopleChecked")
                    .map(([k, v]) => `${k.replace(/([A-Z])/g, " $1").toLowerCase()}: ${n(v as number)}`)
                    .join(" · ")}
                </span>
              </span>
              <StatusBadge tone={c.status === "ok" ? "ok" : c.status === "issues" ? "warn" : c.status === "failed" ? "error" : "neutral"}>{c.status}</StatusBadge>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={open}
        title="Withdraw this batch?"
        confirmLabel="Withdraw batch"
        confirmDisabled={reason.trim().length < 3}
        onCancel={() => setOpen(false)}
        onConfirm={() => {
          setOpen(false);
          onWithdraw(reason);
        }}
      >
        <p>Its people, and companies only this batch created, become unavailable everywhere at once: search, profiles, lists, reveals and exports. Provenance and history are kept.</p>
        <label className="mt-3 flex flex-col gap-1 text-sm">
          Reason (kept in the audit log)
          <textarea className="rounded border border-line px-3 py-2" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
      </ConfirmDialog>
    </div>
  );
}
