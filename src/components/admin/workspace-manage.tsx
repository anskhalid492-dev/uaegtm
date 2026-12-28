"use client";

// Admin → Workspaces management (core/0032). Server pages load data after getAdminAccess() and pass
// plain objects in. Every change goes through /api/admin/workspaces/[id]/(manage|status), which checks
// admin access again, needs a reason, and writes the audit entry and workspace activity atomically.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ConfirmDialog, DataTable, Field, Input, Notice, Select, StatusBadge, useToast } from "@/components/ui";
import { CONTROL_REASON_MIN } from "@/lib/credits/model";
import { formatUaeTime } from "@/lib/format";
import type { DirectoryRow, TimelineItem, WorkspaceCap } from "@/lib/workspaces/admin-manage";
import { ROLE_LABELS, type Role } from "@/lib/workspaces/model";

const linkClass = "font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";
const n = (v: number) => v.toLocaleString("en-US");

async function post(url: string, body: unknown): Promise<string | null> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) return null;
    const d = (await res.json().catch(() => ({}))) as { error?: string };
    return d.error ?? "Something went wrong. Try again.";
  } catch {
    return "Couldn't reach the server. Try again.";
  }
}

/** Status indicators shown in the directory and the page header. */
export function WorkspaceBadges({ status, restricted, paused }: { status: string; restricted: boolean; paused: boolean }) {
  return (
    <span className="flex flex-wrap gap-1">
      {status === "suspended" ? <StatusBadge tone="error">Suspended</StatusBadge> : status === "deleted" ? <StatusBadge tone="neutral">Deleted</StatusBadge> : !restricted && <StatusBadge tone="ok">Active</StatusBadge>}
      {restricted && status !== "deleted" && <StatusBadge tone="warn">Restricted</StatusBadge>}
      {paused && <StatusBadge tone="warn">Spending paused</StatusBadge>}
    </span>
  );
}

// ---------- directory ----------

export function DirectoryTable({ rows }: { rows: DirectoryRow[] }) {
  return (
    <DataTable columnsKey="workspaces"
      caption="Customer workspaces"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No workspaces match", body: "Clear a filter or search for a name, member email or workspace ID." }}
      columns={[
        {
          key: "name",
          header: "Workspace",
          sortValue: (r) => r.name.toLowerCase(),
          render: (r) => (
            <span className="block min-w-[12rem]">
              <Link href={`/admin/workspaces/${r.id}`} className={linkClass}>
                {r.name}
              </Link>
              <span className="block font-mono text-[11px] text-muted">{r.id}</span>
            </span>
          ),
        },
        { key: "owner", header: "Owner", sortValue: (r) => r.owner_email ?? "", render: (r) => r.owner_email ?? "No owner" },
        { key: "members", header: "Members", align: "right", sortValue: (r) => r.members, render: (r) => n(r.members) },
        { key: "available", header: "Available", align: "right", sortValue: (r) => r.available, render: (r) => n(r.available) },
        { key: "used", header: "Used", align: "right", sortValue: (r) => r.used, render: (r) => n(r.used) },
        { key: "cap", header: "Monthly limit", align: "right", sortValue: (r) => r.monthly_limit ?? -1, render: (r) => (r.monthly_limit === null ? "None" : n(r.monthly_limit)) },
        {
          key: "status",
          header: "Status",
          render: (r) => (
            <span className="flex flex-col gap-1">
              <WorkspaceBadges status={r.status} restricted={Boolean(r.restricted_at)} paused={Boolean(r.spending_blocked)} />
              <span className="flex gap-1 text-xs text-muted">
                {r.on_trial ? "On a trial" : null}
                {r.on_trial && r.has_paid ? " · " : null}
                {r.has_paid ? "Has paid" : null}
              </span>
            </span>
          ),
        },
        { key: "last", header: "Last activity", sortValue: (r) => r.last_activity ?? "", render: (r) => (r.last_activity ? formatUaeTime(r.last_activity) : "None recorded") },
        { key: "created", header: "Created", sortValue: (r) => r.created_at, render: (r) => formatUaeTime(r.created_at) },
      ]}
    />
  );
}

// ---------- a reasoned action dialog ----------

function ReasonedAction({
  workspaceId,
  title,
  confirmLabel,
  tone = "primary",
  body,
  build,
  children,
  extraValid = true,
  endpoint = "manage",
  onClose,
  success,
}: {
  workspaceId: string;
  title: string;
  confirmLabel: string;
  tone?: "primary" | "danger";
  body: React.ReactNode;
  build: (reason: string) => Record<string, unknown>;
  children?: React.ReactNode;
  extraValid?: boolean;
  endpoint?: "manage" | "status";
  onClose: () => void;
  success: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ok = reason.trim().length >= CONTROL_REASON_MIN && extraValid;
  async function confirm() {
    setBusy(true);
    setError(null);
    const err = await post(`/api/admin/workspaces/${workspaceId}/${endpoint}`, build(reason.trim()));
    setBusy(false);
    if (err) return setError(err);
    toast({ title: success });
    onClose();
    router.refresh();
  }
  return (
    <ConfirmDialog open title={title} confirmLabel={confirmLabel} tone={tone} busy={busy} confirmDisabled={!ok} onCancel={onClose} onConfirm={() => void confirm()}>
      <span className="block space-y-3">
        <span className="block">{body}</span>
        {children}
        <Field label="Reason (internal)" hint={`At least ${CONTROL_REASON_MIN} characters. Recorded in the audit log; never shown to the customer.`}>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        </Field>
        {error && (
          <span role="alert" className="block font-medium text-danger">
            {error}
          </span>
        )}
      </span>
    </ConfirmDialog>
  );
}

// ---------- status: suspend / reactivate / restrict / lift ----------

export function StatusActions({ id, name, status, restricted, reason, restrictionReason, changed, restrictedSince }: { id: string; name: string; status: string; restricted: boolean; reason: string | null; restrictionReason: string | null; changed: string | null; restrictedSince: string | null }) {
  const [open, setOpen] = useState<null | "suspend" | "reactivate" | "restrict" | "lift">(null);
  if (status === "deleted") return <Notice tone="info" title="Deleted by its owner">Members have no access. {changed}</Notice>;
  const close = () => setOpen(null);
  return (
    <div className="space-y-3">
      {status === "suspended" && (
        <Notice tone="warn" title="Suspended">
          Nobody can use this workspace. Reason: {reason ?? "—"}. {changed}
        </Notice>
      )}
      {restricted && (
        <Notice tone="warn" title="Restricted">
          Reveals, exports and downloads, credit purchases and new invitations are blocked. Sign-in, search, profiles and lists still work. Reason: {restrictionReason ?? "—"}. Since {formatUaeTime(restrictedSince)}.
        </Notice>
      )}
      <div className="flex flex-wrap gap-2">
        {status === "active" ? (
          <Button variant="danger" onClick={() => setOpen("suspend")}>
            Suspend workspace
          </Button>
        ) : (
          <Button onClick={() => setOpen("reactivate")}>Reactivate workspace</Button>
        )}
        {restricted ? (
          <Button variant="secondary" onClick={() => setOpen("lift")}>
            Lift restriction
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => setOpen("restrict")}>
            Restrict workspace
          </Button>
        )}
      </div>
      {open === "suspend" && (
        <ReasonedAction workspaceId={id} endpoint="status" tone="danger" title={`Suspend ${name}?`} confirmLabel="Suspend workspace" success="Workspace suspended" onClose={close} build={(r) => ({ status: "suspended", reason: r })}
          body="Every member loses access straight away, on every page and API, and pending invitations stop letting people in. Nothing is deleted: credits, lists, exports and billing history stay." />
      )}
      {open === "reactivate" && (
        <ReasonedAction workspaceId={id} endpoint="status" title={`Reactivate ${name}?`} confirmLabel="Reactivate workspace" success="Workspace reactivated" onClose={close} build={(r) => ({ status: "active", reason: r })}
          body={restricted ? "Members get access again straight away. The restriction stays until you lift it." : "Members get access again straight away."} />
      )}
      {open === "restrict" && (
        <ReasonedAction workspaceId={id} tone="danger" title={`Restrict ${name}?`} confirmLabel="Restrict workspace" success="Workspace restricted" onClose={close} build={(r) => ({ op: "restrict", reason: r })}
          body="Blocks contact reveals, all exports (including free re-downloads), buying credits and new invitations, on the server. Members can still sign in, search, open profiles and use their lists. No credits or data are removed." />
      )}
      {open === "lift" && (
        <ReasonedAction workspaceId={id} title={`Lift the restriction on ${name}?`} confirmLabel="Lift restriction" success="Restriction lifted" onClose={close} build={(r) => ({ op: "lift_restriction", reason: r })}
          body={status === "suspended" ? "Reveals, exports, purchases and invitations are allowed again once the workspace is also reactivated." : "Reveals, exports, purchases and invitations work again straight away."} />
      )}
    </div>
  );
}

// ---------- members, invitations and ownership ----------

export type ManagedMember = { user_id: string; name: string; email: string; role: Role; joined_at: string; last_active: string | null };
export type ManagedInvitation = { id: string; email: string; role: Role | null; status: string; created_at: string; expires_at: string };

type MemberAction = { kind: "role" | "remove" | "transfer"; member: ManagedMember };

export function MembersManager({ workspaceId, members, editable }: { workspaceId: string; members: ManagedMember[]; editable: boolean }) {
  const [action, setAction] = useState<MemberAction | null>(null);
  const [nextRole, setNextRole] = useState<"admin" | "member">("member");
  const owners = members.filter((m) => m.role === "owner");
  const close = () => setAction(null);
  return (
    <>
      <DataTable
        caption="Members"
        rows={members}
        rowKey={(r) => r.user_id}
        empty={{ title: "No members" }}
        columns={[
          {
            key: "name",
            header: "Member",
            sortValue: (r) => (r.name || r.email).toLowerCase(),
            render: (r) => (
              <span className="block">
                <Link href={`/admin/customers/${r.user_id}`} className={linkClass}>
                  {r.name || "No name yet"}
                </Link>
                <span className="block text-xs text-muted">{r.email}</span>
              </span>
            ),
          },
          { key: "role", header: "Role", sortValue: (r) => r.role, render: (r) => ROLE_LABELS[r.role] },
          { key: "status", header: "Membership", render: () => <StatusBadge tone="ok">Active</StatusBadge> },
          { key: "joined", header: "Joined", sortValue: (r) => r.joined_at, render: (r) => formatUaeTime(r.joined_at) },
          { key: "last", header: "Last active", sortValue: (r) => r.last_active ?? "", render: (r) => (r.last_active ? formatUaeTime(r.last_active) : "None recorded") },
          ...(editable
            ? [
                {
                  key: "actions",
                  header: "Actions",
                  align: "right" as const,
                  render: (r: ManagedMember) => (
                    <span className="flex justify-end gap-1.5">
                      {r.role === "owner" ? (
                        owners.length === 1 &&
                        members.length > 1 && (
                          <Button size="sm" variant="secondary" aria-label={`Transfer ownership from ${r.name || r.email}`} onClick={() => setAction({ kind: "transfer", member: r })}>
                            Transfer ownership
                          </Button>
                        )
                      ) : (
                        <>
                          <Button size="sm" variant="secondary" aria-label={`Change role of ${r.name || r.email}`} onClick={() => (setNextRole(r.role === "admin" ? "member" : "admin"), setAction({ kind: "role", member: r }))}>
                            Change role
                          </Button>
                          <Button size="sm" variant="secondary" aria-label={`Remove ${r.name || r.email}`} onClick={() => setAction({ kind: "remove", member: r })}>
                            Remove
                          </Button>
                        </>
                      )}
                    </span>
                  ),
                },
              ]
            : []),
        ]}
      />
      {action?.kind === "role" && (
        <ReasonedAction workspaceId={workspaceId} title={`Change the role of ${action.member.name || action.member.email}?`} confirmLabel="Change role" success="Role changed" onClose={close}
          body={`Now ${ROLE_LABELS[action.member.role].toLowerCase()}. Owners change only by transferring ownership.`}
          extraValid={nextRole !== action.member.role}
          build={(r) => ({ op: "change_role", userId: action.member.user_id, role: nextRole, reason: r })}>
          <Field label="New role">
            <Select value={nextRole} onChange={(e) => setNextRole(e.target.value as "admin" | "member")}>
              <option value="admin">Admin</option>
              <option value="member">Member</option>
            </Select>
          </Field>
        </ReasonedAction>
      )}
      {action?.kind === "remove" && (
        <ReasonedAction workspaceId={workspaceId} tone="danger" title={`Remove ${action.member.name || action.member.email}?`} confirmLabel="Remove member" success="Member removed" onClose={close}
          body="They lose access to this workspace straight away. Their past activity, lists and exports stay with the workspace."
          build={(r) => ({ op: "remove_member", userId: action.member.user_id, reason: r })} />
      )}
      {action?.kind === "transfer" && <TransferDialog workspaceId={workspaceId} from={action.member} members={members.filter((m) => m.user_id !== action.member.user_id)} onClose={close} />}
    </>
  );
}

function TransferDialog({ workspaceId, from, members, onClose }: { workspaceId: string; from: ManagedMember; members: ManagedMember[]; onClose: () => void }) {
  const [to, setTo] = useState("");
  const target = members.find((m) => m.user_id === to);
  return (
    <ReasonedAction workspaceId={workspaceId} tone="danger" title="Transfer ownership?" confirmLabel="Transfer ownership" success="Ownership transferred" onClose={onClose}
      body={`${from.name || from.email} becomes an admin. The new owner must already be a member.`}
      extraValid={Boolean(target)}
      build={(r) => ({ op: "transfer_ownership", fromUserId: from.user_id, toUserId: to, reason: r })}>
      <Field label="New owner">
        <Select value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="">Choose a member…</option>
          {members.map((m) => (
            <option key={m.user_id} value={m.user_id}>
              {(m.name || m.email) + ` (${ROLE_LABELS[m.role]})`}
            </option>
          ))}
        </Select>
      </Field>
    </ReasonedAction>
  );
}

export function InvitationsManager({ workspaceId, rows, editable }: { workspaceId: string; rows: ManagedInvitation[]; editable: boolean }) {
  const [revoke, setRevoke] = useState<ManagedInvitation | null>(null);
  const tone = (s: string) => (s === "pending" ? "warn" : s === "accepted" ? "ok" : "neutral");
  return (
    <>
      <DataTable
        caption="Invitations"
        rows={rows}
        rowKey={(r) => r.id}
        empty={{ title: "No invitations" }}
        columns={[
          { key: "email", header: "Email", sortValue: (r) => r.email, render: (r) => r.email },
          { key: "role", header: "Role", render: (r) => (r.role ? ROLE_LABELS[r.role] : "—") },
          { key: "status", header: "Status", render: (r) => <StatusBadge tone={tone(r.status)}>{r.status.charAt(0).toUpperCase() + r.status.slice(1)}</StatusBadge> },
          { key: "sent", header: "Sent", sortValue: (r) => r.created_at, render: (r) => formatUaeTime(r.created_at) },
          { key: "expires", header: "Expires", sortValue: (r) => r.expires_at, render: (r) => formatUaeTime(r.expires_at) },
          ...(editable
            ? [
                {
                  key: "actions",
                  header: "Actions",
                  align: "right" as const,
                  render: (r: ManagedInvitation) =>
                    r.status === "pending" ? (
                      <Button size="sm" variant="secondary" aria-label={`Revoke the invitation to ${r.email}`} onClick={() => setRevoke(r)}>
                        Revoke
                      </Button>
                    ) : null,
                },
              ]
            : []),
        ]}
      />
      {revoke && (
        <ReasonedAction workspaceId={workspaceId} tone="danger" title={`Revoke the invitation to ${revoke.email}?`} confirmLabel="Revoke invitation" success="Invitation revoked" onClose={() => setRevoke(null)}
          body="The link stops working straight away."
          build={(r) => ({ op: "revoke_invitation", invitationId: revoke.id, reason: r })} />
      )}
    </>
  );
}

// ---------- workspace monthly spending cap ----------

export function CapPanel({ workspaceId, cap, editable }: { workspaceId: string; cap: WorkspaceCap; editable: boolean }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(cap.limit === null ? "" : String(cap.limit));
  const valid = value === "" || /^\d{1,9}$/.test(value);
  const pct = cap.limit ? Math.min(100, Math.round((cap.used / cap.limit) * 100)) : 0;
  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-3 gap-3 text-sm">
        <div>
          <dt className="text-muted">Monthly limit</dt>
          <dd className="text-lg font-semibold tabular-nums">{cap.limit === null ? "None" : n(cap.limit)}</dd>
        </div>
        <div>
          <dt className="text-muted">Used in {cap.month}</dt>
          <dd className="text-lg font-semibold tabular-nums">{n(cap.used)}</dd>
        </div>
        <div>
          <dt className="text-muted">Remaining</dt>
          <dd className="text-lg font-semibold tabular-nums">{cap.remaining === null ? "No limit" : n(cap.remaining)}</dd>
        </div>
      </dl>
      {cap.limit !== null && (
        <div role="meter" aria-label="Monthly limit used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-1.5 overflow-hidden rounded-full bg-line">
          <span className="block h-full bg-brand-green" style={{ width: `${pct}%` }} />
        </div>
      )}
      <p className="text-xs text-muted">
        Counts credits members charge or currently reserve in this UAE calendar month (Asia/Dubai). Released, unused and refunded credits are given back; admin grants and deductions don&rsquo;t count. Members&rsquo; own monthly limits apply as well.
        {cap.updatedAt ? ` Last changed ${formatUaeTime(cap.updatedAt)} by ${(cap.updatedBy ?? "").replace(/^admin:/, "")}.` : ""}
      </p>
      {editable && (
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Change monthly limit
        </Button>
      )}
      {open && (
        <ReasonedAction workspaceId={workspaceId} title="Change the workspace's monthly limit?" confirmLabel="Save limit" success="Monthly limit saved" onClose={() => setOpen(false)}
          body="Applies to new charges straight away. Credits already spent or reserved are never taken back."
          extraValid={valid}
          build={(r) => ({ op: "set_cap", monthlyLimit: value === "" ? null : Number(value), reason: r })}>
          <Field label="Credits per month" hint="Leave empty for no limit. 0 stops all member spending.">
            <Input inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 9))} />
          </Field>
        </ReasonedAction>
      )}
    </div>
  );
}

// ---------- activity timeline ----------

const TIMELINE_LABELS: Record<string, string> = {
  "workspace.created": "Workspace created",
  "workspace.updated": "Workspace details updated",
  "workspace.suspended": "Workspace suspended",
  "workspace.reactivated": "Workspace reactivated",
  "workspace.restricted": "Workspace restricted",
  "workspace.restriction_lifted": "Restriction lifted",
  "workspace.deleted": "Workspace deleted",
  "invitation.created": "Member invited",
  "invitation.resent": "Invitation resent",
  "invitation.revoked": "Invitation revoked",
  "invitation.accepted": "Invitation accepted",
  "member.role_changed": "Role changed",
  "member.removed": "Member removed",
  "member.left": "Member left",
  "ownership.transferred": "Ownership transferred",
  "credits.member_limit_changed": "Member spending limit changed",
  "credits.member_spending_paused": "Member spending paused",
  "credits.member_spending_resumed": "Member spending resumed",
  "credits.owner_limit_changed": "Owner's monthly limit changed",
  "credits.owner_limit_removed": "Owner's monthly limit removed",
  "credits.workspace_limit_changed": "Workspace monthly limit changed",
  "workspace.member_role_changed": "Role changed (admin)",
  "workspace.member_removed": "Member removed (admin)",
  "workspace.invitation_revoked": "Invitation revoked (admin)",
  "workspace.ownership_transferred": "Ownership transferred (admin)",
  "integration.mcp_connected": "AI assistant connected (MCP)",
  "integration.mcp_disconnected": "AI assistant disconnected (MCP)",
  "credits.granted": "Credits granted (admin)",
  "credits.deducted": "Credits deducted (admin)",
  "credits.refunded": "Credits refunded (admin)",
  "credits.lot_revoked": "Credit allocation revoked",
  "credits.chargeback": "Chargeback recorded",
  "credits.taken_back": "Credits taken back (billing review)",
  "credits.spending_blocked": "Spending paused",
  "credits.spending_unblocked": "Spending reinstated",
  "billing.dispute_blocked": "Spending paused: payment dispute",
  "credits.trial_override": "Trial granted by admin",
};
const DETAIL_KEYS = ["reason", "from", "to", "role", "credits", "amount", "userId", "toUserId", "fromUserId"];

export function Timeline({ items }: { items: TimelineItem[] }) {
  if (!items.length) return <p className="px-4 py-6 text-sm text-muted">No activity recorded yet.</p>;
  return (
    <ol className="divide-y divide-line">
      {items.map((i, k) => {
        const detail = i.detail ? DETAIL_KEYS.filter((d) => i.detail![d] !== undefined && i.detail![d] !== null).map((d) => `${d}: ${String(i.detail![d])}`) : [];
        return (
          <li key={`${i.at}-${k}`} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[11rem_1fr]">
            <time dateTime={i.at} className="text-muted tabular-nums">
              {formatUaeTime(i.at)}
            </time>
            <span>
              <span className="font-medium">{TIMELINE_LABELS[i.action] ?? i.action}</span>
              <span className="ms-2 text-xs text-muted">{i.source === "admin" ? `Admin: ${i.who}` : i.who}</span>
              {detail.length > 0 && <span className="block break-words text-xs text-muted">{detail.join(" · ")}</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
