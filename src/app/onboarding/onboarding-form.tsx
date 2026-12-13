"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { draftBody, draftErrors, emptyDraft, WorkspaceFields, type WorkspaceDraft } from "@/components/app/workspace-fields";
import { Button, Field, Input, Notice } from "@/components/ui";

type Invite = { id: string; workspaceName: string; role: string };

export function OnboardingForm({ initialName, canCreate, invites, nameOnly = false }: { initialName: string; canCreate: boolean; invites: Invite[]; nameOnly?: boolean }) {
  const router = useRouter();
  const go = (path: string) => {
    router.replace(path);
    router.refresh();
  };
  const [name, setName] = useState(initialName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [draft, setDraft] = useState<WorkspaceDraft>(emptyDraft);
  const [errors, setErrors] = useState<ReturnType<typeof draftErrors>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  function checkName() {
    const ok = name.trim().length >= 2 && name.trim().length <= 80;
    setNameError(ok ? null : "Enter your full name.");
    return ok;
  }

  async function join(inv: Invite) {
    setError(null);
    if (!checkName()) return;
    setBusy(inv.id);
    const n = await act({ action: "onboard", fullName: name });
    const r = n.ok ? await act({ action: "accept_invitation", invitationId: inv.id }) : n;
    if (r.ok) return go("/app");
    setBusy(null);
    setError(r.error);
  }

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!checkName()) return;
    setBusy("name");
    const r = await act({ action: "onboard", fullName: name });
    if (r.ok) return go("/app");
    setBusy(null);
    setError(r.error);
  }

  if (nameOnly)
    return (
      <form onSubmit={saveName} noValidate className="mt-6 space-y-5">
        <Field label="Your full name" hint="Shown to people in your workspace." error={nameError} required>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
        </Field>
        {error && <Notice tone="error">{error}</Notice>}
        <Button type="submit" variant="primary" busy={busy === "name"}>
          Continue
        </Button>
      </form>
    );

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const errs = draftErrors(draft, true);
    setErrors(errs);
    if (!checkName() || Object.keys(errs).length) return;
    setBusy("create");
    const r = await act({ action: "onboard", fullName: name, workspace: draftBody(draft) });
    if (r.ok) return go("/app");
    setBusy(null);
    setError(r.error);
  }

  return (
    <div className="mt-6 space-y-6">
      <Field label="Your full name" error={nameError} required>
        <Input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => nameError && checkName()} autoComplete="name" maxLength={80} />
      </Field>

      {error && <Notice tone="error">{error}</Notice>}

      {invites.length > 0 && (
        <section aria-labelledby="invites-h" className="space-y-2">
          <h2 id="invites-h" className="text-sm font-semibold">
            {invites.length === 1 ? "You've been invited" : "You've been invited to these workspaces"}
          </h2>
          <ul className="divide-y divide-line rounded border border-line">
            {invites.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className="min-w-0 text-sm">
                  <span className="block truncate font-medium">{i.workspaceName}</span>
                  <span className="text-muted">as {i.role.toLowerCase()}</span>
                </span>
                <Button size="sm" onClick={() => join(i)} busy={busy === i.id} disabled={busy !== null}>
                  Join workspace
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {canCreate ? (
        <form onSubmit={create} noValidate className="space-y-5 border-t border-line pt-6">
          <h2 className="text-sm font-semibold">{invites.length ? "Or create your own workspace" : "Create your workspace"}</h2>
          <WorkspaceFields value={draft} onChange={(v) => (setDraft(v), Object.keys(errors).length && setErrors(draftErrors(v, true)))} errors={errors} />
          <Button type="submit" variant="primary" busy={busy === "create"} disabled={busy !== null && busy !== "create"}>
            Create workspace
          </Button>
        </form>
      ) : (
        invites.length === 0 && (
          <Notice tone="info" title="You need an invitation to continue">
            UAEGTM is in private beta. Ask a colleague to invite this email address to their workspace, or ask the UAEGTM team for beta access.
          </Notice>
        )
      )}
    </div>
  );
}
