"use client";

// Export flow: choose contact fields, see what the export holds and costs (server preview), confirm
// with a one-time idempotency key (charged once, fields unlocked for the workspace), then the browser
// downloads the CSV, streamed by the server and never stored. Re-downloads are free for 7 days.

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { act } from "@/components/app/act";
import { Button, Choice, ConfirmDialog, Notice } from "@/components/ui";

type Line = {
  action: string;
  name: string;
  fields: number;
  unitCredits: number;
  credits: number;
  isTest: boolean;
};
type Quote = {
  fieldsAlreadyUnlocked: number;
  newFields: number;
  lines: Line[];
  total: number;
  balance: number;
  balanceAfter: number;
  enough: boolean;
  token: string;
};
type Preview = {
  requested: number;
  included: number;
  excluded: number;
  quote: Quote;
};

const n = (x: number) => x.toLocaleString("en-US");
const key = () => crypto.randomUUID().replace(/-/g, "");
const FIELD_LABEL = {
  people: { email: "Emails", phone: "Direct phones" },
  companies: { email: "General emails", phone: "Main phones" },
} as const;

export const downloadUrl = (id: string) => `/api/app/exports/${id}/download`;

export function ExportButton({
  workspaceId,
  kind,
  listId,
  refs,
  label = "Export CSV",
  onDone,
}: {
  workspaceId: string;
  kind: "people" | "companies";
  listId?: string;
  refs?: string[];
  label?: string;
  onDone?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [fields, setFields] = useState<("email" | "phone")[]>(["email"]);
  const [res, setRes] = useState<{
    sig: string;
    at: number;
    preview: Preview | null;
    err: string | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const idem = useRef(key());
  const selection = listId ? { kind, listId, fields } : { kind, refs, fields };
  const sig = JSON.stringify(selection);
  const current = res && res.sig === sig && res.at === nonce ? res : null;
  const preview = current?.preview ?? null;
  const err = current?.err ?? null;

  useEffect(() => {
    if (!open || !nonce) return;
    let live = true;
    idem.current = key();
    void act({ action: "export.preview", workspaceId, ...selection }).then(
      (r) => {
        if (live)
          setRes({
            sig,
            at: nonce,
            preview: r.ok ? (r.preview as Preview) : null,
            err: r.ok ? null : r.error,
          });
      },
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sig stands for the selection
  }, [open, nonce, sig, workspaceId]);

  async function confirm() {
    if (!preview) return;
    setBusy(true);
    const r = await act({
      action: "export.confirm",
      workspaceId,
      ...selection,
      token: preview.quote.token,
      idempotencyKey: idem.current,
    });
    setBusy(false);
    if (!r.ok) {
      const q = (r as unknown as { quote?: Quote }).quote;
      return setRes({
        sig,
        at: nonce,
        preview: q ? { ...preview, quote: q } : preview,
        err: r.error,
      });
    }
    const e = r.export as { id: string; records: number; credits: number };
    setOpen(false);
    setDone(
      `Export of ${n(e.records)} ${e.records === 1 ? "record" : "records"} confirmed${e.credits ? ` for ${n(e.credits)} credits` : ""}. Your download has started.`,
    );
    onDone?.();
    window.location.assign(downloadUrl(e.id));
  }

  const q = preview?.quote;
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => {
          setDone(null);
          setOpen(true);
          setNonce((x) => x + 1);
        }}
      >
        {label}
      </Button>
      {done && (
        <p role="status" className="basis-full text-sm text-muted">
          {done} Download it again for free from{" "}
          <Link className="text-brand-green underline" href="/app/exports">
            Exports
          </Link>{" "}
          for 7 days.
        </p>
      )}
      <ConfirmDialog
        open={open}
        title="Export to CSV"
        confirmLabel={q && q.total > 0 ? "Confirm and use credits" : "Export"}
        tone="primary"
        busy={busy}
        confirmDisabled={!q || !q.enough}
        onCancel={() => setOpen(false)}
        onConfirm={confirm}
      >
        <div className="space-y-3 text-sm">
          <fieldset className="space-y-2">
            <legend className="font-medium">Contact details to include</legend>
            {(["email", "phone"] as const).map((f) => (
              <Choice
                key={f}
                label={FIELD_LABEL[kind][f]}
                checked={fields.includes(f)}
                onChange={(e) =>
                  setFields((x) =>
                    e.target.checked ? [...x, f] : x.filter((y) => y !== f),
                  )
                }
              />
            ))}
            <p className="text-xs text-muted">
              Names, titles, companies and locations are always included.
            </p>
          </fieldset>
          {!preview && !err && <p className="text-muted">Calculating…</p>}
          {err && <Notice tone="error">{err}</Notice>}
          {q && preview && (
            <>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-1">
                <dt className="text-muted">Records</dt>
                <dd className="text-right tabular-nums">
                  {n(preview.included)}
                </dd>
                {preview.excluded > 0 && (
                  <>
                    <dt className="text-muted">Not available (left out)</dt>
                    <dd className="text-right tabular-nums">
                      {n(preview.excluded)}
                    </dd>
                  </>
                )}
                <dt className="text-muted">Details already unlocked (free)</dt>
                <dd className="text-right tabular-nums">
                  {n(q.fieldsAlreadyUnlocked)}
                </dd>
                <dt className="text-muted">New details to unlock</dt>
                <dd className="text-right tabular-nums">{n(q.newFields)}</dd>
              </dl>
              {q.lines.length > 0 && (
                <table className="w-full">
                  <tbody className="divide-y divide-line">
                    {q.lines.map((l) => (
                      <tr key={l.action}>
                        <td className="py-1">{l.name}</td>
                        <td className="py-1 text-right tabular-nums">
                          {n(l.fields)} × {n(l.unitCredits)}
                        </td>
                        <td className="py-1 text-right tabular-nums">
                          {n(l.credits)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <dl className="grid grid-cols-2 gap-x-6 gap-y-1 border-t border-line pt-2">
                <dt className="font-medium">Total</dt>
                <dd className="text-right font-medium tabular-nums">
                  {n(q.total)} credits
                </dd>
                <dt className="text-muted">Workspace balance</dt>
                <dd className="text-right tabular-nums">{n(q.balance)}</dd>
                <dt className="text-muted">Balance after</dt>
                <dd className="text-right tabular-nums">{n(q.balanceAfter)}</dd>
              </dl>
              {q.lines.some((l) => l.isTest) && (
                <p className="text-xs text-muted">
                  Test prices: not commercial prices.
                </p>
              )}
              {!q.enough && (
                <Notice tone="warn">Not enough credits for this.</Notice>
              )}
              <p className="text-xs text-muted">
                Unlocked details stay available to your workspace. If the
                download stops, download it again from Exports at no cost for 7
                days.
              </p>
            </>
          )}
        </div>
      </ConfirmDialog>
    </>
  );
}
