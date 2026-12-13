"use client";

// Client parts of Admin → Customers and Workspaces. Server pages load data (after getAdminAccess)
// and pass plain objects in. Every change goes through an /api/admin route that checks access again.

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ConfirmDialog, DataTable, Field, Input, Notice, Panel, StatusBadge, Textarea } from "@/components/ui";
import { STATUS_TONE } from "./status-tones";
import { formatUaeTime } from "@/lib/format";
import type { CustomerListRow, EventRow, NoteRow, WorkspaceListRow } from "@/lib/workspaces/admin";
import type { WorkspaceLimits } from "@/lib/workspaces/limits";
import { ROLE_LABELS, type Role } from "@/lib/workspaces/model";

const linkClass = "font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";

const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

async function adminCall(url: string, method: string, body: unknown): Promise<string | null> {
  try {
    const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) return null;
    const d = (await res.json().catch(() => ({}))) as { error?: string };
    return d.error ?? "Something went wrong. Try again.";
  } catch {
    return "Couldn't reach the server. Try again.";
  }
}

export function CustomersTable({ rows }: { rows: CustomerListRow[] }) {
  return (
    <DataTable
      caption="Customer accounts"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No customers found", body: "Customer accounts appear here after someone signs in for the first time." }}
      columns={[
        {
          key: "name",
          header: "Customer",
          sortValue: (r) => (r.name || r.email).toLowerCase(),
          render: (r) => (
            <span className="block">
              <Link href={`/admin/customers/${r.id}`} className={linkClass}>
                {r.name || "No name yet"}
              </Link>
              <span className="block text-xs text-muted">{r.email}</span>
            </span>
          ),
        },
        { key: "verified", header: "Email", render: (r) => <StatusBadge tone={r.emailVerified ? "ok" : "warn"}>{r.emailVerified ? "Verified" : "Not verified"}</StatusBadge> },
        { key: "ws", header: "Workspaces", align: "right", sortValue: (r) => r.workspaces, render: (r) => r.workspaces },
        { key: "access", header: "Beta access", render: (r) => (r.platformAccess ? "On access list" : "—") },
        { key: "created", header: "Signed up", sortValue: (r) => r.createdAt, render: (r) => formatUaeTime(r.createdAt) },
        { key: "last", header: "Last active", sortValue: (r) => r.lastActive ?? "", render: (r) => formatUaeTime(r.lastActive) },
      ]}
    />
  );
}

export function WorkspacesTable({ rows }: { rows: WorkspaceListRow[] }) {
  return (
    <DataTable
      caption="Customer workspaces"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No workspaces found", body: "Workspaces appear here when customers create them during onboarding." }}
      columns={[
        {
          key: "name",
          header: "Workspace",
          sortValue: (r) => r.name.toLowerCase(),
          render: (r) => (
            <span className="block">
              <Link href={`/admin/workspaces/${r.id}`} className={linkClass}>
                {r.name}
              </Link>
              <span className="block text-xs text-muted">{r.owner_email ?? "No owner"}</span>
            </span>
          ),
        },
        { key: "status", header: "Status", sortValue: (r) => r.status, render: (r) => <StatusBadge tone={STATUS_TONE[r.status]}>{label(r.status)}</StatusBadge> },
        { key: "members", header: "Members", align: "right", sortValue: (r) => r.members, render: (r) => r.members },
        { key: "pending", header: "Pending invites", align: "right", sortValue: (r) => r.pending, render: (r) => r.pending },
        { key: "created", header: "Created", sortValue: (r) => r.created_at, render: (r) => formatUaeTime(r.created_at) },
      ]}
    />
  );
}

export type MemberLite = { user_id: string; name: string; email: string; role: Role; joined_at: string };
export function MembersTable({ rows }: { rows: MemberLite[] }) {
  return (
    <DataTable
      caption="Members"
      rows={rows}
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
        { key: "role", header: "Role", render: (r) => ROLE_LABELS[r.role] },
        { key: "joined", header: "Joined", sortValue: (r) => r.joined_at, render: (r) => formatUaeTime(r.joined_at) },
      ]}
    />
  );
}

export type InvitationLite = { id: string; email: string; role?: Role | null; status: string; created_at: string; expires_at: string; workspace_name?: string | null; kind?: string };
export function InvitationsTable({ rows, showWorkspace = false }: { rows: InvitationLite[]; showWorkspace?: boolean }) {
  return (
    <DataTable
      caption="Invitations"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No invitations" }}
      columns={[
        showWorkspace
          ? { key: "ws", header: "For", render: (r) => (r.kind === "platform" ? "Private beta" : (r.workspace_name ?? "—")) }
          : { key: "email", header: "Email", sortValue: (r) => r.email, render: (r) => r.email },
        { key: "role", header: "Role", render: (r) => (r.role ? ROLE_LABELS[r.role] : "—") },
        { key: "status", header: "Status", render: (r) => <StatusBadge tone={STATUS_TONE[r.status] ?? "neutral"}>{label(r.status)}</StatusBadge> },
        { key: "sent", header: "Sent", sortValue: (r) => r.created_at, render: (r) => formatUaeTime(r.created_at) },
        { key: "expires", header: "Expires", sortValue: (r) => r.expires_at, render: (r) => formatUaeTime(r.expires_at) },
      ]}
    />
  );
}

const EVENT_LABELS: Record<string, string> = {
  "workspace.created": "Created the workspace",
  "workspace.updated": "Updated workspace details",
  "workspace.deleted": "Deleted the workspace",
  "workspace.suspended": "Workspace suspended by UAEGTM",
  "workspace.reactivated": "Workspace reactivated by UAEGTM",
  "invitation.created": "Invited",
  "invitation.resent": "Resent an invitation to",
  "invitation.revoked": "Revoked the invitation to",
  "invitation.accepted": "Accepted an invitation",
  "member.role_changed": "Changed a member's role",
  "member.removed": "Removed a member",
  "member.left": "Left the workspace",
  "ownership.transferred": "Transferred ownership",
};

export function ActivityTable({ rows, showWorkspace = false }: { rows: EventRow[]; showWorkspace?: boolean }) {
  return (
    <DataTable
      caption="Activity"
      rows={rows}
      rowKey={(r) => r.id}
      empty={{ title: "No activity yet" }}
      columns={[
        { key: "at", header: "When", sortValue: (r) => r.created_at, render: (r) => formatUaeTime(r.created_at) },
        ...(showWorkspace ? [{ key: "ws", header: "Workspace", render: (r: EventRow) => r.workspace_name }] : [{ key: "who", header: "Who", render: (r: EventRow) => r.actor_email ?? "UAEGTM" }]),
        { key: "what", header: "What", render: (r) => `${EVENT_LABELS[r.action] ?? r.action}${r.target && r.target.includes("@") ? ` ${r.target}` : ""}` },
      ]}
    />
  );
}

export function NotesPanel({ targetType, targetId, notes }: { targetType: "customer" | "workspace"; targetId: string; notes: NoteRow[] }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return setError("Write a note first.");
    setBusy(true);
    const err = await adminCall("/api/admin/notes", "POST", { targetType, targetId, body });
    setBusy(false);
    setError(err);
    if (!err) {
      setBody("");
      router.refresh();
    }
  }
  return (
    <Panel title="Internal notes" description="Only UAEGTM admins see these. The audit log records that a note was added, not its text.">
      <form onSubmit={add} noValidate className="space-y-3 border-b border-line p-4">
        <Field label="Add a note" error={error}>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={3} />
        </Field>
        <Button type="submit" size="sm" busy={busy}>
          Add note
        </Button>
      </form>
      {notes.length ? (
        <ul className="divide-y divide-line">
          {notes.map((n) => (
            <li key={n.id} className="px-4 py-3 text-sm">
              <p className="whitespace-pre-wrap">{n.body}</p>
              <p className="mt-1 text-xs text-muted">
                {n.author} · {formatUaeTime(n.created_at)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 py-4 text-sm text-muted">No notes yet.</p>
      )}
    </Panel>
  );
}

export function WorkspaceStatusControl({ id, name, status, reason, changed }: { id: string; name: string; status: string; reason: string | null; changed: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const suspending = status === "active";
  async function confirm() {
    setBusy(true);
    const err = await adminCall(`/api/admin/workspaces/${id}/status`, "POST", { status: suspending ? "suspended" : "active", reason: why });
    setBusy(false);
    setError(err);
    if (!err) {
      setOpen(false);
      setWhy("");
      router.refresh();
    }
  }
  if (status === "deleted") return <Notice tone="info" title="Deleted by its owner">Members have no access. {changed}</Notice>;
  return (
    <div className="space-y-3">
      {status === "suspended" && (
        <Notice tone="warn" title="Suspended">
          Nobody can use this workspace. Reason: {reason ?? "—"}. {changed}
        </Notice>
      )}
      <Button variant={suspending ? "danger" : "primary"} onClick={() => (setError(null), setOpen(true))}>
        {suspending ? "Suspend workspace" : "Reactivate workspace"}
      </Button>
      <ConfirmDialog
        open={open}
        title={suspending ? `Suspend ${name}?` : `Reactivate ${name}?`}
        confirmLabel={suspending ? "Suspend workspace" : "Reactivate workspace"}
        tone={suspending ? "danger" : "primary"}
        busy={busy}
        confirmDisabled={suspending && why.trim().length < 3}
        onCancel={() => setOpen(false)}
        onConfirm={confirm}
      >
        <span className="block space-y-3">
          <span className="block">
            {suspending
              ? "Every member loses access straight away, on every page and API, and pending invitations stop letting people in. Nothing is deleted."
              : "Members get access again straight away."}
          </span>
          {suspending && (
            <Field label="Reason (internal)" hint="Never shown to the customer.">
              <Input value={why} onChange={(e) => setWhy(e.target.value)} maxLength={500} />
            </Field>
          )}
          {error && <span className="block font-medium text-danger">{error}</span>}
        </span>
      </ConfirmDialog>
    </div>
  );
}

const LIMIT_LABELS: Record<keyof WorkspaceLimits, [string, string]> = {
  workspacesPerPerson: ["Workspaces per person", "Including ones they were invited to."],
  workspacesCreatedPerDayPerPerson: ["New workspaces per person per day", "Stops scripted sign-ups creating many workspaces."],
  membersPerWorkspace: ["Members per workspace", "Members plus pending invitations. Technical cap, not a paid seat limit."],
  pendingInvitationsPerWorkspace: ["Pending invitations per workspace", ""],
  invitationsPerHourPerWorkspace: ["Invitations per workspace per hour", "Limits invitation email abuse."],
  resendCooldownSeconds: ["Wait before resending an invitation (seconds)", ""],
};

export function LimitsForm({ initial }: { initial: WorkspaceLimits }) {
  const router = useRouter();
  const [v, setV] = useState<Record<string, string>>(Object.fromEntries(Object.entries(initial).map(([k, n]) => [k, String(n)])));
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const body = Object.fromEntries(Object.entries(v).map(([k, s]) => [k, Number(s)]));
    const err = await adminCall("/api/admin/workspace-limits", "PUT", body);
    setBusy(false);
    setMsg(err ? { tone: "error", text: err } : { tone: "success", text: "Limits saved. They apply to the next request." });
    if (!err) router.refresh();
  }
  return (
    <form onSubmit={save} noValidate className="space-y-4 p-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {(Object.keys(LIMIT_LABELS) as (keyof WorkspaceLimits)[]).map((k) => (
          <Field key={k} label={LIMIT_LABELS[k][0]} hint={LIMIT_LABELS[k][1] || undefined}>
            <Input type="number" min={0} inputMode="numeric" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
          </Field>
        ))}
      </div>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <Button type="submit" variant="primary" busy={busy}>
        Save limits
      </Button>
    </form>
  );
}

export type BetaInvite = { id: string; email: string; status: string; invited_by: string; created_at: string; expires_at: string };
export function BetaInvitations({ rows }: { rows: BetaInvite[] }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setMsg({ tone: "error", text: "Enter an email address like name@company.ae." });
    setBusy("send");
    const err = await adminCall("/api/admin/invitations", "POST", { email: email.trim() });
    setBusy(null);
    setMsg(err ? { tone: "error", text: err } : { tone: "success", text: `Beta invitation sent to ${email.trim()}.` });
    if (!err) {
      setEmail("");
      router.refresh();
    }
  }
  async function revoke(id: string) {
    setBusy(id);
    const err = await adminCall("/api/admin/invitations", "DELETE", { id });
    setBusy(null);
    setMsg(err ? { tone: "error", text: err } : { tone: "success", text: "Invitation revoked." });
    if (!err) router.refresh();
  }
  return (
    <Panel title="Beta invitations" description="Emails a link that works once, for 7 days, for that address only. Accepting adds the address to the access list above. Launch controls still apply: an invitation never opens sign-in while it's switched off.">
      <form onSubmit={send} noValidate className="flex flex-wrap items-start gap-3 border-b border-line p-4">
        <Field label="Email to invite" className="min-w-64 flex-1">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.ae" autoComplete="off" />
        </Field>
        <Button type="submit" variant="primary" busy={busy === "send"} className="mt-6">
          Send beta invitation
        </Button>
      </form>
      {msg && <Notice tone={msg.tone} className="m-4">{msg.text}</Notice>}
      <DataTable
        caption="Beta invitations"
        rows={rows}
        rowKey={(r) => r.id}
        empty={{ title: "No beta invitations yet" }}
        columns={[
          { key: "email", header: "Email", sortValue: (r) => r.email, render: (r) => r.email },
          { key: "status", header: "Status", render: (r) => <StatusBadge tone={STATUS_TONE[r.status] ?? "neutral"}>{label(r.status)}</StatusBadge> },
          { key: "by", header: "Sent by", render: (r) => r.invited_by.replace(/^admin:/, "") },
          { key: "sent", header: "Sent", sortValue: (r) => r.created_at, render: (r) => formatUaeTime(r.created_at) },
          {
            key: "actions",
            header: "Actions",
            align: "right",
            render: (r) =>
              r.status === "pending" && r.expires_at > new Date().toISOString() ? (
                <Button size="sm" variant="quiet" busy={busy === r.id} onClick={() => revoke(r.id)}>
                  Revoke
                </Button>
              ) : null,
          },
        ]}
      />
    </Panel>
  );
}
