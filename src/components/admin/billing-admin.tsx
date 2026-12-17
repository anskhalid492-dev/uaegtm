"use client";

// Client parts of Admin → Billing (W3.6). Each action calls an EXISTING action of
// POST /api/admin/billing (refund, decide, retry_event), which checks admin access and same origin
// again, validates, and writes the audit log. No new billing write paths (C-67 decision 1).

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Choice, ConfirmDialog, Field, Input, Textarea } from "@/components/ui";
import { CONTROL_REASON_MIN } from "@/lib/credits/model";
import { formatMoney } from "@/lib/format";

async function call(body: Record<string, unknown>): Promise<string | null> {
  try {
    const res = await fetch("/api/admin/billing", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) return null;
    const d = (await res.json().catch(() => ({}))) as { error?: string };
    return d.error ?? "Something went wrong. Try again.";
  } catch {
    return "Couldn't reach the server. Try again.";
  }
}

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (body: Record<string, unknown>, done: () => void) => {
    setBusy(true);
    setError(null);
    const err = await call(body);
    setBusy(false);
    if (err) return setError(err);
    done();
    router.refresh();
  };
  return { busy, error, setError, run };
}

/** Approve, reduce or dismiss an open review, with a reason (existing `decide` action, P4-3). */
export function DecideReview({ reviewId, proposed, label }: { reviewId: string; proposed: number; label: string }) {
  const [open, setOpen] = useState(false);
  const [decision, setDecision] = useState<"approve" | "reduce" | "dismiss">("approve");
  const [credits, setCredits] = useState("");
  const [reason, setReason] = useState("");
  const a = useAction();
  const reduceValid = decision !== "reduce" || (/^\d+$/.test(credits) && Number(credits) < proposed);
  const close = () => (setOpen(false), setReason(""), setCredits(""), setDecision("approve"), a.setError(null));
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)} aria-label={`Decide review ${label}`}>
        Decide
      </Button>
      <ConfirmDialog
        open={open}
        title="Decide this review"
        confirmLabel={decision === "dismiss" ? "Dismiss review" : decision === "reduce" ? "Approve reduced amount" : "Approve proposal"}
        tone={decision === "dismiss" ? "primary" : "danger"}
        busy={a.busy}
        confirmDisabled={reason.trim().length < CONTROL_REASON_MIN || !reduceValid}
        onCancel={close}
        onConfirm={() => a.run({ action: "decide", reviewId, decision, approvedCredits: decision === "reduce" ? Number(credits) : undefined, reason }, close)}
      >
        <span className="block space-y-3">
          <span className="block">Proposed: {proposed.toLocaleString("en-US")} credits. A take-back never goes above the proposal; spent credits become a shortfall, never a negative balance.</span>
          <fieldset className="space-y-2">
            <legend className="mb-1 text-sm font-medium">Decision</legend>
            <Choice type="radio" name={`d-${reviewId}`} label={`Approve the proposal (${proposed.toLocaleString("en-US")} credits)`} checked={decision === "approve"} onChange={() => setDecision("approve")} />
            <Choice type="radio" name={`d-${reviewId}`} label="Approve a lower amount" checked={decision === "reduce"} onChange={() => setDecision("reduce")} />
            <Choice type="radio" name={`d-${reviewId}`} label="Dismiss (no credits move)" checked={decision === "dismiss"} onChange={() => setDecision("dismiss")} />
          </fieldset>
          {decision === "reduce" && (
            <Field label="Credits to approve" hint={`A whole number below ${proposed.toLocaleString("en-US")}.`} error={credits && !reduceValid ? "Enter a whole number below the proposal." : undefined}>
              <Input inputMode="numeric" value={credits} onChange={(e) => setCredits(e.target.value)} />
            </Field>
          )}
          <Field label="Reason" hint={`Required, at least ${CONTROL_REASON_MIN} characters. Saved with the decision and in the audit log.`}>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} />
          </Field>
          {a.error && <span className="block font-medium text-danger">{a.error}</span>}
        </span>
      </ConfirmDialog>
    </>
  );
}

/** Process a failed webhook event again (existing `retry_event` action). */
export function RetryEvent({ eventId, label }: { eventId: string; label: string }) {
  const [open, setOpen] = useState(false);
  const a = useAction();
  return (
    <>
      <Button size="sm" variant="quiet" onClick={() => setOpen(true)} aria-label={`Retry ${label}`}>
        Retry
      </Button>
      <ConfirmDialog
        open={open}
        title="Process this event again?"
        confirmLabel="Retry event"
        busy={a.busy}
        onCancel={() => (setOpen(false), a.setError(null))}
        onConfirm={() => a.run({ action: "retry_event", eventId }, () => setOpen(false))}
      >
        <span className="block space-y-2">
          <span className="block">The event is checked with the provider again before anything is recorded. Credits are only granted once per payment.</span>
          {a.error && <span className="block font-medium text-danger">{a.error}</span>}
        </span>
      </ConfirmDialog>
    </>
  );
}

/** Refund part or all of a payment (existing `refund` action). Credits don't move: a review opens. */
export function RefundPayment({ paymentId, refundableMinor, currency }: { paymentId: string; refundableMinor: number; currency: string }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID().replace(/-/g, ""));
  const a = useAction();
  const minor = /^\d+(\.\d{1,2})?$/.test(amount.trim()) ? Math.round(Number(amount) * 100) : NaN;
  const valid = Number.isInteger(minor) && minor >= 1 && minor <= refundableMinor;
  const close = () => (setOpen(false), setAmount(""), setReason(""), setConfirmed(false), a.setError(null), setKey(crypto.randomUUID().replace(/-/g, "")));
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} disabled={refundableMinor < 1}>
        Refund…
      </Button>
      <ConfirmDialog
        open={open}
        title="Refund this payment"
        confirmLabel="Send refund"
        tone="danger"
        busy={a.busy}
        confirmDisabled={!valid || reason.trim().length < 3 || !confirmed}
        onCancel={close}
        onConfirm={() => a.run({ action: "refund", paymentId, amountMinor: minor, reason, idempotencyKey: key }, close)}
      >
        <span className="block space-y-3">
          <span className="block">Up to {formatMoney(refundableMinor, currency)} can still be refunded. The refund is sent to the payment provider (test mode). Credits aren&apos;t taken back automatically: a review opens for a decision.</span>
          <Field label={`Amount (${currency})`} error={amount && !valid ? `Enter an amount from 0.01 to ${(refundableMinor / 100).toFixed(2)}.` : undefined}>
            <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <Field label="Reason" hint="Required. Saved with the refund and in the audit log.">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} />
          </Field>
          <Choice label="I understand this sends a refund to the payment provider" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          {a.error && <span className="block font-medium text-danger">{a.error}</span>}
        </span>
      </ConfirmDialog>
    </>
  );
}
