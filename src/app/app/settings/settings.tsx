"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { draftBody, draftErrors, WorkspaceFields, type WorkspaceDraft } from "@/components/app/workspace-fields";
import { Building2, TriangleAlert } from "lucide-react";
import { SettingsPanel } from "@/components/settings/kit";
import { Button, ConfirmDialog, DescriptionList, Field, Input, Notice, useToast } from "@/components/ui";
import { PRIMARY_USES } from "@/lib/workspaces/model";

type Ws = WorkspaceDraft & { id: string };

export function WorkspaceSettings({ workspace, canEdit, canDelete, canLeave }: { workspace: Ws; canEdit: boolean; canDelete: boolean; canLeave: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [draft, setDraft] = useState<WorkspaceDraft>(workspace);
  const [errors, setErrors] = useState<ReturnType<typeof draftErrors>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"leave" | "delete" | null>(null);
  const [typed, setTyped] = useState("");
  const [dialogError, setDialogError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const errs = draftErrors(draft, false);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy("save");
    setError(null);
    const r = await act({ action: "update_workspace", workspaceId: workspace.id, workspace: draftBody(draft) });
    setBusy(null);
    if (!r.ok) return setError(r.error);
    toast({ title: "Workspace details saved." });
    router.refresh();
  }

  async function finish(action: "leave_workspace" | "delete_workspace") {
    setBusy(action);
    setDialogError(null);
    const r = await act({ action, workspaceId: workspace.id, confirmName: typed });
    if (!r.ok) {
      setBusy(null);
      return setDialogError(r.error);
    }
    router.replace("/app");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <SettingsPanel icon={Building2} title="Workspace details" description={canEdit ? "Shown to your team. The name also appears on invitations." : "Only owners and admins can change these."}>
        {canEdit ? (
          <form onSubmit={save} noValidate className="space-y-5">
            <WorkspaceFields value={draft} onChange={(v) => (setDraft(v), Object.keys(errors).length && setErrors(draftErrors(v, false)))} errors={errors} askPrimaryUse={false} />
            {error && <Notice tone="error">{error}</Notice>}
            <Button type="submit" variant="primary" busy={busy === "save"}>
              Save changes
            </Button>
          </form>
        ) : (
          <DescriptionList
            columns={2}
            items={[
              { term: "Name", value: workspace.name },
              { term: "Website", value: workspace.website || "Not specified" },
              { term: "Industry", value: workspace.industry || "Not specified" },
              { term: "Company size", value: workspace.companySize ? `${workspace.companySize} people` : "Not specified" },
              { term: "Main use", value: workspace.primaryUse ? PRIMARY_USES[workspace.primaryUse] : "Not specified" },
            ]}
          />
        )}
      </SettingsPanel>

      <SettingsPanel tone="danger" icon={TriangleAlert} title="Leave or delete" description="These can't be undone from the app.">
        <div className="space-y-4 text-sm">
          {canLeave ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="max-w-prose text-muted">Leave this workspace. You lose access straight away; someone must invite you to return.</p>
              <Button variant="secondary" onClick={() => (setDialogError(null), setDialog("leave"))}>
                Leave workspace
              </Button>
            </div>
          ) : (
            <p className="text-muted">You&apos;re the only owner, so you can&apos;t leave. Make someone else owner on the Team page first.</p>
          )}
          {canDelete && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
              <p className="max-w-prose text-muted">Delete this workspace for everyone. Members lose access and pending invitations stop working.</p>
              <Button variant="danger" onClick={() => (setTyped(""), setDialogError(null), setDialog("delete"))}>
                Delete workspace
              </Button>
            </div>
          )}
        </div>
      </SettingsPanel>

      <ConfirmDialog open={dialog === "leave"} title={`Leave ${workspace.name}?`} confirmLabel="Leave workspace" busy={busy === "leave_workspace"} onCancel={() => setDialog(null)} onConfirm={() => finish("leave_workspace")}>
        <span className="block space-y-2">
          <span className="block">You lose access immediately.</span>
          {dialogError && <span className="block font-medium text-danger">{dialogError}</span>}
        </span>
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog === "delete"}
        title={`Delete ${workspace.name}?`}
        confirmLabel="Delete workspace"
        busy={busy === "delete_workspace"}
        confirmDisabled={typed.trim() !== workspace.name}
        onCancel={() => setDialog(null)}
        onConfirm={() => finish("delete_workspace")}
      >
        <span className="block space-y-3">
          <span className="block">Everyone loses access and pending invitations stop working. For your security this needs a sign-in from the last 10 minutes.</span>
          <Field label={`Type ${workspace.name} to confirm`}>
            <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </Field>
          {dialogError && <span className="block font-medium text-danger">{dialogError}</span>}
        </span>
      </ConfirmDialog>
    </div>
  );
}
