"use client";
// Create, rename and delete lists; work with a list's records. The server checks every action
// (src/lib/lists/service.ts): who may see, rename or delete a list, and which records may be added.

import { StatusPill } from "@/components/leads/board";
import { STATUS_LABELS, type LeadStatus } from "@/lib/leads/shared";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { BulkBar } from "@/components/app/bulk-bar";
import { ExportButton } from "@/components/b2b/export";
import { BulkReveal } from "@/components/b2b/reveal";
import { Button, Choice, ConfirmDialog, DataTable, Dialog, Field, Icon, Input, Notice, Select, useToast, type Column } from "@/components/ui";

const KINDS = [
  { id: "people", label: "People" },
  { id: "companies", label: "Companies" },
  { id: "businesses", label: "Local businesses" },
] as const;

/** "New list" button and its dialog. */
export function NewListButton({ workspaceId, disabled }: { workspaceId: string; disabled?: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<string>("people");
  const [shared, setShared] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const create = async () => {
    setBusy(true);
    setErr(null);
    const r = await act({ action: "list.create", workspaceId, name, kind, visibility: shared ? "workspace" : "private" });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setOpen(false);
    setName("");
    toast({ title: `Created "${name.trim()}"` });
    router.refresh();
  };
  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={disabled}>
        <Icon icon={Plus} />
        New list
      </Button>
      <Dialog
        open={open}
        title="New list"
        description="A list keeps references to records. Shared lists are visible to everyone in this workspace."
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button busy={busy} disabled={!name.trim()} onClick={create}>
              Create list
            </Button>
          </>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) void create();
          }}
        >
          <Field label="Name">
            <Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          <Field label="Holds">
            <Select value={kind} onChange={(e) => setKind(e.target.value)}>
              {KINDS.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.label}
                </option>
              ))}
            </Select>
          </Field>
          <Choice label="Share with my workspace" description="Off: only you can see it." checked={shared} onChange={(e) => setShared(e.target.checked)} />
          {err && <Notice tone="error">{err}</Notice>}
        </form>
      </Dialog>
    </>
  );
}

/** Rename and delete, for the person who made the list or a workspace admin (checked on the server). */
export function ListActions({ workspaceId, listId, name }: { workspaceId: string; listId: string; name: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [renaming, setRenaming] = useState(false);
  const [value, setValue] = useState(name);
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (body: Record<string, unknown>, after: () => void) => {
    setErr(null);
    setBusy(true);
    const r = await act({ workspaceId, listId, ...body });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    after();
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" variant="secondary" onClick={() => (setValue(name), setErr(null), setRenaming(true))}>
        Rename
      </Button>
      <Button size="sm" variant="danger" onClick={() => (setErr(null), setConfirm(true))}>
        Delete list
      </Button>
      <Dialog
        open={renaming}
        title="Rename list"
        onClose={() => setRenaming(false)}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRenaming(false)}>
              Cancel
            </Button>
            <Button
              busy={busy}
              disabled={!value.trim()}
              onClick={() =>
                run({ action: "list.rename", name: value }, () => {
                  setRenaming(false);
                  toast({ title: "Renamed" });
                  router.refresh();
                })
              }
            >
              Save name
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="List name">
            <Input value={value} maxLength={80} onChange={(e) => setValue(e.target.value)} />
          </Field>
          {err && <Notice tone="error">{err}</Notice>}
        </div>
      </Dialog>
      <ConfirmDialog open={confirm} title={`Delete "${name}"?`} confirmLabel="Delete list" busy={busy} onCancel={() => setConfirm(false)} onConfirm={() => run({ action: "list.delete" }, () => router.push("/app/lists"))}>
        <p>The list disappears for everyone who can see it. The records themselves aren&rsquo;t affected.</p>
        {err && <Notice tone="error">{err}</Notice>}
      </ConfirmDialog>
    </div>
  );
}

export type ListRow = { ref: string; name: string; detail: string | null; href: string } | { ref: string; unavailable: true };

/**
 * A page of a list's records with per-page selection (C-66): remove, reveal or export the selected
 * ones. Records that are no longer available can only be removed; the server leaves them out of
 * reveals and exports anyway.
 */
export function ListItems({
  workspaceId,
  listId,
  kind,
  rows,
  can,
  leads = {},
}: {
  workspaceId: string;
  listId: string;
  kind: "people" | "companies" | "businesses";
  rows: ListRow[];
  /** Lead status per record already tracked (P-22), for the Lead column. */
  leads?: Record<string, { status: LeadStatus; followUpOn: string | null }>;
  /** Display only; the server checks each action. */
  can: { reveal: boolean; export: boolean };
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const remove = async (refs: string[]) => {
    setBusy(true);
    setErr(null);
    const r = await act({ action: "list.remove", workspaceId, listId, refs });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    const n = (r.removed as number) ?? refs.length;
    toast({ title: `Removed ${n.toLocaleString("en-US")} ${n === 1 ? "record" : "records"}` });
    setSelected(new Set());
    router.refresh();
  };
  const b2b = kind === "people" || kind === "companies";
  const chosen = [...selected];
  const track = async (refs: string[]) => {
    setBusy(true);
    setErr(null);
    const r = await act({ action: "lead.track", workspaceId, refs });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    const t = (r.tracked as number) ?? 0;
    const e = (r.existing as number) ?? 0;
    toast({ title: t ? `Tracking ${t.toLocaleString("en-US")} new ${t === 1 ? "lead" : "leads"}` : "Already tracked", body: e && t ? `${e.toLocaleString("en-US")} were already tracked.` : "They're on the Pipeline." });
    setSelected(new Set());
    router.refresh();
  };
  const columns: Column<ListRow>[] = [
    {
      key: "name",
      header: "Record",
      render: (it) =>
        "unavailable" in it ? (
          <span className="text-muted">No longer available</span>
        ) : (
          <Link href={it.href} className="font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
            {it.name}
          </Link>
        ),
    },
    { key: "detail", header: kind === "people" ? "Role" : kind === "companies" ? "Domain" : "", render: (it) => ("unavailable" in it ? <span className="text-xs text-muted">Removed, unpublished or withdrawn since it was added</span> : (it.detail ?? "—")) },
    {
      key: "lead",
      header: "Lead",
      render: (it) => {
        const l = leads[it.ref];
        return l ? (
          <Link href="/app/lists/pipeline" className="inline-block" aria-label={`Lead status ${STATUS_LABELS[l.status]}, open the pipeline`}>
            <StatusPill status={l.status} />
          </Link>
        ) : (
          <span className="text-muted">—</span>
        );
      },
    },
    {
      key: "remove",
      header: "",
      align: "right",
      render: (it) => (
        <Button size="sm" variant="quiet" disabled={busy} onClick={() => remove([it.ref])} aria-label={`Remove ${"unavailable" in it ? "unavailable record" : it.name} from this list`}>
          Remove
        </Button>
      ),
    },
  ];
  return (
    <div className="space-y-3">
      {err && <Notice tone="error">{err}</Notice>}
      <BulkBar standalone count={selected.size} onClear={() => setSelected(new Set())}>
        <Button size="sm" variant="secondary" busy={busy} onClick={() => void track(chosen)}>
          Track as leads
        </Button>
        <Button size="sm" variant="secondary" busy={busy} onClick={() => remove(chosen)}>
          Remove {selected.size}
        </Button>
        {(b2b || kind === "businesses") && can.export && <ExportButton workspaceId={workspaceId} kind={kind} refs={chosen} label={`Export ${selected.size}`} />}
        {b2b && can.reveal && <BulkReveal workspaceId={workspaceId} kind={kind} refs={chosen} onDone={() => setSelected(new Set())} />}
      </BulkBar>
      <DataTable<ListRow>
        caption="Records in this list"
        columns={columns}
        rows={rows}
        rowKey={(it) => it.ref}
        selection={{ selected, onChange: setSelected, label: (it) => `Select ${"unavailable" in it ? "unavailable record" : it.name}` }}
        empty={{ title: "This list is empty", body: "Add records from search results or from a profile." }}
      />
    </div>
  );
}
