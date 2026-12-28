"use client";

// Client parts of Admin → Credit management (C-43). Server pages load data after getAdminAccess()
// and pass plain rows in. Every change goes to POST /api/admin/credits, which checks admin access
// again, needs a reason and writes the audit log in the same transaction.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Button, Choice, ConfirmDialog, DataTable, Field, Input, Notice, Panel, Select, StatusBadge, Textarea, type Column } from "@/components/ui";
import { CONTROL_REASON_MIN, ENTRY_LABELS, PRODUCT_LABELS, SOURCE_LABELS, SOURCES, type EntryType, type Product, type Source } from "@/lib/credits/model";
import type { CreditPolicies, TrialSettings } from "@/lib/credits/settings";
import { formatUaeTime } from "@/lib/format";

const linkClass = "font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";
const n = (v: number) => v.toLocaleString("en-US");
const newKey = () => crypto.randomUUID();
/** Date inputs on these pages are in UAE time (Asia/Dubai, UTC+4, no DST), like every admin timestamp. */
export const toUaeInput = (iso: string | null) => (iso ? new Date(Date.parse(iso) + 4 * 3_600_000).toISOString().slice(0, 16) : "");
const fromUaeInput = (v: string) => (v ? new Date(`${v}:00+04:00`).toISOString() : null);

async function call(body: Record<string, unknown>): Promise<string | null> {
  try {
    const res = await fetch("/api/admin/credits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) return null;
    const d = (await res.json().catch(() => ({}))) as { error?: string };
    return d.error ?? "Something went wrong. Try again.";
  } catch {
    return "Couldn't reach the server. Try again.";
  }
}

/** A confirm dialog that always asks for a reason, plus optional extra fields. */
function ReasonDialog({
  open,
  title,
  confirmLabel,
  tone = "primary",
  body,
  children,
  extraValid = true,
  minReason,
  onClose,
  onDone,
  build,
}: {
  open: boolean;
  title: string;
  confirmLabel: string;
  tone?: "primary" | "danger";
  body?: React.ReactNode;
  children?: React.ReactNode;
  extraValid?: boolean;
  onClose: () => void;
  onDone: () => void;
  build: (reason: string) => Record<string, unknown>;
  /** Minimum reason length; account controls (spending, review flag) need a fuller reason. */
  minReason?: number;
}) {
  const min = minReason ?? 3;
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One request ID per attempt: a retry after a network error reuses it (no double grant),
  // a new action after success or cancel gets a fresh one.
  const [key, setKey] = useState(newKey);
  const reset = () => {
    setReason("");
    setError(null);
    setKey(newKey());
  };
  async function go() {
    setBusy(true);
    setError(null);
    const err = await call({ ...build(reason), reason, idempotencyKey: key });
    setBusy(false);
    if (err) return setError(err);
    reset();
    onDone();
  }
  return (
    <ConfirmDialog
      open={open}
      title={title}
      confirmLabel={confirmLabel}
      tone={tone}
      busy={busy}
      confirmDisabled={reason.trim().length < min || !extraValid}
      onCancel={() => {
        reset();
        onClose();
      }}
      onConfirm={go}
    >
      <span className="block space-y-3">
        {body && <span className="block">{body}</span>}
        {children}
        <Field label="Reason" hint={min > 3 ? `Required, at least ${min} characters. Saved in the audit log.` : "Required. Saved in the audit log."}>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={2} maxLength={500} />
        </Field>
        {error && <span className="block font-medium text-danger">{error}</span>}
      </span>
    </ConfirmDialog>
  );
}

// ---------- balances ----------

export type BalanceRowView = { workspace_id: string; name: string; status: string; available: number; reserved: number; consumed: number; received: number; spending_blocked: number; review_status: string; updated_at: string | null };

export function BalancesTable({ rows }: { rows: BalanceRowView[] }) {
  return (
    <DataTable
      caption="Workspace credit balances"
      rows={rows}
      rowKey={(r) => r.workspace_id}
      empty={{ title: "No workspaces found", body: "Balances appear here for every customer workspace." }}
      columns={[
        {
          key: "name",
          header: "Workspace",
          sortValue: (r) => r.name.toLowerCase(),
          render: (r) => (
            <Link href={`/admin/credits/workspaces/${r.workspace_id}`} className={linkClass}>
              {r.name}
            </Link>
          ),
        },
        { key: "available", header: "Available", align: "right", sortValue: (r) => r.available, render: (r) => n(r.available) },
        { key: "reserved", header: "Reserved", align: "right", sortValue: (r) => r.reserved, render: (r) => n(r.reserved) },
        { key: "consumed", header: "Consumed", align: "right", sortValue: (r) => r.consumed, render: (r) => n(r.consumed) },
        { key: "received", header: "Received", align: "right", sortValue: (r) => r.received, render: (r) => n(r.received) },
        {
          key: "flags",
          header: "Flags",
          render: (r) => (
            <span className="flex flex-wrap gap-1">
              {r.status !== "active" && <StatusBadge tone="warn">Workspace {r.status}</StatusBadge>}
              {r.review_status === "review" && <StatusBadge tone="warn">Review</StatusBadge>}
              {r.spending_blocked ? <StatusBadge tone="error">Spending blocked</StatusBadge> : null}
            </span>
          ),
        },
        { key: "updated", header: "Last change", sortValue: (r) => r.updated_at ?? "", render: (r) => formatUaeTime(r.updated_at) },
      ]}
    />
  );
}

// ---------- one workspace ----------

export function GrantPanel({ workspaceId, defaults }: { workspaceId: string; defaults: Record<Source, string | null> }) {
  const router = useRouter();
  const [source, setSource] = useState<Source>("admin_grant");
  const [credits, setCredits] = useState("");
  const [expires, setExpires] = useState(toUaeInput(defaults.admin_grant));
  const [campaign, setCampaign] = useState("");
  const [open, setOpen] = useState<"grant" | "deduct" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const valid = /^\d+$/.test(credits) && Number(credits) > 0;
  return (
    <Panel title="Grant or deduct credits" description="Grants create a new allocation with its own expiry. Deductions take soonest-expiring credits first and never go below zero.">
      <div className="grid gap-4 p-4 sm:grid-cols-2">
        <Field label="Allocation type">
          <Select
            value={source}
            onChange={(e) => {
              const s = e.target.value as Source;
              setSource(s);
              setExpires(toUaeInput(defaults[s]));
            }}
          >
            {SOURCES.map((s) => (
              <option key={s} value={s}>
                {SOURCE_LABELS[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Credits">
          <Input inputMode="numeric" value={credits} onChange={(e) => setCredits(e.target.value.replace(/\D/g, ""))} placeholder="100" />
        </Field>
        <Field label="Expires (UAE time)" hint="Pre-filled from the allocation rules. Empty means no expiry.">
          <Input type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} />
        </Field>
        <Field label="Campaign" optional hint="For promotional and referral credits.">
          <Input value={campaign} onChange={(e) => setCampaign(e.target.value)} maxLength={100} placeholder="e.g. GITEX 2026" />
        </Field>
        <div className="flex gap-2 sm:col-span-2">
          <Button variant="primary" disabled={!valid} onClick={() => setOpen("grant")}>
            Grant credits
          </Button>
          <Button variant="secondary" disabled={!valid} onClick={() => setOpen("deduct")}>
            Deduct credits
          </Button>
        </div>
        {msg && <Notice tone="success" className="sm:col-span-2">{msg}</Notice>}
      </div>
      <ReasonDialog
        open={open === "grant"}
        title={`Grant ${credits || 0} credits?`}
        confirmLabel="Grant credits"
        body={`${SOURCE_LABELS[source]}, ${expires ? `expiring ${expires.replace("T", " ")} UAE time` : "no expiry"}${campaign ? `, campaign ${campaign}` : ""}.`}
        onClose={() => setOpen(null)}
        onDone={() => {
          setOpen(null);
          setMsg(`Granted ${credits} credits.`);
          setCredits("");
          router.refresh();
        }}
        build={() => ({ action: "grant", workspaceId, source, credits: Number(credits), expiresAt: fromUaeInput(expires), campaign })}
      />
      <ReasonDialog
        open={open === "deduct"}
        title={`Deduct ${credits || 0} credits?`}
        confirmLabel="Deduct credits"
        tone="danger"
        body="Recorded as its own entry. The balance can't go below zero."
        onClose={() => setOpen(null)}
        onDone={() => {
          setOpen(null);
          setMsg(`Deducted ${credits} credits.`);
          setCredits("");
          router.refresh();
        }}
        build={() => ({ action: "deduct", workspaceId, credits: Number(credits) })}
      />
    </Panel>
  );
}

export function FlagsPanel({ workspaceId, blocked, review, reviewReason }: { workspaceId: string; blocked: boolean; review: boolean; reviewReason: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState<"spend" | "review" | null>(null);
  return (
    <Panel title="Controls">
      <div className="space-y-3 p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>
            Spending: {blocked ? <StatusBadge tone="error">Blocked</StatusBadge> : <StatusBadge tone="ok">Allowed</StatusBadge>}
          </span>
          <Button size="sm" variant={blocked ? "primary" : "danger"} onClick={() => setOpen("spend")}>
            {blocked ? "Allow spending" : "Block spending"}
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <span>
            Review: {review ? <StatusBadge tone="warn">Flagged</StatusBadge> : <StatusBadge tone="neutral">None</StatusBadge>}
            {review && reviewReason && <span className="ms-2 text-muted">{reviewReason}</span>}
          </span>
          <Button size="sm" variant="secondary" onClick={() => setOpen("review")}>
            {review ? "Clear review" : "Flag for review"}
          </Button>
        </div>
      </div>
      <ReasonDialog
        open={open === "spend"}
        title={blocked ? "Allow credit spending?" : "Block credit spending?"}
        confirmLabel={blocked ? "Allow spending" : "Block spending"}
        tone={blocked ? "primary" : "danger"}
        body={blocked ? "Members can spend credits again." : "Members can't spend or reserve credits until you allow it. Balances and history stay as they are."}
        onClose={() => setOpen(null)}
        onDone={() => (setOpen(null), router.refresh())}
        build={() => ({ action: "set_spending", workspaceId, blocked: !blocked })}
        minReason={CONTROL_REASON_MIN}
      />
      <ReasonDialog
        open={open === "review"}
        title={review ? "Clear the review flag?" : "Flag this workspace for review?"}
        confirmLabel={review ? "Clear review" : "Flag for review"}
        onClose={() => setOpen(null)}
        onDone={() => (setOpen(null), router.refresh())}
        build={() => ({ action: "set_review", workspaceId, review: !review })}
        minReason={CONTROL_REASON_MIN}
      />
    </Panel>
  );
}

export type LotRowView = { id: string; source: Source; granted: number; remaining: number; status: string; expires_at: string | null; campaign: string | null; created_at: string; closed_at: string | null; created_by: string };

export function LotsTable({ rows, editable = true }: { rows: LotRowView[]; editable?: boolean }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<{ kind: "expiry" | "reverse" | "chargeback"; lot: LotRowView } | null>(null);
  const [expires, setExpires] = useState("");
  const [block, setBlock] = useState(true);
  const cols: Column<LotRowView>[] = [
    { key: "source", header: "Type", render: (r) => <span>{SOURCE_LABELS[r.source]}{r.campaign && <span className="block text-xs text-muted">{r.campaign}</span>}</span> },
    { key: "granted", header: "Granted", align: "right", sortValue: (r) => r.granted, render: (r) => n(r.granted) },
    { key: "remaining", header: "Remaining", align: "right", sortValue: (r) => r.remaining, render: (r) => n(r.remaining) },
    { key: "status", header: "Status", render: (r) => <StatusBadge tone={r.status === "active" ? "ok" : "neutral"}>{r.status === "active" ? "Active" : r.status === "expired" ? "Expired" : "Revoked"}</StatusBadge> },
    { key: "expires", header: "Expires", sortValue: (r) => r.expires_at ?? "9999", render: (r) => (r.expires_at ? formatUaeTime(r.expires_at) : "Never") },
    { key: "created", header: "Granted on", sortValue: (r) => r.created_at, render: (r) => formatUaeTime(r.created_at) },
  ];
  if (editable)
    cols.push({
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) =>
        r.status === "active" ? (
          <span className="flex justify-end gap-1">
            <Button size="sm" variant="quiet" onClick={() => (setExpires(toUaeInput(r.expires_at)), setDialog({ kind: "expiry", lot: r }))}>
              Expiry
            </Button>
            <Button size="sm" variant="quiet" onClick={() => setDialog({ kind: "reverse", lot: r })}>
              Reverse
            </Button>
            {["purchase", "subscription_monthly", "subscription_annual"].includes(r.source) && (
              <Button size="sm" variant="quiet" onClick={() => (setBlock(true), setDialog({ kind: "chargeback", lot: r }))}>
                Chargeback
              </Button>
            )}
          </span>
        ) : null,
    });
  const done = () => (setDialog(null), router.refresh());
  return (
    <>
      <DataTable caption="Credit allocations" rows={rows} rowKey={(r) => r.id} columns={cols} empty={{ title: "No allocations yet", body: "Grants, trials and (later) subscriptions create allocations." }} />
      <ReasonDialog
        open={dialog?.kind === "expiry"}
        title="Change expiry"
        confirmLabel="Save expiry"
        body="Recorded as its own entry; the allocation's history isn't edited."
        onClose={() => setDialog(null)}
        onDone={done}
        build={() => ({ action: "change_expiry", lotId: dialog?.lot.id, expiresAt: fromUaeInput(expires) })}
      >
        <Field label="New expiry (UAE time)" hint="Empty means no expiry.">
          <Input type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} />
        </Field>
      </ReasonDialog>
      <ReasonDialog
        open={dialog?.kind === "reverse"}
        title={`Reverse this allocation (${n(dialog?.lot.remaining ?? 0)} credits left)?`}
        confirmLabel="Reverse allocation"
        tone="danger"
        body="Takes back the credits still left in it and closes it. Credits already used stay used."
        onClose={() => setDialog(null)}
        onDone={done}
        build={() => ({ action: "revoke_lot", lotId: dialog?.lot.id })}
      />
      <ReasonDialog
        open={dialog?.kind === "chargeback"}
        title="Record a chargeback"
        confirmLabel="Record chargeback"
        tone="danger"
        body={`Takes back the ${n(dialog?.lot.remaining ?? 0)} credits left from this allocation, records the ${n((dialog?.lot.granted ?? 0) - (dialog?.lot.remaining ?? 0))} already used or reserved as a shortfall, and flags the workspace for review. The balance never goes negative.`}
        onClose={() => setDialog(null)}
        onDone={done}
        build={() => ({ action: "chargeback", lotId: dialog?.lot.id, blockSpending: block })}
      >
        <Choice label="Block spending until resolved" checked={block} onChange={(e) => setBlock(e.target.checked)} />
      </ReasonDialog>
    </>
  );
}

export type EntryRowView = {
  id: string;
  seq: number;
  workspace_id: string;
  workspace_name?: string;
  type: EntryType;
  amount: number;
  held_change: number;
  charged: number;
  balance_after: number;
  actor_type: string;
  actor_email: string | null;
  actor_name: string | null;
  product: Product | null;
  action_name: string | null;
  reason: string | null;
  detail: string | null;
  created_at: string;
  refundable?: boolean;
};

const signed = (v: number) => (v > 0 ? `+${n(v)}` : v < 0 ? `−${n(-v)}` : "0");

export function EntriesTable({ rows, showWorkspace = false, allowRefund = false, caption = "Credit transactions" }: { rows: EntryRowView[]; showWorkspace?: boolean; allowRefund?: boolean; caption?: string }) {
  const router = useRouter();
  const [refund, setRefund] = useState<EntryRowView | null>(null);
  const cols: Column<EntryRowView>[] = [
    { key: "at", header: "When", render: (r) => formatUaeTime(r.created_at) },
    ...(showWorkspace
      ? [
          {
            key: "ws",
            header: "Workspace",
            render: (r: EntryRowView) => (
              <Link href={`/admin/credits/workspaces/${r.workspace_id}`} className={linkClass}>
                {r.workspace_name}
              </Link>
            ),
          },
        ]
      : []),
    {
      key: "what",
      header: "What",
      render: (r) => (
        <span className="block">
          {ENTRY_LABELS[r.type]}
          {r.action_name && <span className="text-muted"> · {r.action_name}</span>}
          {r.reason && <span className="block text-xs text-muted">{r.reason}</span>}
        </span>
      ),
    },
    { key: "product", header: "Product", render: (r) => (r.product ? PRODUCT_LABELS[r.product] : "—") },
    { key: "by", header: "By", render: (r) => (r.actor_type === "system" ? "System" : r.actor_type === "billing" ? "Billing" : (r.actor_name || r.actor_email || "—")) },
    { key: "amount", header: "Available", align: "right", render: (r) => signed(r.amount) },
    { key: "reserved", header: "Reserved", align: "right", render: (r) => (r.held_change ? signed(r.held_change) : "") },
    { key: "balance", header: "Balance after", align: "right", render: (r) => n(r.balance_after) },
  ];
  if (allowRefund)
    cols.push({
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) =>
        r.refundable ? (
          <Button size="sm" variant="quiet" onClick={() => setRefund(r)}>
            Refund
          </Button>
        ) : null,
    });
  return (
    <>
      <DataTable columnsKey="credit-transactions" caption={caption} rows={rows} rowKey={(r) => r.id} columns={cols} empty={{ title: "No transactions yet" }} />
      <ReasonDialog
        open={Boolean(refund)}
        title={`Refund ${n(refund?.charged ?? 0)} credits?`}
        confirmLabel="Refund"
        body="Returns the credits to the allocations they came from. Credits whose allocation has expired since are not returned (forfeited). A charge can be refunded once."
        onClose={() => setRefund(null)}
        onDone={() => (setRefund(null), router.refresh())}
        build={() => ({ action: "refund", workspaceId: refund?.workspace_id, entryId: refund?.id })}
      />
    </>
  );
}

export type HoldRowView = { id: string; workspace_id: string; workspace_name: string; amount: number; status: string; action_name: string | null; actor_email: string | null; deadline: string; created_at: string; closed_at: string | null; charged: number | null };

export function HoldsTable({ rows, showWorkspace = true }: { rows: HoldRowView[]; showWorkspace?: boolean }) {
  const router = useRouter();
  const [release, setRelease] = useState<HoldRowView | null>(null);
  const STATUS: Record<string, string> = { held: "Reserved", settled: "Settled", released: "Released", timed_out: "Timed out" };
  return (
    <>
      <DataTable
        caption="Reserved credits"
        rows={rows}
        rowKey={(r) => r.id}
        empty={{ title: "No reserved credits", body: "Slow jobs (verification, enrichment, AI research) reserve credits here while they run." }}
        columns={[
          { key: "at", header: "Reserved", sortValue: (r) => r.created_at, render: (r) => formatUaeTime(r.created_at) },
          ...(showWorkspace ? [{ key: "ws", header: "Workspace", render: (r: HoldRowView) => <Link href={`/admin/credits/workspaces/${r.workspace_id}`} className={linkClass}>{r.workspace_name}</Link> }] : []),
          { key: "action", header: "Action", render: (r) => r.action_name ?? "—" },
          { key: "by", header: "By", render: (r) => r.actor_email ?? "—" },
          { key: "amount", header: "Credits", align: "right", render: (r) => n(r.amount) },
          { key: "status", header: "Status", render: (r) => <StatusBadge tone={r.status === "held" ? "warn" : "neutral"}>{STATUS[r.status]}</StatusBadge> },
          { key: "deadline", header: "Deadline", render: (r) => (r.status === "held" ? formatUaeTime(r.deadline) : "—") },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            render: (r) =>
              r.status === "held" ? (
                <Button size="sm" variant="quiet" onClick={() => setRelease(r)}>
                  Release
                </Button>
              ) : null,
          },
        ]}
      />
      <ReasonDialog
        open={Boolean(release)}
        title={`Release ${n(release?.amount ?? 0)} reserved credits?`}
        confirmLabel="Release credits"
        tone="danger"
        body="Only do this if the job is definitely not running any more: the job will then fail to settle. Credits go back to their allocations; any that expired meanwhile are forfeited."
        onClose={() => setRelease(null)}
        onDone={() => (setRelease(null), router.refresh())}
        build={() => ({ action: "release_hold", holdId: release?.id })}
      />
    </>
  );
}

export type ShortfallRowView = { id: string; workspace_id: string; workspace_name: string; amount: number; reason: string; status: string; resolution: string | null; created_at: string; resolved_at: string | null; resolved_by: string | null };

export function ShortfallsTable({ rows }: { rows: ShortfallRowView[] }) {
  const router = useRouter();
  const [resolve, setResolve] = useState<ShortfallRowView | null>(null);
  return (
    <>
      <DataTable
        caption="Unrecovered credits"
        rows={rows}
        rowKey={(r) => r.id}
        empty={{ title: "No unrecovered credits", body: "When a chargeback can't take back every credit (some were already used), the difference is recorded here." }}
        columns={[
          { key: "at", header: "Recorded", render: (r) => formatUaeTime(r.created_at) },
          { key: "ws", header: "Workspace", render: (r) => <Link href={`/admin/credits/workspaces/${r.workspace_id}`} className={linkClass}>{r.workspace_name}</Link> },
          { key: "amount", header: "Credits", align: "right", render: (r) => n(r.amount) },
          { key: "reason", header: "Reason", render: (r) => r.reason },
          { key: "status", header: "Status", render: (r) => <StatusBadge tone={r.status === "open" ? "warn" : "ok"}>{r.status === "open" ? "Open" : "Resolved"}</StatusBadge> },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            render: (r) =>
              r.status === "open" ? (
                <Button size="sm" variant="quiet" onClick={() => setResolve(r)}>
                  Resolve
                </Button>
              ) : (
                <span className="text-xs text-muted">{r.resolution}</span>
              ),
          },
        ]}
      />
      <ReasonDialog
        open={Boolean(resolve)}
        title="Mark as resolved?"
        confirmLabel="Resolve"
        body="Describe how it was settled (e.g. dispute won, customer paid). The reason field is the resolution."
        onClose={() => setResolve(null)}
        onDone={() => (setResolve(null), router.refresh())}
        build={() => ({ action: "resolve_shortfall", shortfallId: resolve?.id })}
      />
    </>
  );
}

export function TrialOverride({ workspaceId, members, defaults }: { workspaceId: string; members: { id: string; label: string }[]; defaults: { credits: number; days: number } }) {
  const router = useRouter();
  const [userId, setUserId] = useState(members[0]?.id ?? "");
  const [credits, setCredits] = useState(String(defaults.credits));
  const [days, setDays] = useState(String(defaults.days));
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  if (!members.length) return null;
  return (
    <Panel title="Trial override" description="Grant a trial despite the automatic rules, e.g. a separate client of an agency on the same domain. Recorded as an override.">
      <div className="grid gap-4 p-4 sm:grid-cols-3">
        <Field label="For member">
          <Select value={userId} onChange={(e) => setUserId(e.target.value)}>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Trial credits">
          <Input inputMode="numeric" value={credits} onChange={(e) => setCredits(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <Field label="Trial days">
          <Input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ""))} />
        </Field>
        <div className="sm:col-span-3">
          <Button variant="secondary" onClick={() => setOpen(true)} disabled={!Number(credits) || !Number(days)}>
            Grant trial
          </Button>
          {done && <span className="ms-3 text-sm text-brand-green-hover">Trial granted.</span>}
        </div>
      </div>
      <ReasonDialog
        open={open}
        title={`Grant a ${days}-day trial of ${credits} credits?`}
        confirmLabel="Grant trial"
        onClose={() => setOpen(false)}
        onDone={() => (setOpen(false), setDone(true), router.refresh())}
        build={() => ({ action: "trial_override", workspaceId, userId, credits: Number(credits), days: Number(days) })}
      />
    </Panel>
  );
}

// ---------- pricing ----------

export type PriceView = { id: string; version: number; credits: number; description: string; enabled: number; is_test: number; effective_at: string; reason: string; created_by: string; created_at: string };
export type PricedActionView = { key: string; product: Product; name: string; unit: string; current: PriceView | null; scheduled: PriceView | null; history: PriceView[] };

const UNIT: Record<string, string> = { field: "per field", record: "per record", request: "per request", row: "per row", job: "per job" };

export function PricingTable({ rows }: { rows: PricedActionView[] }) {
  const router = useRouter();
  const [edit, setEdit] = useState<PricedActionView | null>(null);
  const [history, setHistory] = useState<PricedActionView | null>(null);
  const [f, setF] = useState({ credits: "", description: "", enabled: true, isTest: true, effectiveAt: "" });
  return (
    <>
      <DataTable
        caption="Credit prices"
        empty={{ title: "No billable actions" }}
        rows={rows}
        rowKey={(r) => r.key}
        columns={[
          {
            key: "name",
            header: "Action",
            render: (r) => (
              <span className="block">
                <span className="font-medium">{r.name}</span>
                <span className="block text-xs text-muted">{r.current?.description}</span>
              </span>
            ),
          },
          { key: "product", header: "Product", render: (r) => PRODUCT_LABELS[r.product] },
          {
            key: "cost",
            header: "Cost",
            align: "right",
            render: (r) =>
              r.current ? (
                <span className="whitespace-nowrap">
                  {r.current.credits === 0 ? "Free" : `${n(r.current.credits)} ${UNIT[r.unit]}`}
                  {r.scheduled && <span className="block text-xs text-muted">{`${n(r.scheduled.credits)} from ${formatUaeTime(r.scheduled.effective_at)}`}</span>}
                </span>
              ) : (
                "—"
              ),
          },
          {
            key: "status",
            header: "Status",
            render: (r) => (
              <span className="flex flex-wrap gap-1">
                {r.current?.enabled ? <StatusBadge tone="ok">Enabled</StatusBadge> : <StatusBadge tone="neutral">Disabled</StatusBadge>}
                {r.current?.is_test ? <StatusBadge tone="warn">Test value</StatusBadge> : null}
              </span>
            ),
          },
          { key: "version", header: "Version", align: "right", render: (r) => r.current?.version ?? "—" },
          { key: "effective", header: "Effective", render: (r) => formatUaeTime(r.current?.effective_at) },
          { key: "modified", header: "Last modified", render: (r) => <span>{formatUaeTime(r.history[0]?.created_at)}<span className="block text-xs text-muted">{r.history[0]?.created_by}</span></span> },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            render: (r) => (
              <span className="flex justify-end gap-1">
                <Button
                  size="sm"
                  variant="quiet"
                  onClick={() => {
                    const c = r.scheduled ?? r.current;
                    setF({ credits: String(c?.credits ?? 0), description: c?.description ?? "", enabled: Boolean(c?.enabled), isTest: c ? Boolean(c.is_test) : true, effectiveAt: "" });
                    setEdit(r);
                  }}
                >
                  Change
                </Button>
                <Button size="sm" variant="quiet" onClick={() => setHistory(r)}>
                  History
                </Button>
              </span>
            ),
          },
        ]}
      />
      <ReasonDialog
        open={Boolean(edit)}
        title={`Change price: ${edit?.name}`}
        confirmLabel="Save new version"
        extraValid={/^\d+$/.test(f.credits) && f.description.trim().length >= 3}
        body="Saved as a new version. Past transactions keep the price they were charged at. Customers who previewed a cost must review it again."
        onClose={() => setEdit(null)}
        onDone={() => (setEdit(null), router.refresh())}
        build={() => ({ action: "change_price", actionKey: edit?.key, credits: Number(f.credits), description: f.description, enabled: f.enabled, isTest: f.isTest, effectiveAt: fromUaeInput(f.effectiveAt) ?? "" })}
      >
        <span className="grid gap-3 sm:grid-cols-2">
          <Field label={`Credits ${edit ? UNIT[edit.unit] : ""}`} hint="0 makes it free.">
            <Input inputMode="numeric" value={f.credits} onChange={(e) => setF({ ...f, credits: e.target.value.replace(/\D/g, "") })} />
          </Field>
          <Field label="Effective from (UAE time)" hint="Empty = now. Can't be in the past.">
            <Input type="datetime-local" value={f.effectiveAt} onChange={(e) => setF({ ...f, effectiveAt: e.target.value })} />
          </Field>
        </span>
        <Field label="Description">
          <Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={300} />
        </Field>
        <span className="flex flex-wrap gap-4">
          <Choice label="Enabled" checked={f.enabled} onChange={(e) => setF({ ...f, enabled: e.target.checked })} />
          <Choice label="Test value (not a commercial price)" checked={f.isTest} onChange={(e) => setF({ ...f, isTest: e.target.checked })} />
        </span>
      </ReasonDialog>
      <ConfirmDialog open={Boolean(history)} title={`Price history: ${history?.name}`} confirmLabel="Close" onCancel={() => setHistory(null)} onConfirm={() => setHistory(null)}>
        <span className="block max-h-80 overflow-auto">
          <span className="block divide-y divide-line">
            {history?.history.map((h) => (
              <span key={h.id} className="block py-2">
                <span className="block font-medium text-ink">
                  v{h.version}: {h.credits === 0 ? "Free" : `${n(h.credits)} credits`} · {h.enabled ? "enabled" : "disabled"}
                  {h.is_test ? " · test value" : ""}
                </span>
                <span className="block text-xs">
                  From {formatUaeTime(h.effective_at)} · by {h.created_by} · {h.reason}
                </span>
              </span>
            ))}
          </span>
        </span>
      </ConfirmDialog>
    </>
  );
}

// ---------- settings ----------

const EXPIRY_MODES = { never: "Never expires", days: "After a number of days", months: "After a number of calendar months", period_end: "End of the billing month" } as const;

export function PoliciesForm({ initial }: { initial: CreditPolicies }) {
  const router = useRouter();
  const [p, setP] = useState(initial);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const set = (s: Source, mode: keyof typeof EXPIRY_MODES, n?: number) =>
    setP({ ...p, sources: { ...p.sources, [s]: { ...p.sources[s], expiry: mode === "days" ? { mode, days: n ?? 30 } : mode === "months" ? { mode, months: n ?? 12 } : { mode } } } });
  return (
    <>
      <Panel title="Allocation rules" description="Default expiry for each kind of allocation. Each grant can still set its own date. Monthly credits are given per month for annual plans too.">
        <div className="divide-y divide-line">
          {SOURCES.map((s) => {
            const e = p.sources[s].expiry;
            return (
              <div key={s} className="grid items-end gap-3 px-4 py-3 sm:grid-cols-[14rem_1fr_8rem]">
                <span className="text-sm font-medium">
                  {SOURCE_LABELS[s]}
                  <span className="block text-xs font-normal text-muted">{p.sources[s].note}</span>
                </span>
                <Field label="Expiry">
                  <Select value={e.mode} onChange={(ev) => set(s, ev.target.value as keyof typeof EXPIRY_MODES)}>
                    {Object.entries(EXPIRY_MODES).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </Select>
                </Field>
                {e.mode === "days" ? (
                  <Field label="Days">
                    <Input inputMode="numeric" value={String(e.days)} onChange={(ev) => set(s, "days", Number(ev.target.value.replace(/\D/g, "")) || 1)} />
                  </Field>
                ) : e.mode === "months" ? (
                  <Field label="Months">
                    <Input inputMode="numeric" value={String(e.months)} onChange={(ev) => set(s, "months", Number(ev.target.value.replace(/\D/g, "")) || 1)} />
                  </Field>
                ) : (
                  <span />
                )}
              </div>
            );
          })}
        </div>
      </Panel>
      <Panel title="Reserved credits" description="How long a slow job may hold credits before it must report progress, and the extra wait before cleanup may release them.">
        <div className="grid gap-4 p-4 sm:grid-cols-3">
          <Field label="Hold time (minutes)">
            <Input inputMode="numeric" value={String(p.holdMinutes)} onChange={(e) => setP({ ...p, holdMinutes: Number(e.target.value.replace(/\D/g, "")) || 1 })} />
          </Field>
          <Field label="Grace (minutes)">
            <Input inputMode="numeric" value={String(p.holdGraceMinutes)} onChange={(e) => setP({ ...p, holdGraceMinutes: Number(e.target.value.replace(/\D/g, "")) || 1 })} />
          </Field>
          <Field label="Max fields per unlock">
            <Input inputMode="numeric" value={String(p.maxUnlockFields)} onChange={(e) => setP({ ...p, maxUnlockFields: Number(e.target.value.replace(/\D/g, "")) || 1 })} />
          </Field>
        </div>
      </Panel>
      {msg && <Notice tone="success">{msg}</Notice>}
      <Button variant="primary" onClick={() => setOpen(true)}>
        Save rules
      </Button>
      <ReasonDialog open={open} title="Save allocation rules?" confirmLabel="Save rules" body="Applies to new allocations only. Existing allocations keep their dates." onClose={() => setOpen(false)} onDone={() => (setOpen(false), setMsg("Rules saved."), router.refresh())} build={() => ({ action: "save_policies", policies: p })} />
    </>
  );
}

/** Admin → Credit packs: expiry of purchased credits. Applies to purchases made after saving; each
 *  earlier purchase keeps the date it was given when it was bought. Saved through the audited rules. */
export function PurchaseExpiryForm({ policies }: { policies: CreditPolicies }) {
  const router = useRouter();
  const initial = policies.sources.purchase.expiry;
  const [mode, setMode] = useState<"never" | "days" | "months">(initial.mode === "days" || initial.mode === "months" ? initial.mode : "never");
  const [days, setDays] = useState(initial.mode === "days" ? initial.days : 365);
  const [months, setMonths] = useState(initial.mode === "months" ? initial.months : 12);
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const next = { ...policies, sources: { ...policies.sources, purchase: { ...policies.sources.purchase, expiry: mode === "days" ? { mode: "days" as const, days } : mode === "months" ? { mode: "months" as const, months } : { mode: "never" as const } } } };
  const changed = JSON.stringify(next.sources.purchase.expiry) !== JSON.stringify(initial);
  return (
    <>
      <Panel title="Purchased credit expiry" description="For purchases made after you save. Credits already bought keep the expiry they were given.">
        <div className="grid items-end gap-4 p-4 sm:grid-cols-[1fr_8rem_auto]">
          <Field label="Purchased credits">
            <Select value={mode} onChange={(e) => setMode(e.target.value as "never" | "days" | "months")}>
              <option value="never">Never expire</option>
              <option value="months">Expire after a number of calendar months</option>
              <option value="days">Expire after a number of days</option>
            </Select>
          </Field>
          {mode === "days" ? (
            <Field label="Days">
              <Input inputMode="numeric" value={String(days)} onChange={(e) => setDays(Number(e.target.value.replace(/\D/g, "")) || 1)} />
            </Field>
          ) : mode === "months" ? (
            <Field label="Months">
              <Input inputMode="numeric" value={String(months)} onChange={(e) => setMonths(Number(e.target.value.replace(/\D/g, "")) || 1)} />
            </Field>
          ) : (
            <span />
          )}
          <Button variant="primary" disabled={!changed} onClick={() => setOpen(true)}>
            Save expiry
          </Button>
        </div>
        {msg && (
          <div className="px-4 pb-4">
            <Notice tone="success">{msg}</Notice>
          </div>
        )}
      </Panel>
      <ReasonDialog
        open={open}
        title="Change purchased credit expiry?"
        confirmLabel="Save"
        body="Applies to purchases made from now on. Existing balances and their dates don't change."
        onClose={() => setOpen(false)}
        onDone={() => (setOpen(false), setMsg("Purchased credit expiry saved."), router.refresh())}
        build={() => ({ action: "save_policies", policies: next })}
      />
    </>
  );
}

export function TrialSettingsForm({ initial }: { initial: TrialSettings }) {
  const router = useRouter();
  const [t, setT] = useState(initial);
  const [domains, setDomains] = useState(initial.exemptDomains.join("\n"));
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const value = useMemo(() => ({ ...t, exemptDomains: domains.split(/[\s,]+/).filter(Boolean) }), [t, domains]);
  return (
    <>
      <Panel title="Trial settings" description="Trials are given automatically when a workspace is created, only while switched on.">
        <div className="space-y-4 p-4">
          <Choice label="Give free trials automatically" description="Keep off until public launch. Admin overrides work either way." checked={t.enabled} onChange={(e) => setT({ ...t, enabled: e.target.checked })} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Trial credits">
              <Input inputMode="numeric" value={String(t.credits)} onChange={(e) => setT({ ...t, credits: Number(e.target.value.replace(/\D/g, "")) || 1 })} />
            </Field>
            <Field label="Trial length (days)">
              <Input inputMode="numeric" value={String(t.expiryDays)} onChange={(e) => setT({ ...t, expiryDays: Number(e.target.value.replace(/\D/g, "")) || 1 })} />
            </Field>
          </div>
          <div className="rounded-md border border-line bg-surface px-3 py-2.5 text-sm">
            <p className="font-medium">Expiry policy</p>
            <p className="text-muted">
              Trial credits expire {t.expiryDays} {t.expiryDays === 1 ? "day" : "days"} after they&rsquo;re granted. Unused credits are removed by an expiry entry in the ledger, never silently, and the customer sees the end date on Credits &amp; usage. Purchased credits are never touched.
            </p>
          </div>
          <Choice label="One trial per person" checked={t.onePerPerson} onChange={(e) => setT({ ...t, onePerPerson: e.target.checked })} />
          <Choice label="One trial per company email domain" checked={t.onePerDomain} onChange={(e) => setT({ ...t, onePerDomain: e.target.checked })} />
          <Field label="Domains the one-per-domain rule ignores" hint="One per line. Personal email providers by default; add agencies or consultancies that serve many clients.">
            <Textarea value={domains} onChange={(e) => setDomains(e.target.value)} rows={6} />
          </Field>
          {msg && <Notice tone="success">{msg}</Notice>}
          <Button variant="primary" onClick={() => setOpen(true)}>
            Save trial settings
          </Button>
        </div>
      </Panel>
      <ReasonDialog
        open={open}
        title="Save trial settings?"
        confirmLabel="Save"
        tone={value.enabled && !initial.enabled ? "danger" : "primary"}
        body={value.enabled && !initial.enabled ? "This turns on automatic free trials for every new workspace." : undefined}
        onClose={() => setOpen(false)}
        onDone={() => (setOpen(false), setMsg("Trial settings saved."), router.refresh())}
        build={() => ({ action: "save_trial", trial: value })}
      />
    </>
  );
}

// ---------- monitoring ----------

export type ReconRowView = { workspace_id: string; name: string; balance: number; held: number; ledger_balance: number; ledger_held: number; lots_remaining: number; open_holds: number; ok: boolean };

export function ReconciliationTable({ rows }: { rows: ReconRowView[] }) {
  return (
    <DataTable
      caption="Reconciliation"
      rows={rows}
      rowKey={(r) => r.workspace_id}
      empty={{ title: "No credit accounts yet" }}
      columns={[
        { key: "ws", header: "Workspace", render: (r) => <Link href={`/admin/credits/workspaces/${r.workspace_id}`} className={linkClass}>{r.name}</Link> },
        { key: "status", header: "Result", sortValue: (r) => (r.ok ? 1 : 0), render: (r) => (r.ok ? <StatusBadge tone="ok">Matches</StatusBadge> : <StatusBadge tone="error">Mismatch</StatusBadge>) },
        { key: "balance", header: "Balance", align: "right", render: (r) => n(r.balance) },
        { key: "ledger", header: "Ledger total", align: "right", render: (r) => n(r.ledger_balance) },
        { key: "lots", header: "Allocations left", align: "right", render: (r) => n(r.lots_remaining) },
        { key: "held", header: "Reserved", align: "right", render: (r) => n(r.held) },
        { key: "lheld", header: "Ledger reserved", align: "right", render: (r) => n(r.ledger_held) },
        { key: "holds", header: "Open holds", align: "right", render: (r) => n(r.open_holds) },
      ]}
    />
  );
}

export type FailureRowView = { id: string; workspace_id: string | null; workspace_name: string | null; actor_email: string | null; action: string | null; code: string; created_at: string };
const CODE_LABELS: Record<string, string> = {
  insufficient_credits: "Not enough credits",
  spending_blocked: "Spending blocked",
  member_spending_disabled: "Member not allowed to spend",
  member_limit_reached: "Member limit reached",
  idempotency_mismatch: "Request ID reused",
  conflict: "Concurrent change (gave up after retries)",
  action_disabled: "Action disabled",
  quote_changed: "Price changed after preview",
};

export function FailuresTable({ rows }: { rows: FailureRowView[] }) {
  return (
    <DataTable
      caption="Failed credit attempts"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No failed attempts", body: "Refused charges (not enough credits, blocked, limits, conflicts) appear here for 90 days." }}
      columns={[
        { key: "at", header: "When", sortValue: (r) => r.created_at, render: (r) => formatUaeTime(r.created_at) },
        { key: "ws", header: "Workspace", render: (r) => (r.workspace_id ? <Link href={`/admin/credits/workspaces/${r.workspace_id}`} className={linkClass}>{r.workspace_name}</Link> : "—") },
        { key: "by", header: "By", render: (r) => r.actor_email ?? "—" },
        { key: "action", header: "Action", render: (r) => r.action ?? "—" },
        { key: "code", header: "Reason", render: (r) => CODE_LABELS[r.code] ?? r.code },
      ]}
    />
  );
}

// ---------- member spending limits (W3.2, C-67 decision 2) ----------

export type MemberLimitView = {
  userId: string;
  name: string;
  email: string;
  role: string;
  spendingEnabled: boolean;
  monthlyLimit: number | null;
  usedThisMonth: number;
  updatedBy: string | null;
  updatedAt: string | null;
};

const ROLE_LABELS: Record<string, string> = { owner: "Owner", admin: "Admin", member: "Member" };

/** Per-member spending on/off and monthly limit. Customers' roles stay read-only (decision 6). */
export function MemberLimitsTable({ workspaceId, rows, month }: { workspaceId: string; rows: MemberLimitView[]; month: string }) {
  const router = useRouter();
  const [edit, setEdit] = useState<MemberLimitView | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [limit, setLimit] = useState("");
  const limitValid = limit.trim() === "" || (/^\d{1,8}$/.test(limit.trim()) && Number(limit) <= 10_000_000);
  return (
    <>
      <DataTable
        caption={`Member spending limits; used this month is ${month} in UAE time`}
        rows={rows}
        rowKey={(r) => r.userId}
        empty={{ title: "No members", body: "This workspace has no members." }}
        columns={[
          { key: "member", header: "Member", render: (r) => <span>{r.name}<span className="block text-xs text-muted">{r.email}</span></span> },
          { key: "role", header: "Role", render: (r) => ROLE_LABELS[r.role] ?? r.role },
          { key: "spending", header: "Spending", render: (r) => <StatusBadge tone={r.spendingEnabled ? "ok" : "warn"}>{r.spendingEnabled ? "Allowed" : "Off"}</StatusBadge> },
          { key: "limit", header: "Monthly limit", align: "right", render: (r) => (r.monthlyLimit === null ? "No limit" : n(r.monthlyLimit)) },
          { key: "used", header: "Used this month", align: "right", render: (r) => n(r.usedThisMonth) },
          {
            key: "changed",
            header: "Last changed",
            render: (r) => (r.updatedAt ? <span>{formatUaeTime(r.updatedAt)}<span className="block text-xs text-muted">{r.updatedBy}</span></span> : "Never"),
          },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            render: (r) => (
              <Button
                size="sm"
                variant="quiet"
                aria-label={`Change limit for ${r.email}`}
                onClick={() => (setEnabled(r.spendingEnabled), setLimit(r.monthlyLimit === null ? "" : String(r.monthlyLimit)), setEdit(r))}
              >
                Change
              </Button>
            ),
          },
        ]}
      />
      <ReasonDialog
        open={edit !== null}
        title={edit ? `Spending limit for ${edit.email}` : "Spending limit"}
        confirmLabel="Save limit"
        onClose={() => setEdit(null)}
        onDone={() => (setEdit(null), router.refresh())}
        extraValid={limitValid}
        minReason={CONTROL_REASON_MIN}
        body="Applies to charges this member starts from now on. Credits already charged aren't affected."
        build={() => ({ action: "set_member_limit", workspaceId, userId: edit?.userId, spendingEnabled: enabled, monthlyLimit: limit.trim() === "" ? null : Number(limit) })}
      >
        <Choice label="Allow this member to spend credits" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        <Field label="Monthly limit (credits)" hint="Leave empty for no limit. Counted per calendar month, UAE time." error={limitValid ? undefined : "Enter a whole number from 0 to 10,000,000, or leave it empty."}>
          <Input inputMode="numeric" value={limit} onChange={(e) => setLimit(e.target.value)} disabled={!enabled} />
        </Field>
      </ReasonDialog>
    </>
  );
}
