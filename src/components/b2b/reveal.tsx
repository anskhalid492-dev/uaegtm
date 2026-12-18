"use client";

// Reveal flow on the client (W2.4): ask the server for a preview (what's included, the cost, the
// balance), show it, and confirm with that quote's token and a one-time idempotency key, so a double
// click or a retry never charges twice and a changed price is never charged unseen. Nothing is charged
// or calculated in the browser. Values arrive only from the server after an unlock.

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { act } from "@/components/app/act";
import { CreditQuote, type CreditQuoteData } from "@/components/app/credit-quote";
import { LockKeyhole, Mail, Phone } from "lucide-react";
import { Button, ConfirmDialog, CopyValue, Icon, Menu, Notice, StatusBadge, useToast } from "@/components/ui";

type Quote = CreditQuoteData & { records: number; unavailable: number; restrictedFields: number };
type Preview = { quote: Quote; selected: number; unavailableRecords: number; lines: { ref: string; field: string; state: string }[] };
export type FieldView = { field: "email" | "phone"; state: "unlocked"; value: string } | { field: "email" | "phone"; state: "locked"; masked: string };
type Kind = "people" | "companies";

const n = (x: number) => x.toLocaleString("en-US");
const key = () => crypto.randomUUID().replace(/-/g, "");
/** What "email" and "phone" mean for each kind: a company's numbers are never a person's direct line. */
export const REVEAL_LABELS: Record<Kind, { email: string; phone: string }> = {
  people: { email: "Emails", phone: "Direct phones" },
  companies: { email: "General emails", phone: "Main phones" },
};

/** Problems the server can answer with, in the dialog. The server's message is shown as written. */
function problemTone(code: string | undefined): "info" | "warn" | "error" {
  if (code === "quote_changed") return "info";
  if (code === "insufficient_credits" || code === "spending_blocked" || code === "member_limit_reached" || code === "member_spending_disabled" || code === "action_disabled") return "warn";
  return "error";
}

/**
 * Preview + confirm for any selection (one field on a profile, or a bulk selection).
 * `nonce` changes every time the dialog is opened (set by the click handler): each opening gets a
 * fresh preview and a fresh idempotency key.
 */
export function RevealConfirm({ workspaceId, refs, fields, open, nonce, onClose, onDone }: { workspaceId: string; refs: string[]; fields: string[]; open: boolean; nonce: number; onClose: () => void; onDone: (r: { unlocked: number; charged: number }) => void }) {
  const [res, setRes] = useState<{ sig: string; at: number; preview: Preview | null; err: { message: string; code?: string } | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const idem = useRef(key());
  const sig = JSON.stringify([refs, fields]);
  const current = res && res.sig === sig && res.at === nonce ? res : null;
  const preview = current?.preview ?? null;
  const err = current?.err ?? null;

  useEffect(() => {
    if (!open || !nonce) return;
    let live = true;
    idem.current = key();
    void act({ action: "reveal.preview", workspaceId, refs, fields }).then((r) => {
      if (live) setRes({ sig, at: nonce, preview: r.ok ? (r.preview as Preview) : null, err: r.ok ? null : { message: r.error, code: r.code } });
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sig stands for refs and fields
  }, [open, nonce, sig, workspaceId]);

  const confirm = async () => {
    if (!preview) return;
    setBusy(true);
    const r = await act({ action: "reveal.confirm", workspaceId, refs, fields, token: preview.quote.token, idempotencyKey: idem.current });
    setBusy(false);
    if (!r.ok) {
      // A changed cost comes back with the new quote: show it, and the customer decides again.
      const q = r.quote as Quote | undefined;
      setRes({ sig, at: nonce, preview: q ? { ...preview, quote: q } : preview, err: { message: r.error, code: r.code } });
      return;
    }
    onDone({ unlocked: r.unlocked as number, charged: (r.charged as number) ?? 0 });
  };

  const q = preview?.quote;
  return (
    <ConfirmDialog
      open={open}
      title="Reveal contact details"
      confirmLabel={q && q.total === 0 ? "Show" : "Confirm and use credits"}
      tone="primary"
      busy={busy}
      confirmDisabled={!q || !q.enough || (q.newFields === 0 && q.fieldsAlreadyUnlocked === 0)}
      onCancel={onClose}
      onConfirm={confirm}
    >
      <div className="space-y-3">
        {!q && !err && <p className="text-sm text-muted">Calculating the cost…</p>}
        {err && <Notice tone={problemTone(err.code)}>{err.code === "quote_changed" ? "The cost changed since you reviewed it. Nothing was charged. The new cost is below: confirm again if it's still right." : err.message}</Notice>}
        {q && preview && (
          <CreditQuote
            quote={q}
            records={[
              ["Selected", preview.selected],
              ["Not available (left out, never charged)", preview.unavailableRecords + q.restrictedFields],
            ]}
            note="Unlocked details stay available to everyone in this workspace. They're never charged twice here."
          />
        )}
      </div>
    </ConfirmDialog>
  );
}

const resultText = (r: { unlocked: number; charged: number }) => `Revealed ${n(r.unlocked)} ${r.unlocked === 1 ? "detail" : "details"}${r.charged ? ` for ${n(r.charged)} ${r.charged === 1 ? "credit" : "credits"}` : ""}.`;

/** A profile's contact fields: masked until unlocked (by the server), then the value with a copy button. */
export function ContactFields({ workspaceId, refId, views, enabled, labels }: { workspaceId: string; refId: string; views: FieldView[]; enabled: boolean; labels: Record<string, string> }) {
  const FIELD_ICON = { email: Mail, phone: Phone } as const;
  const router = useRouter();
  const { toast } = useToast();
  const [field, setField] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  return (
    <div className="space-y-2">
      {views.length === 0 && <p className="text-sm text-muted">No email or phone on file.</p>}
      <ul className="divide-y divide-line text-sm">
        {views.map((v) => (
          <li key={v.field} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="flex items-center gap-2 text-muted">
              <Icon icon={FIELD_ICON[v.field]} />
              {labels[v.field] ?? v.field}
            </span>
            {v.state === "unlocked" ? (
              <CopyValue value={v.value} label={`Copy ${(labels[v.field] ?? v.field).toLowerCase()}`} />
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
      <RevealConfirm
        workspaceId={workspaceId}
        refs={[refId]}
        fields={field ? [field] : []}
        open={!!field}
        nonce={nonce}
        onClose={() => setField(null)}
        onDone={(r) => {
          setField(null);
          toast({ title: resultText(r) });
          router.refresh(); // the value comes from the server; the balance in the top bar updates too
        }}
      />
    </div>
  );
}

/** Bulk reveal from a selection: choose fields, then the same preview and confirmation. */
export function BulkReveal({ workspaceId, kind, refs, onDone }: { workspaceId: string; kind: Kind; refs: string[]; onDone: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const [fields, setFields] = useState<string[]>(["email"]);
  const [open, setOpen] = useState(false);
  const [nonce, setNonce] = useState(0);
  const labels = REVEAL_LABELS[kind];
  return (
    <span className="flex flex-wrap items-center gap-2">
      <fieldset className="flex flex-wrap items-center gap-2">
        <legend className="sr-only">Details to reveal</legend>
        {(["email", "phone"] as const).map((f) => (
          <label key={f} className="flex items-center gap-1.5">
            <input type="checkbox" className="size-4 accent-brand-green" checked={fields.includes(f)} onChange={(e) => setFields((x) => (e.target.checked ? [...x, f] : x.filter((y) => y !== f)))} />
            {labels[f]}
          </label>
        ))}
      </fieldset>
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
        onDone={(r) => {
          setOpen(false);
          // Search results show only what is on file; the full values are on each profile.
          toast({ title: resultText(r), body: "Open a profile to see the full details." });
          onDone();
          router.refresh();
        }}
      />
    </span>
  );
}

/**
 * Reveal from a search row (W4.1): a small menu to reveal one record's email, phone or both. It opens
 * the same preview → quote → confirm dialog as everywhere else; fields not on file are disabled here
 * and never charged by the server anyway.
 */
export function RowReveal({ workspaceId, kind, refId, name, email, phone, onDone }: { workspaceId: string; kind: Kind; refId: string; name: string; email: boolean; phone: boolean; /** After a reveal (e.g. refresh the row's status). */ onDone?: () => void }) {
  const router = useRouter();
  const { toast } = useToast();
  const [fields, setFields] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [nonce, setNonce] = useState(0);
  const one = kind === "people" ? { email: "email", phone: "direct phone" } : { email: "general email", phone: "main phone" };
  if (!email && !phone) return <span className="text-xs text-muted">Nothing to reveal</span>;
  const start = (f: string[]) => {
    setFields(f);
    setOpen(true);
    setNonce((x) => x + 1);
  };
  return (
    <>
      <Menu
        label={`Reveal contact details for ${name}`}
        buttonClassName="border border-line-strong bg-white text-ink font-medium"
        trigger={
          <>
            <Icon icon={LockKeyhole} size={14} />
            Reveal
          </>
        }
        items={[
          { label: `Reveal ${one.email}`, disabled: !email, onSelect: () => start(["email"]) },
          { label: `Reveal ${one.phone}`, disabled: !phone, onSelect: () => start(["phone"]) },
          { label: "Reveal both", disabled: !(email && phone), onSelect: () => start(["email", "phone"]) },
        ]}
      />
      <RevealConfirm
        workspaceId={workspaceId}
        refs={[refId]}
        fields={fields}
        open={open}
        nonce={nonce}
        onClose={() => setOpen(false)}
        onDone={(r) => {
          setOpen(false);
          toast({ title: resultText(r), body: `Open ${name}'s profile to see the details.` });
          router.refresh();
          onDone?.();
        }}
      />
    </>
  );
}
