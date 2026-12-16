"use client";
// Create, rename and delete lists; remove items. Server checks every action (src/lib/lists/service.ts).
import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, ConfirmDialog, Notice } from "@/components/ui";

export function CreateList({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [kind, setKind] = useState("people");
  const [shared, setShared] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="flex flex-wrap items-end gap-3 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        const r = await act({
          action: "list.create",
          workspaceId,
          name,
          kind,
          visibility: shared ? "workspace" : "private",
        });
        setBusy(false);
        if (!r.ok) return setErr(r.error);
        setName("");
        router.refresh();
      }}
    >
      <label className="flex flex-col gap-1">
        Name
        <input
          className="rounded border border-line px-3 py-2"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          required
        />
      </label>
      <label className="flex flex-col gap-1">
        Holds
        <select
          className="rounded border border-line px-3 py-2"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="people">People</option>
          <option value="companies">Companies</option>
          <option value="businesses">Local businesses</option>
        </select>
      </label>
      <label className="flex items-center gap-1.5 pb-2">
        <input
          type="checkbox"
          checked={shared}
          onChange={(e) => setShared(e.target.checked)}
        />
        Share with my workspace
      </label>
      <Button type="submit" size="sm" disabled={busy || !name.trim()}>
        Create list
      </Button>
      {err && <Notice tone="error">{err}</Notice>}
    </form>
  );
}

export function ListActions({
  workspaceId,
  listId,
  name,
}: {
  workspaceId: string;
  listId: string;
  name: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [confirm, setConfirm] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async (body: Record<string, unknown>, after: () => void) => {
    setErr(null);
    const r = await act({ workspaceId, listId, ...body });
    if (!r.ok) return setErr(r.error);
    after();
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      {editing ? (
        <>
          <input
            className="rounded border border-line px-2 py-1.5 text-sm"
            value={value}
            maxLength={80}
            onChange={(e) => setValue(e.target.value)}
            aria-label="List name"
          />
          <Button
            size="sm"
            onClick={() =>
              run({ action: "list.rename", name: value }, () => {
                setEditing(false);
                router.refresh();
              })
            }
          >
            Save name
          </Button>
          <Button size="sm" variant="quiet" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </>
      ) : (
        <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
          Rename
        </Button>
      )}
      <Button size="sm" variant="danger" onClick={() => setConfirm(true)}>
        Delete list
      </Button>
      <ConfirmDialog
        open={confirm}
        title={`Delete "${name}"?`}
        confirmLabel="Delete list"
        onCancel={() => setConfirm(false)}
        onConfirm={() =>
          run({ action: "list.delete" }, () => router.push("/app/lists"))
        }
      >
        <p>
          The list disappears for everyone who can see it. The records
          themselves aren&rsquo;t affected.
        </p>
      </ConfirmDialog>
      {err && <Notice tone="error">{err}</Notice>}
    </div>
  );
}

export function RemoveItem({
  workspaceId,
  listId,
  refId,
}: {
  workspaceId: string;
  listId: string;
  refId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="quiet"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        const r = await act({
          action: "list.remove",
          workspaceId,
          listId,
          refs: [refId],
        });
        setBusy(false);
        if (r.ok) router.refresh();
      }}
    >
      Remove
    </Button>
  );
}
