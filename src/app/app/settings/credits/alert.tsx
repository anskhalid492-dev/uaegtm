"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, Field, Input, Notice, useToast } from "@/components/ui";
import type { Policy } from "@/lib/workspaces/policies";

/** The low-balance alert level (owner). Notifications use it; it never blocks spending. */
export function LowCreditAlert({ workspaceId, policy, canManage }: { workspaceId: string; policy: Policy; canManage: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [v, setV] = useState(String(policy.lowCreditThreshold));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!canManage) return <p className="text-sm text-muted">Owners and admins get an email when the balance drops below {policy.lowCreditThreshold.toLocaleString("en-US")} credits.</p>;
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const r = await act({ action: "policy.update", workspaceId, inviteDomains: policy.inviteDomains, exportsAdminsOnly: policy.exportsAdminsOnly, revealsAdminsOnly: policy.revealsAdminsOnly, lowCreditThreshold: Number(v) });
        setBusy(false);
        if (!r.ok) return setError(r.error);
        toast({ title: "Alert level saved" });
        router.refresh();
      }}
    >
      <Field label="Alert when available credits drop below" hint="0 turns the alert off. Emails follow each person's notification settings.">
        <Input inputMode="numeric" className="w-36" value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ""))} />
      </Field>
      <Button type="submit" variant="secondary" busy={busy} disabled={v === String(policy.lowCreditThreshold) || v === ""}>
        Save
      </Button>
      {error && <Notice tone="error">{error}</Notice>}
    </form>
  );
}
