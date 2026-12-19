"use client";

// Notes on a contact are the notes of its lead (C-85): internal to the workspace, with author and time.
// Authors edit their own; authors or workspace owners/admins delete. Without a lead there is nowhere to
// keep notes yet, so the panel offers to track the contact (only possible once it's in a list).
import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { useTimeFormat } from "@/components/app/time-prefs";
import { Button, ConfirmDialog, Notice, Textarea, useToast } from "@/components/ui";

export type ContactNote = { id: string; authorName: string; body: string; createdAt: string; editedAt: string | null; canEdit: boolean; canDelete: boolean };

export function ContactNotes({ workspaceId, refId, leadId, notes, inAList }: { workspaceId: string; refId: string; leadId: string | null; notes: ContactNote[]; inAList: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const fmt = useTimeFormat();
  const [text, setText] = useState("");
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const [del, setDel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (body: Record<string, unknown>, done: string) => {
    setBusy(true);
    setErr(null);
    const r = await act({ workspaceId, ...body });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return false;
    }
    toast({ title: done });
    router.refresh();
    return true;
  };
  if (!leadId)
    return (
      <div className="space-y-2 text-sm">
        <p className="text-muted">{inAList ? "Notes are kept on leads. Track this contact as a lead to add notes, a status and a follow-up date." : "Notes are kept on leads. Add this contact to a list, then track it as a lead to add notes."}</p>
        {inAList && (
          <Button size="sm" variant="secondary" busy={busy} onClick={() => void run({ action: "lead.track", refs: [refId] }, "Tracking as a lead")}>
            Track as lead
          </Button>
        )}
        {err && <Notice tone="error">{err}</Notice>}
      </div>
    );
  return (
    <div className="space-y-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) void run({ action: "lead.note_add", leadId, body: text }, "Note added").then((ok) => ok && setText(""));
        }}
        className="space-y-2"
      >
        <label htmlFor="contact-note" className="sr-only">
          Add a note about this contact
        </label>
        <Textarea id="contact-note" rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note about this contact" />
        <div className="flex justify-end">
          <Button type="submit" size="sm" busy={busy} disabled={!text.trim()}>
            Add note
          </Button>
        </div>
      </form>
      {err && <Notice tone="error">{err}</Notice>}
      <ul className="space-y-2">
        {notes.map((n) => (
          <li key={n.id} className="rounded-xl border border-line bg-[#fafcfb] p-3 text-sm">
            {editing?.id === n.id ? (
              <div className="space-y-2">
                <label htmlFor={`cn-${n.id}`} className="sr-only">
                  Edit note
                </label>
                <Textarea id={`cn-${n.id}`} rows={2} maxLength={2000} value={editing.body} onChange={(e) => setEditing({ id: n.id, body: e.target.value })} />
                <div className="flex gap-2">
                  <Button size="sm" busy={busy} disabled={!editing.body.trim()} onClick={() => void run({ action: "lead.note_edit", noteId: n.id, body: editing.body }, "Note saved").then((ok) => ok && setEditing(null))}>
                    Save note
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setEditing(null)}>
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <p className="whitespace-pre-wrap">{n.body}</p>
                <p className="mt-1.5 flex flex-wrap gap-x-3 text-[12px] text-muted">
                  <span>
                    {n.authorName} · {fmt(n.createdAt)}
                    {n.editedAt ? " · edited" : ""}
                  </span>
                  {n.canEdit && (
                    <button type="button" className="font-semibold text-brand-green hover:underline" onClick={() => setEditing({ id: n.id, body: n.body })}>
                      Edit
                    </button>
                  )}
                  {n.canDelete && (
                    <button type="button" className="font-semibold text-danger hover:underline" onClick={() => setDel(n.id)}>
                      Delete
                    </button>
                  )}
                </p>
              </>
            )}
          </li>
        ))}
        {notes.length === 0 && <li className="text-sm text-muted">No notes yet.</li>}
      </ul>
      <ConfirmDialog open={del !== null} title="Delete this note?" confirmLabel="Delete note" busy={busy} onCancel={() => setDel(null)} onConfirm={() => void run({ action: "lead.note_delete", noteId: del }, "Note deleted").then(() => setDel(null))}>
        <p>The note is removed for everyone. The activity log records that it was deleted.</p>
      </ConfirmDialog>
    </div>
  );
}
