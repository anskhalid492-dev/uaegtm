"use client";
// Workspace targeting (core/0030): the same choices as setup steps 3 and 4. Owners and admins edit;
// members see them. They shape suggestions only and never limit what anyone can search.

import { Building2, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { KeywordInput, MarketPicker, MultiPick } from "@/components/onboarding/targeting";
import { Button, Notice, useToast } from "@/components/ui";
import { INDUSTRIES } from "@/lib/workspaces/model";
import { CONTACT_LEVELS } from "@/lib/workspaces/preferences-shared";

type V = { targetEmirates: string[]; businessTypes: string[]; contactLevels: string[]; keywords: string[] };
const TYPES = INDUSTRIES.map((i) => ({ id: i, label: i }));

export function TargetingForm({ workspaceId, initial, emirates, canEdit }: { workspaceId: string; initial: V; emirates: { id: string; label: string }[]; canEdit: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(v) !== JSON.stringify(initial);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await act({ action: "workspace_preferences.update", workspaceId, ...v });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    toast({ title: "Workspace preferences saved" });
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-5">
      {!canEdit && <p className="text-sm text-muted">Your workspace owner or an admin sets these.</p>}
      <div>
        <p className="mb-2 text-sm font-medium">Target market</p>
        <MarketPicker value={v.targetEmirates} onChange={(t) => setV({ ...v, targetEmirates: t })} emirates={emirates} disabled={!canEdit} />
      </div>
      <div className="divide-y divide-line rounded-lg border border-line px-4">
        <MultiPick icon={Building2} title="Business types" description="The business categories you work with" options={TYPES} value={v.businessTypes} onChange={(t) => setV({ ...v, businessTypes: t })} disabled={!canEdit} />
        <MultiPick icon={Users} title="Contact levels" description="The job levels you want to find" options={CONTACT_LEVELS} value={v.contactLevels} onChange={(t) => setV({ ...v, contactLevels: t })} disabled={!canEdit} />
      </div>
      <div>
        <label htmlFor="ws-keywords" className="mb-2 block text-sm font-medium">
          Keywords <span className="font-normal text-muted">(optional)</span>
        </label>
        <KeywordInput inputId="ws-keywords" value={v.keywords} onChange={(k) => setV({ ...v, keywords: k })} disabled={!canEdit} />
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {canEdit && (
        <div className="flex gap-2">
          <Button type="submit" busy={busy} disabled={!dirty}>
            Save changes
          </Button>
          <Button type="button" variant="secondary" disabled={!dirty} onClick={() => setV(initial)}>
            Cancel
          </Button>
        </div>
      )}
    </form>
  );
}
