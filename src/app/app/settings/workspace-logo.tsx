"use client";
/* eslint-disable @next/next/no-img-element -- private, authenticated image; next/image's optimiser would need a paid service on Workers */

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button, ConfirmDialog, useToast } from "@/components/ui";

/** Workspace logo: owners and admins upload or remove it (checked on the server); everyone else sees it. */
export function WorkspaceLogo({ workspaceId, name, hasLogo, canEdit }: { workspaceId: string; name: string; hasLogo: boolean; canEdit: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [state, setState] = useState({ has: hasLogo, n: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const send = async (f: File | null, remove = false) => {
    if (!remove && !f) return;
    if (f && f.size > 1_000_000) return setError("Choose an image under 1 MB.");
    setBusy(true);
    setError(null);
    const fd = new FormData();
    fd.set("kind", "logo");
    fd.set("workspaceId", workspaceId);
    if (remove) fd.set("remove", "1");
    else fd.set("file", f!);
    const res = await fetch("/api/app/images", { method: "POST", body: fd }).catch(() => null);
    setBusy(false);
    setConfirm(false);
    if (!res?.ok) return setError(((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? "Couldn't update the logo. Try again.");
    setState((s) => ({ has: !remove, n: s.n + 1 }));
    toast({ title: remove ? "Logo removed" : "Logo updated" });
    router.refresh();
  };
  return (
    <div className="flex items-center gap-4">
      <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-line bg-white text-lg font-semibold text-muted">
        {state.has ? <img src={`/api/app/images/logo/${workspaceId}?v=${state.n}`} alt={`${name} logo`} className="h-full w-full object-contain" /> : name.trim().slice(0, 2).toUpperCase()}
      </span>
      {canEdit ? (
        <div>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" aria-label="Workspace logo file" tabIndex={-1} className="sr-only" onChange={(e) => void send(e.target.files?.[0] ?? null)} />
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" busy={busy} onClick={() => file.current?.click()}>
              {state.has ? "Change logo" : "Upload logo"}
            </Button>
            {state.has && (
              <Button size="sm" variant="quiet" onClick={() => setConfirm(true)}>
                Remove
              </Button>
            )}
          </div>
          <p className="mt-1 text-xs text-muted">PNG, JPEG or WebP, up to 1 MB. Visible to this workspace only.</p>
          {error && <p className="mt-1 text-xs font-medium text-danger">{error}</p>}
          <ConfirmDialog open={confirm} title="Remove the workspace logo?" confirmLabel="Remove logo" busy={busy} onCancel={() => setConfirm(false)} onConfirm={() => void send(null, true)}>
            <p>Members will see the workspace initials instead.</p>
          </ConfirmDialog>
        </div>
      ) : (
        <p className="text-sm text-muted">Only owners and admins can change the logo.</p>
      )}
    </div>
  );
}
