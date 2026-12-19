"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, Choice, Notice, useToast } from "@/components/ui";

type N = { lowCredits: boolean; team: boolean; purchases: boolean };
const ITEMS: { key: keyof N; label: string; description: string }[] = [
  { key: "lowCredits", label: "Low credit balance", description: "Once a day while the workspace's available credits are below its alert level." },
  { key: "team", label: "Team changes", description: "When someone joins, leaves or is removed, a role changes or ownership moves." },
  { key: "purchases", label: "Credit purchases", description: "When a purchase is paid and the credits are added." },
];

export function NotificationsForm({ initial, manager }: { initial: N; manager: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);
  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const r = await act({ action: "notifications.update", ...v });
        setBusy(false);
        if (!r.ok) return setError(r.error);
        toast({ title: "Notifications saved" });
        router.refresh();
      }}
    >
      {!manager && <Notice tone="info">These emails go to workspace owners and admins. Your choices are saved and apply if your role changes.</Notice>}
      <fieldset className="space-y-4 rounded-lg border border-line p-4">
        <legend className="px-1 text-sm font-semibold">Email me about</legend>
        {ITEMS.map((i) => (
          <Choice key={i.key} label={i.label} description={i.description} checked={v[i.key]} onChange={(e) => setV({ ...v, [i.key]: e.target.checked })} />
        ))}
      </fieldset>
      <p className="text-xs text-muted">Sign-in links and invitations are always sent. Owners can also post these updates to Slack in Integrations.</p>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" busy={busy} disabled={!dirty}>
          Save changes
        </Button>
        <Button variant="secondary" disabled={!dirty} onClick={() => setV(initial)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
