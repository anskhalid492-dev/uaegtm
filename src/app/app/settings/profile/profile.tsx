"use client";
/* eslint-disable @next/next/no-img-element -- private, authenticated image; next/image's optimiser would need a paid service on Workers */

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { act } from "@/components/app/act";
import { Button, ConfirmDialog, Field, Input, Notice, useToast } from "@/components/ui";

type Initial = { name: string; email: string; jobTitle: string; phone: string; hasAvatar: boolean };

export function ProfileForm({ userId, initial }: { userId: string; initial: Initial }) {
  const router = useRouter();
  const { toast } = useToast();
  const [v, setV] = useState(initial);
  const [avatar, setAvatar] = useState({ has: initial.hasAvatar, n: 0 });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const dirty = v.name !== initial.name || v.jobTitle !== initial.jobTitle || v.phone !== initial.phone;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy("save");
    const r = await act({ action: "profile.update", fullName: v.name, jobTitle: v.jobTitle, phone: v.phone });
    setBusy(null);
    if (!r.ok) return setError(r.error);
    toast({ title: "Profile saved" });
    router.refresh();
  }
  async function photo(f: File | null, remove = false) {
    if (!remove && !f) return;
    if (f && f.size > 1_000_000) return setPhotoError("Choose an image under 1 MB.");
    setPhotoError(null);
    setBusy("photo");
    const fd = new FormData();
    fd.set("kind", "avatar");
    if (remove) fd.set("remove", "1");
    else fd.set("file", f!);
    const res = await fetch("/api/app/images", { method: "POST", body: fd }).catch(() => null);
    setBusy(null);
    setConfirmRemove(false);
    if (!res?.ok) return setPhotoError(((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? "Couldn't update the photo. Try again.");
    setAvatar((a) => ({ has: !remove, n: a.n + 1 }));
    toast({ title: remove ? "Photo removed" : "Photo updated" });
    router.refresh();
  }

  return (
    <form onSubmit={save} noValidate className="space-y-6">
      <section aria-labelledby="photo-h" className="flex items-center gap-4 rounded-lg border border-line px-4 py-4">
        <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-green-tint text-xl font-semibold text-brand-green">
          {avatar.has ? <img src={`/api/app/images/avatar/${userId}?v=${avatar.n}`} alt="Your profile photo" className="h-full w-full object-cover" /> : (v.name.trim()[0] ?? "?").toUpperCase()}
        </span>
        <div className="min-w-0">
          <h2 id="photo-h" className="text-sm font-semibold">
            Profile photo
          </h2>
          <p className="text-xs text-muted">PNG, JPEG or WebP, up to 1 MB. Shown to people in your workspaces.</p>
          <div className="mt-2 flex gap-2">
            <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" aria-label="Profile photo file" tabIndex={-1} className="sr-only" onChange={(e) => void photo(e.target.files?.[0] ?? null)} />
            <Button type="button" size="sm" variant="secondary" busy={busy === "photo"} onClick={() => file.current?.click()}>
              {avatar.has ? "Change photo" : "Upload photo"}
            </Button>
            {avatar.has && (
              <Button type="button" size="sm" variant="quiet" onClick={() => setConfirmRemove(true)}>
                Remove
              </Button>
            )}
          </div>
          {photoError && <p className="mt-1 text-xs font-medium text-danger">{photoError}</p>}
        </div>
      </section>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required>
          <Input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} autoComplete="name" maxLength={80} />
        </Field>
        <Field label="Email" hint="Your sign-in address. It can't be changed here.">
          <Input value={v.email} readOnly aria-readonly="true" className="bg-surface text-muted" />
        </Field>
        <Field label="Job title" optional>
          <Input value={v.jobTitle} onChange={(e) => setV({ ...v, jobTitle: e.target.value })} maxLength={80} autoComplete="organization-title" />
        </Field>
        <Field label="Phone" optional hint="International format, e.g. +971 50 123 4567. Only you see it.">
          <Input value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} inputMode="tel" autoComplete="tel" maxLength={40} />
        </Field>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex gap-2">
        <Button type="submit" busy={busy === "save"} disabled={!dirty}>
          Save changes
        </Button>
        <Button type="button" variant="secondary" disabled={!dirty} onClick={() => (setV(initial), setError(null))}>
          Cancel
        </Button>
      </div>
      <ConfirmDialog open={confirmRemove} title="Remove your profile photo?" confirmLabel="Remove photo" busy={busy === "photo"} onCancel={() => setConfirmRemove(false)} onConfirm={() => void photo(null, true)}>
        <p>People will see your initial instead.</p>
      </ConfirmDialog>
    </form>
  );
}
