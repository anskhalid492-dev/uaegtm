"use client";

import { MailOpen, ShieldCheck, UserPlus, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, ConfirmDialog, DataTable, Field, Input, Notice, Select, StatusBadge, useToast, type Column } from "@/components/ui";
import { SettingsPanel as Panel } from "@/components/settings/kit";
import { ROLE_LABELS, type Role } from "@/lib/workspaces/model";

export type TeamMember = { userId: string; name: string; email: string; role: Role; joinedAt: string; lastActiveAt: string | null; isMe: boolean; roleOptions: Role[]; canRemove: boolean };
export type TeamInvitation = { id: string; email: string; role: Role; sentAt: string; expiresAt: string; canManage: boolean };

const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dubai" });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Pending =
  | { kind: "remove"; member: TeamMember }
  | { kind: "transfer"; member: TeamMember }
  | { kind: "leave" }
  | { kind: "revoke"; invitation: TeamInvitation }
  | null;

export function TeamManager(p: {
  workspaceId: string;
  workspaceName: string;
  myRole: Role;
  members: TeamMember[];
  invitations: TeamInvitation[];
  canInvite: boolean;
  inviteRoles: Role[];
  canTransfer: boolean;
  canLeave: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [notice, setNotice] = useState<{ tone: "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>(p.inviteRoles.includes("member") ? "member" : p.inviteRoles[0] ?? "member");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [confirmTransfer, setConfirmTransfer] = useState(false);

  async function run(key: string, body: Record<string, unknown>, success: string, after?: () => void) {
    setBusy(key);
    setNotice(null);
    const r = await act({ workspaceId: p.workspaceId, ...body });
    setBusy(null);
    setPending(null);
    if (!r.ok) return setNotice({ tone: "error", text: r.error });
    toast({ title: success });
    after?.();
    router.refresh();
  }

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    if (!EMAIL.test(email.trim())) return setEmailError("Enter an email address like name@company.ae.");
    setEmailError(null);
    await run("invite", { action: "invite", email: email.trim(), role }, `Invitation sent to ${email.trim()}.`, () => setEmail(""));
  }

  const memberCols: Column<TeamMember>[] = [
    {
      key: "name",
      header: "Name",
      sortValue: (m) => m.name || m.email,
      render: (m) => (
        <span className="block min-w-0">
          <span className="block truncate font-medium">
            {m.name || "No name yet"}
            {m.isMe && <span className="font-normal text-muted"> (you)</span>}
          </span>
          <span className="block truncate text-xs text-muted">{m.email}</span>
        </span>
      ),
    },
    {
      key: "role",
      header: "Role",
      sortValue: (m) => ["owner", "admin", "member"].indexOf(m.role),
      render: (m) =>
        m.roleOptions.length ? (
          <label className="flex items-center gap-2">
            <span className="sr-only">Role for {m.name || m.email}</span>
            <select
              className="h-8 rounded border border-line-strong bg-white px-2 text-sm"
              value={m.role}
              disabled={busy !== null}
              onChange={(e) => run(`role-${m.userId}`, { action: "change_role", userId: m.userId, role: e.target.value }, `${m.name || m.email} is now ${ROLE_LABELS[e.target.value as Role].toLowerCase()}.`)}
            >
              <option value={m.role}>{ROLE_LABELS[m.role]}</option>
              {m.roleOptions.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </label>
        ) : (
          ROLE_LABELS[m.role]
        ),
    },
    { key: "status", header: "Status", render: () => <StatusBadge tone="ok">Active</StatusBadge> },
    { key: "joined", header: "Joined", sortValue: (m) => m.joinedAt, render: (m) => date(m.joinedAt) },
    { key: "seen", header: "Last active", sortValue: (m) => m.lastActiveAt ?? "", render: (m) => (m.lastActiveAt ? date(m.lastActiveAt) : <span className="text-muted">—</span>) },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (m) => (
        <span className="flex justify-end gap-1">
          {p.canTransfer && !m.isMe && (
            <Button size="sm" variant="quiet" onClick={() => (setConfirmTransfer(false), setPending({ kind: "transfer", member: m }))}>
              Make owner
            </Button>
          )}
          {m.canRemove && (
            <Button size="sm" variant="quiet" onClick={() => setPending({ kind: "remove", member: m })}>
              Remove
            </Button>
          )}
          {m.isMe && p.canLeave && (
            <Button size="sm" variant="quiet" onClick={() => setPending({ kind: "leave" })}>
              Leave
            </Button>
          )}
        </span>
      ),
    },
  ];

  const inviteCols: Column<TeamInvitation>[] = [
    { key: "email", header: "Email", sortValue: (i) => i.email, render: (i) => <span className="font-medium">{i.email}</span> },
    { key: "role", header: "Role", render: (i) => ROLE_LABELS[i.role] },
    { key: "status", header: "Status", render: () => <StatusBadge tone="warn">Invited</StatusBadge> },
    { key: "sent", header: "Sent", sortValue: (i) => i.sentAt, render: (i) => date(i.sentAt) },
    { key: "expires", header: "Expires", sortValue: (i) => i.expiresAt, render: (i) => date(i.expiresAt) },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (i) =>
        i.canManage && (
          <span className="flex justify-end gap-1">
            <Button size="sm" variant="quiet" busy={busy === `resend-${i.id}`} disabled={busy !== null} onClick={() => run(`resend-${i.id}`, { action: "resend_invitation", invitationId: i.id }, `Invitation sent again to ${i.email}. The earlier link no longer works.`)}>
              Resend
            </Button>
            <Button size="sm" variant="quiet" onClick={() => setPending({ kind: "revoke", invitation: i })}>
              Revoke
            </Button>
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {notice && (
        <Notice tone="error" className="max-w-3xl">
          {notice.text}
        </Notice>
      )}

      {p.canInvite && (
        <Panel icon={UserPlus} title="Invite people" description="They get an email with a link that works once, for 7 days, and only for that address.">
          <form onSubmit={invite} noValidate className="flex flex-wrap items-start gap-3">
            <Field label="Email" error={emailError} className="min-w-64 flex-1">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.ae" autoComplete="off" maxLength={254} />
            </Field>
            <Field label="Role" className="w-40">
              <Select value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {p.inviteRoles.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </Select>
            </Field>
            <Button type="submit" variant="primary" busy={busy === "invite"} disabled={busy !== null && busy !== "invite"} className="mt-6">
              Send invitation
            </Button>
          </form>
        </Panel>
      )}

      <Panel icon={UsersRound} title={`Members (${p.members.length})`}>
        <DataTable caption={`Members of ${p.workspaceName}`} columns={memberCols} rows={p.members} rowKey={(m) => m.userId} empty={{ title: "No members" }} />
      </Panel>

      <Panel icon={MailOpen} title={`Pending invitations (${p.invitations.length})`}>
        <DataTable
          caption={`Pending invitations to ${p.workspaceName}`}
          columns={inviteCols}
          rows={p.invitations}
          rowKey={(i) => i.id}
          empty={{ title: "No pending invitations", body: p.canInvite ? "Invite colleagues above. Invitations you send appear here until they're accepted." : undefined }}
        />
      </Panel>

      <Panel icon={ShieldCheck} title="What each role can do">
        <ul className="grid gap-3 text-sm sm:grid-cols-3">
          <li>
            <p className="font-medium">Owner</p>
            <p className="text-muted">Everything an admin can do, plus deleting the workspace and handing ownership to someone else.</p>
          </li>
          <li>
            <p className="font-medium">Admin</p>
            <p className="text-muted">Invites and removes people, changes roles below owner, edits workspace details, manages shared lists and sees everyone&apos;s credit use.</p>
          </li>
          <li>
            <p className="font-medium">Member</p>
            <p className="text-muted">Searches, builds lists, unlocks contact details and exports, and sees the shared balance and their own credit use.</p>
          </li>
        </ul>
      </Panel>

      <ConfirmDialog
        open={pending?.kind === "remove"}
        title={pending?.kind === "remove" ? `Remove ${pending.member.name || pending.member.email}?` : ""}
        confirmLabel="Remove member"
        busy={busy === "remove"}
        onCancel={() => setPending(null)}
        onConfirm={() => pending?.kind === "remove" && run("remove", { action: "remove_member", userId: pending.member.userId }, `${pending.member.name || pending.member.email} no longer has access.`)}
      >
        They lose access to {p.workspaceName} immediately. You can invite them again later.
      </ConfirmDialog>

      <ConfirmDialog
        open={pending?.kind === "leave"}
        title={`Leave ${p.workspaceName}?`}
        confirmLabel="Leave workspace"
        busy={busy === "leave"}
        onCancel={() => setPending(null)}
        onConfirm={() =>
          run("leave", { action: "leave_workspace" }, "You left the workspace.", () => {
            router.replace("/app");
          })
        }
      >
        You lose access immediately. To come back, someone will need to invite you again.
      </ConfirmDialog>

      <ConfirmDialog
        open={pending?.kind === "revoke"}
        title={pending?.kind === "revoke" ? `Revoke the invitation to ${pending.invitation.email}?` : ""}
        confirmLabel="Revoke invitation"
        busy={busy === "revoke"}
        onCancel={() => setPending(null)}
        onConfirm={() => pending?.kind === "revoke" && run("revoke", { action: "revoke_invitation", invitationId: pending.invitation.id }, `Invitation to ${pending.invitation.email} revoked.`)}
      >
        The link in their email stops working straight away.
      </ConfirmDialog>

      <ConfirmDialog
        open={pending?.kind === "transfer"}
        title={pending?.kind === "transfer" ? `Make ${pending.member.name || pending.member.email} the owner?` : ""}
        confirmLabel="Transfer ownership"
        busy={busy === "transfer"}
        confirmDisabled={!confirmTransfer}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          if (pending?.kind !== "transfer" || !confirmTransfer) return;
          run("transfer", { action: "transfer_ownership", userId: pending.member.userId, confirm: true }, `${pending.member.name || pending.member.email} is now the owner. You're an admin.`);
        }}
      >
        <span className="block space-y-3">
          <span className="block">They get full control of {p.workspaceName}, including deleting it. You become an admin. For your security this needs a sign-in from the last 10 minutes.</span>
          <label className="flex items-start gap-2 text-ink">
            <input type="checkbox" checked={confirmTransfer} onChange={(e) => setConfirmTransfer(e.target.checked)} className="mt-0.5 accent-brand-green" />I understand I&apos;ll no longer be the owner.
          </label>
        </span>
      </ConfirmDialog>
    </div>
  );
}
