"use client";

// Lead detail (P-22): the record (with a link to it), status, owner, follow-up date, notes and history.
// Loaded on open through lead.get; every change goes through the actions API with the version shown.

import { ExternalLink, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { act } from "@/components/app/act";
import { useTimeFormat } from "@/components/app/time-prefs";
import { Button, ConfirmDialog, Drawer, Field, Icon, Input, Notice, Select, Textarea, useToast } from "@/components/ui";
import { STATUS_LABELS, STATUSES, type LeadStatus } from "@/lib/leads/shared";
import { FollowUp, StatusPill, type BoardLead, type Mate } from "./board";

type Note = { id: string; authorName: string; body: string; createdAt: string; editedAt: string | null; canEdit: boolean; canDelete: boolean };
type History = { id: string; action: string; actorName: string; detail: Record<string, unknown> | null; at: string };
type Detail = { lead: { status: LeadStatus; ownerId: string | null; followUpOn: string | null; version: number; createdAt: string; updatedAt: string }; notes: Note[]; history: History[] };

function describe(h: History, names: Map<string, string>): string {
  const d = h.detail ?? {};
  const who = (id: unknown) => (typeof id === "string" ? (names.get(id) ?? "a former member") : "nobody");
  switch (h.action) {
    case "lead.tracked":
      return "started tracking this lead";
    case "lead.status_changed":
      return `moved it from ${STATUS_LABELS[d.from as LeadStatus] ?? d.from} to ${STATUS_LABELS[d.to as LeadStatus] ?? d.to}`;
    case "lead.assigned":
      return d.to ? `assigned it to ${who(d.to)}` : "unassigned it";
    case "lead.follow_up_set":
      return d.to ? `set the follow-up to ${d.to}` : "cleared the follow-up date";
    case "lead.note_added":
      return "added a note";
    case "lead.note_edited":
      return "edited a note";
    case "lead.note_deleted":
      return "deleted a note";
    default:
      return h.action;
  }
}

export function LeadDrawer({
  workspaceId,
  leadId,
  lead,
  mates,
  today,
  onClose,
  onChanged,
}: {
  workspaceId: string;
  leadId: string | null;
  lead: BoardLead | null;
  mates: Mate[];
  today: string;
  onClose: () => void;
  onChanged: (patch: Partial<BoardLead> | "removed") => void;
}) {
  const { toast } = useToast();
  const fmt = useTimeFormat();
  const [d, setD] = useState<Detail | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"untrack" | { note: string } | null>(null);
  const names = new Map(mates.map((m) => [m.id, m.name]));

  async function load(id: string) {
    const r = await act({ action: "lead.get", workspaceId, leadId: id });
    if (!r.ok) return setErr(r.error);
    setErr(null);
    setD(r as unknown as Detail);
  }
  // The board remounts the drawer per lead (key), so state starts empty; this only loads.
  useEffect(() => {
    if (!leadId) return;
    let live = true;
    void act({ action: "lead.get", workspaceId, leadId }).then((r) => {
      if (!live) return;
      if (!r.ok) setErr(r.error);
      else setD(r as unknown as Detail);
    });
    return () => {
      live = false;
    };
  }, [leadId, workspaceId]);

  async function change(patch: { status?: LeadStatus; ownerId?: string | null; followUpOn?: string | null }) {
    if (!leadId || !d) return;
    setBusy(true);
    const r = await act({ action: "lead.update", workspaceId, leadIds: [leadId], ...patch, versions: { [leadId]: d.lead.version } });
    setBusy(false);
    if (!r.ok) {
      toast({ title: r.error, tone: "info" });
      await load(leadId);
      return;
    }
    const fresh = (r.leads as { status: LeadStatus; ownerId: string | null; followUpOn: string | null; version: number }[])[0];
    onChanged({ status: fresh.status, ownerId: fresh.ownerId, followUpOn: fresh.followUpOn, version: fresh.version });
    await load(leadId);
  }
  async function run(body: Record<string, unknown>, done: string) {
    if (!leadId) return;
    setBusy(true);
    const r = await act({ workspaceId, ...body });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    toast({ title: done });
    await load(leadId);
  }

  return (
    <Drawer open={leadId !== null} title={lead?.name ?? "Lead"} onClose={onClose} width="w-[min(30rem,calc(100vw-2rem))]">
      {err && <Notice tone="error">{err}</Notice>}
      {!d ? (
        !err && <p className="text-sm text-muted">Loading…</p>
      ) : (
        <div className="space-y-6">
          <div className="space-y-1">
            <p className="text-sm text-muted">{lead?.detail ?? "Saved record"}</p>
            {lead?.href ? (
              <Link href={lead.href} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-green hover:underline">
                Open the record
                <Icon icon={ExternalLink} className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <p className="text-sm text-muted">This record is no longer available.</p>
            )}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <StatusPill status={d.lead.status} />
              <FollowUp day={d.lead.followUpOn} status={d.lead.status} today={today} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Status">
              <Select value={d.lead.status} disabled={busy} onChange={(e) => void change({ status: e.target.value as LeadStatus })}>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Owner">
              <Select value={d.lead.ownerId ?? ""} disabled={busy} onChange={(e) => void change({ ownerId: e.target.value || null })}>
                <option value="">Unassigned</option>
                {mates.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Follow-up date">
              <Input type="date" value={d.lead.followUpOn ?? ""} disabled={busy} onChange={(e) => void change({ followUpOn: e.target.value || null })} />
            </Field>
            <div className="flex items-end text-[12.5px] text-muted">
              Tracked {fmt(d.lead.createdAt)}
              <br />
              Last updated {fmt(d.lead.updatedAt)}
            </div>
          </div>

          <section aria-labelledby="lead-notes">
            <h3 id="lead-notes" className="text-[15px] font-bold">
              Notes
            </h3>
            <form
              className="mt-2 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (note.trim()) void run({ action: "lead.note_add", leadId, body: note }, "Note added").then(() => (setNote(""), onChanged({ notes: (lead?.notes ?? 0) + 1 })));
              }}
            >
              <label className="sr-only" htmlFor="lead-note">
                Add a note
              </label>
              <Textarea id="lead-note" value={note} maxLength={2000} rows={3} placeholder="Add an internal note (only your workspace sees it)" onChange={(e) => setNote(e.target.value)} />
              <Button type="submit" size="sm" disabled={!note.trim()} busy={busy}>
                Add note
              </Button>
            </form>
            <ul className="mt-3 space-y-2.5">
              {d.notes.map((n) => (
                <li key={n.id} className="rounded-xl border border-line bg-[#fafcfb] p-3">
                  {editing?.id === n.id ? (
                    <div className="space-y-2">
                      <label className="sr-only" htmlFor={`edit-${n.id}`}>
                        Edit note
                      </label>
                      <Textarea id={`edit-${n.id}`} value={editing.body} maxLength={2000} onChange={(e) => setEditing({ id: n.id, body: e.target.value })} />
                      <div className="flex gap-2">
                        <Button size="sm" busy={busy} disabled={!editing.body.trim()} onClick={() => void run({ action: "lead.note_edit", noteId: n.id, body: editing.body }, "Note saved").then(() => setEditing(null))}>
                          Save note
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => setEditing(null)}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="whitespace-pre-wrap text-sm">{n.body}</p>
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[12px] text-muted">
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
                          <button type="button" className="font-semibold text-danger hover:underline" onClick={() => setConfirm({ note: n.id })}>
                            Delete
                          </button>
                        )}
                      </p>
                    </>
                  )}
                </li>
              ))}
              {d.notes.length === 0 && <li className="text-sm text-muted">No notes yet.</li>}
            </ul>
          </section>

          <section aria-labelledby="lead-history">
            <h3 id="lead-history" className="text-[15px] font-bold">
              History
            </h3>
            <ol className="mt-2 space-y-1.5 border-s border-line ps-3">
              {d.history.map((h) => (
                <li key={h.id} className="text-[13px]">
                  <span className="font-semibold">{h.actorName}</span> {describe(h, names)}
                  <span className="block text-[12px] text-muted">{fmt(h.at)}</span>
                </li>
              ))}
            </ol>
          </section>

          <div className="border-t border-line pt-4">
            <Button variant="secondary" size="sm" onClick={() => setConfirm("untrack")}>
              <Icon icon={Trash2} />
              Stop tracking
            </Button>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={confirm !== null}
        title={confirm === "untrack" ? "Stop tracking this lead?" : "Delete this note?"}
        confirmLabel={confirm === "untrack" ? "Stop tracking" : "Delete note"}
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm === "untrack" && leadId) {
            setBusy(true);
            void act({ action: "lead.untrack", workspaceId, leadIds: [leadId] }).then((r) => {
              setBusy(false);
              setConfirm(null);
              if (!r.ok) return setErr(r.error);
              toast({ title: "Stopped tracking" });
              onChanged("removed");
              onClose();
            });
          } else if (confirm && typeof confirm === "object") {
            void run({ action: "lead.note_delete", noteId: confirm.note }, "Note deleted").then(() => (setConfirm(null), onChanged({ notes: Math.max(0, (lead?.notes ?? 1) - 1) })));
          }
        }}
      >
        <p>{confirm === "untrack" ? "Its status, owner, follow-up date and notes are removed. The record stays in your lists, and the activity log keeps the history." : "The note is removed for everyone. The activity log records that it was deleted."}</p>
      </ConfirmDialog>
    </Drawer>
  );
}
