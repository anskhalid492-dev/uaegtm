"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, Choice, Field, Input, Notice, useToast } from "@/components/ui";

type V = { inviteDomains: string; exportsAdminsOnly: boolean; revealsAdminsOnly: boolean };

export function PolicyForm({ workspaceId, initial, threshold, canManage, myDomain }: { workspaceId: string; initial: V; threshold: number; canManage: boolean; myDomain: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  return (
    <form
      className="space-y-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const domains = v.inviteDomains.split(/[\s,;]+/).map((d) => d.trim()).filter(Boolean);
        const r = await act({ action: "policy.update", workspaceId, inviteDomains: domains, exportsAdminsOnly: v.exportsAdminsOnly, revealsAdminsOnly: v.revealsAdminsOnly, lowCreditThreshold: threshold });
        setBusy(false);
        if (!r.ok) return setError(r.error);
        toast({ title: "Security policies saved" });
        router.refresh();
      }}
    >
      <fieldset disabled={!canManage} className="space-y-6">
        <section className="rounded-xl border border-line p-5">
          <h2 className="text-base font-semibold">Who can be invited</h2>
          <Field label="Allowed email domains" hint={`Comma-separated, e.g. ${myDomain || "company.ae"}. Empty allows any address. Subdomains are included. Existing members aren't affected.`}>
            <Input value={v.inviteDomains} onChange={(e) => setV({ ...v, inviteDomains: e.target.value })} placeholder="Any domain" />
          </Field>
        </section>
        <section className="space-y-3 rounded-xl border border-line p-5">
          <h2 className="text-base font-semibold">Contact data</h2>
          <Choice label="Only owners and admins can export" description="Members can still search, save lists and see details already unlocked." checked={v.exportsAdminsOnly} onChange={(e) => setV({ ...v, exportsAdminsOnly: e.target.checked })} />
          <Choice label="Only owners and admins can reveal contact details" description="Stops members spending credits on reveals." checked={v.revealsAdminsOnly} onChange={(e) => setV({ ...v, revealsAdminsOnly: e.target.checked })} />
        </section>
      </fieldset>
      {!canManage && <Notice tone="info">Only the workspace owner can change security policies.</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      {canManage && (
        <div className="flex gap-2">
          <Button type="submit" busy={busy} disabled={!dirty}>
            Save policies
          </Button>
          <Button variant="secondary" disabled={!dirty} onClick={() => setV(initial)}>
            Cancel
          </Button>
        </div>
      )}
      <p className="text-xs text-muted">Sign-in is by email link or Google; passwords aren&rsquo;t used. Two-factor and single sign-on (SSO) policies aren&rsquo;t available yet.</p>
    </form>
  );
}
