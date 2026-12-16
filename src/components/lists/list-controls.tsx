"use client";

// Save a record, and add records to a list (new or existing). Every change goes through
// POST /api/app/actions, where workspace access and availability are checked on the server.

import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, Notice } from "@/components/ui";

export type ListOption = { id: string; name: string };
type Kind = "people" | "companies" | "businesses";

export function SaveButton({
  workspaceId,
  refId,
  saved: initial,
}: {
  workspaceId: string;
  refId: string;
  saved: boolean;
}) {
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const toggle = async () => {
    setBusy(true);
    setErr(null);
    const r = await act({
      action: saved ? "item.unsave" : "item.save",
      workspaceId,
      ref: refId,
    });
    setBusy(false);
    if (r.ok) setSaved(!saved);
    else setErr(r.error);
  };
  return (
    <span className="inline-flex flex-col gap-1">
      <Button
        size="sm"
        variant={saved ? "secondary" : "primary"}
        disabled={busy}
        onClick={toggle}
        aria-pressed={saved}
      >
        {saved ? "Saved" : "Save"}
      </Button>
      {err && <span className="text-xs text-danger">{err}</span>}
    </span>
  );
}

/** Adds the given records to a list. Picks an existing list of this kind, or creates one. */
export function AddToList({
  workspaceId,
  kind,
  refs,
  lists,
  onDone,
  compact,
}: {
  workspaceId: string;
  kind: Kind;
  refs: string[];
  lists: ListOption[];
  onDone?: (message: string) => void;
  compact?: boolean;
}) {
  const router = useRouter();
  const [choice, setChoice] = useState("");
  const [name, setName] = useState("");
  const [shared, setShared] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(
    null,
  );
  const add = async () => {
    if (!refs.length) return;
    setBusy(true);
    setMsg(null);
    let listId = choice;
    if (choice === "new") {
      const c = await act({
        action: "list.create",
        workspaceId,
        name,
        kind,
        visibility: shared ? "workspace" : "private",
      });
      if (!c.ok) {
        setBusy(false);
        return setMsg({ tone: "error", text: c.error });
      }
      listId = (c.list as { id: string }).id;
    }
    const r = await act({ action: "list.add", workspaceId, listId, refs });
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "error", text: r.error });
    const added = r.added as number;
    const unavailable = r.unavailable as number;
    const text = `${added === 0 ? "Already in the list" : `Added ${added.toLocaleString("en-US")}`}${unavailable ? ` · ${unavailable} not available` : ""}.`;
    setMsg({ tone: "ok", text });
    setChoice("");
    setName("");
    onDone?.(text);
    router.refresh();
  };
  const ready =
    refs.length > 0 && !!choice && (choice !== "new" || name.trim().length > 0);
  return (
    <div
      className={compact ? "flex flex-wrap items-center gap-2" : "space-y-2"}
    >
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`list-${kind}`}>
          List
        </label>
        <select
          id={`list-${kind}`}
          className="rounded border border-line px-2 py-1.5 text-sm"
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
        >
          <option value="">Add to list…</option>
          {lists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
          <option value="new">+ New list</option>
        </select>
        {choice === "new" && (
          <>
            <input
              className="rounded border border-line px-2 py-1.5 text-sm"
              placeholder="List name"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label="New list name"
            />
            <label className="flex items-center gap-1.5 text-sm">
              <input
                type="checkbox"
                checked={shared}
                onChange={(e) => setShared(e.target.checked)}
              />
              Share with my workspace
            </label>
          </>
        )}
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || !ready}
          onClick={add}
        >
          {busy ? "Adding…" : refs.length > 1 ? `Add ${refs.length}` : "Add"}
        </Button>
      </div>
      {msg &&
        (msg.tone === "error" ? (
          <Notice tone="error">{msg.text}</Notice>
        ) : (
          <p className="text-sm text-muted" role="status">
            {msg.text}
          </p>
        ))}
    </div>
  );
}
