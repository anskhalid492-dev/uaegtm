"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { draftBody, draftErrors, emptyDraft, WorkspaceFields, type WorkspaceDraft } from "@/components/app/workspace-fields";
import { Button, Notice } from "@/components/ui";

export function NewWorkspaceForm() {
  const router = useRouter();
  const [draft, setDraft] = useState<WorkspaceDraft>(emptyDraft);
  const [errors, setErrors] = useState<ReturnType<typeof draftErrors>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs = draftErrors(draft, true);
    setErrors(errs);
    setError(null);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const r = await act({ action: "create_workspace", workspace: draftBody(draft) });
    if (r.ok) {
      router.replace("/app");
      router.refresh();
      return;
    }
    setBusy(false);
    setError(r.error);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <WorkspaceFields value={draft} onChange={(v) => (setDraft(v), Object.keys(errors).length && setErrors(draftErrors(v, true)))} errors={errors} />
      {error && <Notice tone="error">{error}</Notice>}
      <Button type="submit" variant="primary" busy={busy}>
        Create workspace
      </Button>
    </form>
  );
}
