"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, Credits, Input, StatusBadge, useToast } from "@/components/ui";
import { ROLE_LABELS, type Role } from "@/lib/workspaces/model";

type Row = { userId: string; name: string; email: string; role: string; spendingEnabled: boolean; monthlyLimit: number | null; usedThisMonth: number };

export function MemberLimits({ workspaceId, rows, canManage, selfId }: { workspaceId: string; rows: Row[]; canManage: boolean; selfId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [edit, setEdit] = useState<{ userId: string; enabled: boolean; limit: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function save() {
    if (!edit) return;
    setBusy(true);
    setError(null);
    const r = await act({ action: "credits.set_member_limit", workspaceId, userId: edit.userId, spendingEnabled: edit.enabled, monthlyLimit: edit.limit.trim() === "" ? null : edit.limit.trim() });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setEdit(null);
    toast({ title: "Spending limit saved" });
    router.refresh();
  }
  return (
    <div tabIndex={0} role="region" aria-label="Member spending limits (scrolls sideways)" className="relative overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Member spending limits</caption>
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th className="py-2 pr-3 font-medium">Member</th>
            <th className="py-2 pr-3 font-medium">Role</th>
            <th className="py-2 pr-3 font-medium">Spending</th>
            <th className="py-2 pr-3 text-right font-medium">Monthly limit</th>
            <th className="py-2 pr-3 text-right font-medium">Used this month</th>
            {canManage && <th className="py-2 font-medium"><span className="sr-only">Actions</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const editing = edit?.userId === r.userId;
            return (
              <tr key={r.userId} className="border-b border-line align-middle last:border-0">
                <td className="py-2.5 pr-3">
                  <span className="block font-medium">{r.name || r.email}{r.userId === selfId && <span className="font-normal text-muted"> (you)</span>}</span>
                  <span className="block text-xs text-muted">{r.email}</span>
                </td>
                <td className="py-2.5 pr-3">{ROLE_LABELS[r.role as Role] ?? r.role}</td>
                <td className="py-2.5 pr-3">
                  {editing ? (
                    <label className="inline-flex items-center gap-2">
                      <input type="checkbox" className="h-4 w-4 accent-[#00843D]" checked={edit.enabled} onChange={(e) => setEdit({ ...edit, enabled: e.target.checked })} />
                      Can spend
                    </label>
                  ) : (
                    <StatusBadge tone={r.spendingEnabled ? "ok" : "neutral"}>{r.spendingEnabled ? "Allowed" : "Off"}</StatusBadge>
                  )}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums">
                  {editing ? (
                    <Input aria-label={`Monthly limit for ${r.name || r.email}`} inputMode="numeric" placeholder="No limit" className="ml-auto h-8 w-28 text-right" value={edit.limit} onChange={(e) => setEdit({ ...edit, limit: e.target.value.replace(/[^0-9]/g, "") })} />
                  ) : r.monthlyLimit === null ? (
                    <span className="text-muted">No limit</span>
                  ) : (
                    <Credits value={r.monthlyLimit} />
                  )}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums"><Credits value={r.usedThisMonth} /></td>
                {canManage && (
                  <td className="py-2.5 text-right whitespace-nowrap">
                    {editing ? (
                      <span className="inline-flex gap-1.5">
                        <Button size="sm" busy={busy} onClick={save}>Save</Button>
                        <Button size="sm" variant="quiet" onClick={() => (setEdit(null), setError(null))}>Cancel</Button>
                      </span>
                    ) : (
                      <Button size="sm" variant="secondary" onClick={() => (setError(null), setEdit({ userId: r.userId, enabled: r.spendingEnabled, limit: r.monthlyLimit === null ? "" : String(r.monthlyLimit) }))}>
                        Edit
                      </Button>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}
