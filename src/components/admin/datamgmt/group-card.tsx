"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Input, StatusBadge } from "@/components/ui";
import type { Group, GroupDecision } from "@/lib/identity/review";
import { adminPost } from "./api";
import type { SideLabels } from "./match-card";

/** One review group: businesses sharing a name, website domain or contact point (never shown). */
export function GroupCard({
  g,
  signal,
  decision,
  labels,
}: {
  g: Group;
  signal: string;
  decision: string | null;
  labels: Record<string, SideLabels>;
}) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [head, setHead] = useState(g.headRef ?? g.shown[0]?.ref ?? "");
  const [dup, setDup] = useState({
    keep: g.shown[0]?.ref ?? "",
    duplicate: g.shown[1]?.ref ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const send = async (body: Record<string, unknown>) => {
    setBusy(true);
    setErr(null);
    const r = await adminPost("/api/admin/datamgmt", {
      ...body,
      id: g.id,
      reason,
    });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setReason("");
    router.refresh();
  };
  const ready = reason.trim().length >= 3 && !busy;
  const options = g.shown.map((m) => (
    <option key={m.ref} value={m.ref}>
      {m.name} {labels[m.ref]?.place ? `(${labels[m.ref].place})` : ""}
    </option>
  ));
  return (
    <li className="rounded border border-line p-4 text-sm">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge tone="neutral">{signal}</StatusBadge>
        <span className="text-muted">
          {g.members} businesses
          {g.members > g.shown.length ? ` (first ${g.shown.length} shown)` : ""}
          {g.decision && g.status === "open"
            ? ` · decided before as “${decision}”, ${g.pendingSinceDecision} new since`
            : ""}
        </span>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {g.shown.map((m) => {
          const l = labels[m.ref];
          const contacts =
            Object.entries(m.contacts)
              .map(([k, n]) => `${n} ${k}`)
              .join(", ") || "no contacts";
          return (
            <li key={m.ref} className="min-w-0">
              <a
                href={`/admin/local-businesses/${m.id}`}
                className="font-medium hover:underline"
              >
                {m.name}
              </a>
              {g.headRef === m.ref && (
                <span className="ms-2 text-xs text-muted">main business</span>
              )}
              {m.relationshipId && (
                <span className="ms-2 text-xs text-muted">branch</span>
              )}
              <p className="text-muted">
                {[l?.place ?? "Place not mapped", l?.emirate]
                  .filter(Boolean)
                  .join(", ")}{" "}
                · {contacts}
              </p>
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="min-w-64 flex-1">
          <span className="mb-1 block text-xs text-muted">
            Reason (required)
          </span>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            placeholder="e.g. One chain with several branches"
          />
        </label>
        {g.status === "open" ? (
          <>
            <label>
              <span className="mb-1 block text-xs text-muted">
                Main business
              </span>
              <select
                value={head}
                onChange={(e) => setHead(e.target.value)}
                className="h-9 max-w-56 rounded border border-line-strong bg-white px-2"
              >
                {options}
              </select>
            </label>
            <Button
              size="sm"
              variant="secondary"
              disabled={!ready}
              onClick={() =>
                send({
                  action: "group.decide",
                  decision: "branch" satisfies GroupDecision,
                  head,
                })
              }
            >
              Branches of one business
            </Button>
            <Button
              size="sm"
              variant="quiet"
              disabled={!ready}
              onClick={() =>
                send({
                  action: "group.decide",
                  decision: "not_related" satisfies GroupDecision,
                })
              }
            >
              Not related
            </Button>
          </>
        ) : (
          <>
            <p className="me-2">
              <strong>{decision}</strong>{" "}
              <span className="text-muted">
                by {g.decidedBy} · {g.reason}
              </span>
            </p>
            <Button
              size="sm"
              variant="quiet"
              disabled={!ready}
              onClick={() => send({ action: "group.undo" })}
            >
              Undo
            </Button>
          </>
        )}
      </div>
      {g.shown.length >= 2 && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <label>
            <span className="mb-1 block text-xs text-muted">Keep</span>
            <select
              value={dup.keep}
              onChange={(e) => setDup({ ...dup, keep: e.target.value })}
              className="h-9 max-w-56 rounded border border-line-strong bg-white px-2"
            >
              {options}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs text-muted">
              is the same business as
            </span>
            <select
              value={dup.duplicate}
              onChange={(e) => setDup({ ...dup, duplicate: e.target.value })}
              className="h-9 max-w-56 rounded border border-line-strong bg-white px-2"
            >
              {options}
            </select>
          </label>
          <Button
            size="sm"
            variant="quiet"
            disabled={!ready || dup.keep === dup.duplicate}
            onClick={() =>
              send({
                action: "group.duplicate",
                keep: dup.keep,
                duplicate: dup.duplicate,
              })
            }
          >
            Mark as duplicate
          </Button>
        </div>
      )}
      {err && <p className="mt-2 text-danger">{err}</p>}
    </li>
  );
}
