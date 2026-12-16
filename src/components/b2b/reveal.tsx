"use client";

// Reveal flow on the client: ask the server for a preview (cost, balance), show it, and confirm with a
// one-time idempotency key, so a double click or a retry never charges twice. Values arrive only from
// the server after an unlock; this component never receives a full value before that.

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { act } from "@/components/app/act";
import { Button, ConfirmDialog, Notice, StatusBadge } from "@/components/ui";

type Line = {
  action: string;
  name: string;
  fields: number;
  unitCredits: number;
  credits: number;
  isTest: boolean;
};
type Quote = {
  records: number;
  fieldsAlreadyUnlocked: number;
  newFields: number;
  unavailable: number;
  restrictedFields: number;
  lines: Line[];
  total: number;
  balance: number;
  balanceAfter: number;
  enough: boolean;
  token: string;
};
type Preview = {
  quote: Quote;
  selected: number;
  unavailableRecords: number;
  lines: { ref: string; field: string; state: string }[];
};
export type FieldView =
  | { field: "email" | "phone"; state: "unlocked"; value: string }
  | { field: "email" | "phone"; state: "locked"; masked: string };

const n = (x: number) => x.toLocaleString("en-US");
const key = () => crypto.randomUUID().replace(/-/g, "");

/** Preview + confirm for any selection. Used by a single field and by bulk reveal. */
/** `nonce` changes every time the dialog is opened (set by the click handler): each opening gets a fresh preview and key. */
export function RevealConfirm({
  workspaceId,
  refs,
  fields,
  open,
  nonce,
  onClose,
  onDone,
}: {
  workspaceId: string;
  refs: string[];
  fields: string[];
  open: boolean;
  nonce: number;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  // The preview belongs to one selection (sig); a different or reopened selection shows "Calculating…".
  const [res, setRes] = useState<{
    sig: string;
    at: number;
    preview: Preview | null;
    err: string | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const idem = useRef(key());
  const sig = JSON.stringify([refs, fields]);
  const openedAt = nonce;
  const current = res && res.sig === sig && res.at === openedAt ? res : null;
  const preview = current?.preview ?? null;
  const err = current?.err ?? null;
  const setPreview = (p: Preview) =>
    setRes({ sig, at: openedAt, preview: p, err: null });
  const setErr = (e: string | null) =>
    setRes({ sig, at: openedAt, preview, err: e });
  // A fresh preview (and a fresh idempotency key) each time the dialog opens for a selection.
  useEffect(() => {
    if (!open || !openedAt) return;
    let live = true;
    idem.current = key();
    void act({ action: "reveal.preview", workspaceId, refs, fields }).then(
      (r) => {
        if (!live) return;
        setRes({
          sig,
          at: openedAt,
          preview: r.ok ? (r.preview as Preview) : null,
          err: r.ok ? null : r.error,
        });
      },
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sig stands for refs and fields
  }, [open, openedAt, sig, workspaceId]);
  const confirm = async () => {
    if (!preview) return;
    setBusy(true);
    setErr(null);
    const r = await act({
      action: "reveal.confirm",
      workspaceId,
      refs,
      fields,
      token: preview.quote.token,
      idempotencyKey: idem.current,
    });
    setBusy(false);
    if (!r.ok) {
      const q = (r as unknown as { quote?: Quote }).quote;
      if (q) setPreview({ ...preview, quote: q }); // show the new cost; the customer decides again
      return setErr(r.error);
    }
    onDone(
      `Revealed ${n(r.unlocked as number)} ${(r.unlocked as number) === 1 ? "detail" : "details"}${(r.charged as number) ? ` for ${n(r.charged as number)} credits` : ""}.`,
    );
  };
  const q = preview?.quote;
  return (
    <ConfirmDialog
      open={open}
      title="Reveal contact details"
      confirmLabel={q && q.total === 0 ? "Show" : "Confirm and use credits"}
      tone="primary"
      busy={busy}
      confirmDisabled={
        !q || !q.enough || (q.newFields === 0 && q.fieldsAlreadyUnlocked === 0)
      }
      onCancel={onClose}
      onConfirm={confirm}
    >
      {!q && !err && (
        <p className="text-sm text-muted">Calculating the cost…</p>
      )}
      {err && <Notice tone="error">{err}</Notice>}
      {q && (
        <div className="space-y-3 text-sm">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1">
            <dt className="text-muted">Selected</dt>
            <dd className="text-right tabular-nums">{n(preview!.selected)}</dd>
            <dt className="text-muted">Details on file</dt>
            <dd className="text-right tabular-nums">
              {n(q.newFields + q.fieldsAlreadyUnlocked)}
            </dd>
            <dt className="text-muted">Already unlocked (free)</dt>
            <dd className="text-right tabular-nums">
              {n(q.fieldsAlreadyUnlocked)}
            </dd>
            <dt className="text-muted">New to unlock</dt>
            <dd className="text-right tabular-nums">{n(q.newFields)}</dd>
            {(preview!.unavailableRecords > 0 || q.restrictedFields > 0) && (
              <>
                <dt className="text-muted">
                  Not available (left out, never charged)
                </dt>
                <dd className="text-right tabular-nums">
                  {n(preview!.unavailableRecords + q.restrictedFields)}
                </dd>
              </>
            )}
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
            Unlocked details stay available to everyone in this workspace.
            They&rsquo;re never charged twice here.
          </p>
        </div>
      )}
    </ConfirmDialog>
  );
}

const LABEL: Record<string, string> = { email: "Email", phone: "Direct phone" };

/** A profile's contact fields: masked until unlocked, then the value from the server. */
export function ContactFields({
  workspaceId,
  refId,
  views,
  enabled,
  labels = LABEL,
}: {
  workspaceId: string;
  refId: string;
  views: FieldView[];
  enabled: boolean;
  labels?: Record<string, string>;
}) {
  const router = useRouter();
  const [field, setField] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const [done, setDone] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      {views.length === 0 && (
        <p className="text-sm text-muted">No email or direct phone on file.</p>
      )}
      <ul className="divide-y divide-line text-sm">
        {views.map((v) => (
          <li
            key={v.field}
            className="flex flex-wrap items-center justify-between gap-2 py-2"
          >
            <span className="text-muted">{labels[v.field] ?? v.field}</span>
            {v.state === "unlocked" ? (
              <span className="font-mono">{v.value}</span>
            ) : (
              <span className="flex items-center gap-2">
                <span className="font-mono text-muted">{v.masked}</span>
                {enabled ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setField(v.field);
                      setNonce((x) => x + 1);
                    }}
                  >
                    Reveal
                  </Button>
                ) : (
                  <StatusBadge tone="neutral">Locked</StatusBadge>
                )}
              </span>
            )}
          </li>
        ))}
      </ul>
      {done && (
        <p role="status" className="text-sm text-muted">
          {done}
        </p>
      )}
      <RevealConfirm
        workspaceId={workspaceId}
        refs={[refId]}
        fields={field ? [field] : []}
        open={!!field}
        nonce={nonce}
        onClose={() => setField(null)}
        onDone={(m) => {
          setField(null);
          setDone(m);
          router.refresh();
        }}
      />
    </div>
  );
}

/** Bulk reveal from a selection: choose fields, then the same preview and confirmation. */
export function BulkReveal({
  workspaceId,
  refs,
  onDone,
}: {
  workspaceId: string;
  refs: string[];
  onDone: (message: string) => void;
}) {
  const [fields, setFields] = useState<string[]>(["email"]);
  const [open, setOpen] = useState(false);
  const [nonce, setNonce] = useState(0);
  return (
    <span className="flex flex-wrap items-center gap-2">
      {(["email", "phone"] as const).map((f) => (
        <label key={f} className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={fields.includes(f)}
            onChange={(e) =>
              setFields((x) =>
                e.target.checked ? [...x, f] : x.filter((y) => y !== f),
              )
            }
          />
          {f === "email" ? "Emails" : "Direct phones"}
        </label>
      ))}
      <Button
        size="sm"
        disabled={!fields.length}
        onClick={() => {
          setOpen(true);
          setNonce((x) => x + 1);
        }}
      >
        Reveal {refs.length}
      </Button>
      <RevealConfirm
        workspaceId={workspaceId}
        refs={refs}
        fields={fields}
        open={open}
        nonce={nonce}
        onClose={() => setOpen(false)}
        onDone={(m) => {
          setOpen(false);
          // Search results show only what is on file; the full values are on each profile.
          onDone(`${m} Open a profile to see the full details.`);
        }}
      />
    </span>
  );
}
