"use client";

// Reveal flow on the client (W2.4): ask the server for a preview (what's included, the cost, the
// balance), show it, and confirm with that quote's token and a one-time idempotency key, so a double
// click or a retry never charges twice and a changed price is never charged unseen. Nothing is charged
// or calculated in the browser. Values arrive only from the server after an unlock.

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { act } from "@/components/app/act";
import { type CreditQuoteData } from "@/components/app/credit-quote";
import { BadgeCheck, LockKeyhole, Mail, Phone } from "lucide-react";
import { Button, ConfirmDialog, CopyValue, Icon, Menu, Notice, StatusBadge, useToast } from "@/components/ui";
import { EV_LABELS, type EvDisplay, type EvStatus } from "@/lib/verification/types";

type Quote = CreditQuoteData & { records: number; unavailable: number; restrictedFields: number };
type Preview = { quote: Quote; selected: number; unavailableRecords: number; lines: { ref: string; field: string; state: string; verification?: string }[]; verification?: { enabled: boolean; failed: number } };
export type FieldView = { field: "email" | "phone"; state: "unlocked"; value: string; verification?: EvDisplay } | { field: "email" | "phone"; state: "locked"; masked: string };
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
  if (code === "quote_changed" || code === "verification_excluded") return "info";
  if (code === "verification_failed" || code === "verification_unavailable") return "warn";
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
        {q && preview && <RevealSummary quote={q} selected={preview.selected} unavailable={preview.unavailableRecords + q.restrictedFields} fields={fields} />}
        {preview?.verification?.failed ? (
          <Notice tone="info">
            {preview.verification.failed === 1 ? "1 email" : `${n(preview.verification.failed)} emails`} failed verification ({[...new Set(preview.lines.filter((l) => l.state === "failed_verification").map((l) => EV_LABELS[(l.verification ?? "unknown") as EvStatus].toLowerCase()))].join(", ")}) and {preview.verification.failed === 1 ? "isn't" : "aren't"} included. Never charged.
          </Notice>
        ) : null}
        {preview?.verification?.enabled && fields.includes("email") && <p className="text-xs text-muted">Emails are verified before they&rsquo;re revealed. If an email fails, it isn&rsquo;t revealed and you aren&rsquo;t charged for it.</p>}
      </div>
    </ConfirmDialog>
  );
}

/**
 * The reveal quote, laid out for a quick decision: the cost first, then what it covers and the
 * balance before and after. Every number is the server's (nothing is calculated here).
 */
function RevealSummary({ quote: q, selected, unavailable, fields }: { quote: Quote; selected: number; unavailable: number; fields: string[] }) {
  const credits = (x: number) => `${n(x)} ${x === 1 ? "credit" : "credits"}`;
  const what = fields.map((f) => (f === "email" ? "Email" : f === "phone" ? "Phone" : f));
  return (
    <div className="space-y-4 text-sm">
      <div className="flex items-center gap-3.5 rounded-xl border border-brand-green/25 bg-brand-green-tint px-4 py-3.5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-brand-green shadow-sm">
          <Icon icon={LockKeyhole} size={18} />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#0b5d2e]">{q.total === 0 ? "Nothing to pay" : "Cost"}</p>
          <p className="text-xl font-semibold tabular-nums text-ink">{q.total === 0 ? "Free" : credits(q.total)}</p>
        </div>
        <ul className="ms-auto flex flex-wrap justify-end gap-1.5" aria-label="Details to reveal">
          {what.map((w) => (
            <li key={w} className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink">
              <Icon icon={w === "Email" ? Mail : Phone} size={13} className="text-brand-green" />
              {w}
            </li>
          ))}
        </ul>
      </div>
      <dl className="divide-y divide-line rounded-xl border border-line">
        {[
          ["Records selected", selected],
          ["New details to unlock", q.newFields],
          ["Already unlocked here (free)", q.fieldsAlreadyUnlocked],
          ...(unavailable > 0 ? [["Not available (never charged)", unavailable] as const] : []),
        ].map(([t, v]) => (
          <div key={t} className="flex items-center justify-between px-4 py-2">
            <dt className="text-muted">{t}</dt>
            <dd className="font-medium tabular-nums">{n(v as number)}</dd>
          </div>
        ))}
        {q.lines.map((l) => (
          <div key={l.action} className="flex items-center justify-between px-4 py-2">
            <dt className="text-muted">{l.name}</dt>
            <dd className="tabular-nums text-muted">
              {n(l.fields)} × {n(l.unitCredits)} each
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center justify-between rounded-xl bg-surface px-4 py-2.5">
        <span className="text-muted">Workspace balance</span>
        <span className="flex items-center gap-2 font-semibold tabular-nums">
          <span aria-label={`Now ${n(q.balance)}`}>{n(q.balance)}</span>
          <span aria-hidden className="text-muted">→</span>
          <span aria-label={`After ${n(q.balanceAfter)}`} className={q.enough ? "text-brand-green-hover" : "text-danger"}>
            {n(q.balanceAfter)}
          </span>
        </span>
      </div>
      {q.lines.some((l) => l.isTest) && <p className="text-xs text-muted">Test prices: not commercial prices.</p>}
      {!q.enough && <Notice tone="warn">Not enough credits for this.</Notice>}
      <p className="text-xs text-muted">Unlocked details stay available to everyone in this workspace and are never charged twice here. Nothing is charged until you confirm.</p>
    </div>
  );
}

const resultText = (r: { unlocked: number; charged: number }) => `Revealed ${n(r.unlocked)} ${r.unlocked === 1 ? "detail" : "details"}${r.charged ? ` for ${n(r.charged)} ${r.charged === 1 ? "credit" : "credits"}` : ""}.`;

/** A profile's contact fields: masked until unlocked (by the server), then the value with a copy button. */
export function ContactFields({ workspaceId, refId, views, enabled, labels, costs = {} }: { workspaceId: string; refId: string; views: FieldView[]; enabled: boolean; labels: Record<string, string>; costs?: Partial<Record<string, number>> }) {
  const FIELD_ICON = { email: Mail, phone: Phone } as const;
  const router = useRouter();
  const { toast } = useToast();
  const [field, setField] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  return (
    <div className="space-y-2">
      {views.length === 0 && <p className="text-sm text-muted">No email or phone on file.</p>}
      <ul className="space-y-2 text-sm">
        {views.map((v) => {
          const label = labels[v.field] ?? v.field;
          const cost = costs[v.field];
          return (
            <li key={v.field} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-white px-3 py-2.5">
              <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#e9f5ee] text-forest">
                <Icon icon={FIELD_ICON[v.field]} className="h-[18px] w-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{label}</span>
                  {v.state === "locked" && cost !== undefined && (
                    <span className="rounded-full bg-[#e3f1e8] px-2 py-0.5 text-[11.5px] font-semibold text-[#0b5d2e]">
                      {cost} {cost === 1 ? "credit" : "credits"}
                    </span>
                  )}
                  {v.state === "unlocked" && v.verification && <VerificationBadge status={v.verification} />}
                </span>
                {v.state === "unlocked" ? (
                  <span className="mt-0.5 block">
                    <CopyValue value={v.value} label={`Copy ${label.toLowerCase()}`} />
                  </span>
                ) : (
                  <span className="mt-0.5 block font-mono text-[12.5px] text-muted">{v.masked}</span>
                )}
              </span>
              {v.state === "locked" &&
                (enabled ? (
                  <button
                    type="button"
                    onClick={() => {
                      setField(v.field);
                      setNonce((x) => x + 1);
                    }}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-forest px-3.5 text-[13px] font-semibold text-white hover:bg-forest-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green"
                    aria-label={`Reveal ${label.toLowerCase()}`}
                  >
                    <Icon icon={LockKeyhole} className="h-3.5 w-3.5" />
                    Reveal
                  </button>
                ) : (
                  <StatusBadge tone="neutral">Locked</StatusBadge>
                ))}
            </li>
          );
        })}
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
        buttonClassName="border border-mint-line bg-[#e9f5ee] font-semibold text-[#0b5d2e] hover:border-forest hover:bg-forest hover:text-white"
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

/**
 * UAEGTM's own verification of a revealed email (C-80). "Verified" only for our own valid result;
 * a source's claim is never shown as Verified.
 */
export function VerificationBadge({ status }: { status: EvDisplay }) {
  const tone = status === "valid" ? "text-brand-green-hover bg-brand-green-tint" : status === "unverified" || status === "unknown" ? "text-muted bg-surface" : "text-[#8a4b00] bg-[#fff1dc]";
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${tone}`} title={status === "valid" ? "Verified by UAEGTM's email check" : status === "unverified" ? "Not checked by UAEGTM yet" : `UAEGTM's email check: ${EV_LABELS[status]}`}>
      {status === "valid" && <Icon icon={BadgeCheck} size={12} />}
      {EV_LABELS[status]}
    </span>
  );
}

/**
 * One contact field in a results row (email or phone): the value once this workspace has unlocked it,
 * a small "Reveal" button while it's locked, or "—" when nothing is on file. Revealing goes through
 * the same preview → quote → confirm dialog (server-side pricing, idempotency key, suppression).
 */
export function FieldReveal({
  workspaceId,
  refId,
  field,
  what,
  onFile,
  unlocked,
  value,
  status,
  canReveal,
  onDone,
}: {
  /** UAEGTM's verification of the revealed email, when there is one. */
  status?: EvDisplay;
  workspaceId: string;
  refId: string;
  field: "email" | "phone";
  /** Names the field for screen readers ("email", "direct phone"). */
  what: string;
  onFile: boolean;
  unlocked: boolean;
  value?: string;
  canReveal: boolean;
  onDone?: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [nonce, setNonce] = useState(0);
  if (!onFile) return <span className="text-muted" aria-label={`No ${what} on file`}>—</span>;
  if (value)
    return (
      <span className="flex min-w-0 max-w-[15rem] items-center gap-1.5">
        <span className="truncate text-[13px]" title={value}>
          {value}
        </span>
        <CopyValue value={value} label={`Copy ${what}`} iconOnly />
        {status && <VerificationBadge status={status} />}
      </span>
    );
  if (unlocked) return <span className="text-[12.5px] font-medium text-brand-green-hover">Revealed</span>;
  if (!canReveal) return <span className="text-[12.5px] text-muted">On file</span>;
  return (
    <>
      <button
        type="button"
        aria-label={`Reveal ${what}`}
        onClick={() => {
          setOpen(true);
          setNonce((x) => x + 1);
        }}
        className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-mint-line bg-[#e9f5ee] px-2.5 text-[12.5px] font-semibold text-[#0b5d2e] transition-colors hover:border-forest hover:bg-forest hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-green motion-reduce:transition-none"
      >
        <Icon icon={LockKeyhole} className="h-3.5 w-3.5" />
        Reveal
      </button>
      <RevealConfirm
        workspaceId={workspaceId}
        refs={[refId]}
        fields={[field]}
        open={open}
        nonce={nonce}
        onClose={() => setOpen(false)}
        onDone={(r) => {
          setOpen(false);
          toast({ title: resultText(r) });
          router.refresh();
          onDone?.();
        }}
      />
    </>
  );
}

/** Full values of already unlocked fields for the rows on screen (server checks membership and privacy). */
export function useContactValues(workspaceId: string, refs: string[], enabled: boolean) {
  const [values, setValues] = useState<Record<string, { email?: string; phone?: string; emailStatus?: EvDisplay }>>({});
  const sig = refs.join(",");
  useEffect(() => {
    if (!enabled || refs.length === 0) return;
    let live = true;
    void act({ action: "reveal.values", workspaceId, refs }).then((r) => {
      if (live && r.ok) setValues((v) => ({ ...v, ...(r.values as typeof v) }));
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sig stands for refs
  }, [workspaceId, sig, enabled]);
  return values;
}
