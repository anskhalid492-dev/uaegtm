"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Input, StatusBadge } from "@/components/ui";
import type { Candidate, Decision, Side } from "@/lib/identity/review";
import { adminPost } from "./api";

export type CardLabels = { kind: string; signals: string[]; decision: string | null; a: SideLabels | null; b: SideLabels | null };
export type SideLabels = { place: string | null; emirate: string | null; category: string | null; source: string };

function SideView({ side, l, title }: { side: Side | null; l: SideLabels | null; title: string }) {
  if (!side || !l) return <div className="text-muted">{title}: record no longer exists</div>;
  const contacts = Object.entries(side.contacts).map(([k, n]) => `${n} ${k}`).join(", ") || "no contacts";
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted">{title}</p>
      <a href={`/admin/local-businesses/${side.id}`} className="font-medium hover:underline">{side.name}</a>
      <p className="text-muted">{[l.place ?? "Place not mapped", l.emirate].filter(Boolean).join(", ")}</p>
      <p className="text-muted">{l.category ?? "No category"} · {contacts}</p>
      <p className="text-xs text-muted">{l.source}{side.duplicateOf ? " · marked duplicate" : ""}</p>
    </div>
  );
}

export function MatchCard({ c, labels }: { c: Candidate; labels: CardLabels }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const send = async (body: Record<string, unknown>) => {
    setBusy(true);
    setErr(null);
    const r = await adminPost("/api/admin/datamgmt", { ...body, id: c.id, reason });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setReason("");
    router.refresh();
  };
  const decide = (decision: Decision) => send({ action: "match.decide", decision });
  const ready = reason.trim().length >= 3 && !busy;
  return (
    <li className="rounded border border-line p-4 text-sm">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <StatusBadge tone={c.kind === "conflicting_identity" ? "warn" : "neutral"}>{labels.kind}</StatusBadge>
        <span className="text-muted">Confidence {Math.round(c.confidence * 100)}%</span>
        <span className="text-muted">· {labels.signals.join(" · ")}</span>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <SideView side={c.a} l={labels.a} title="Record A" />
        <SideView side={c.b} l={labels.b} title="Record B" />
      </div>
      {c.status === "open" ? (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="min-w-64 flex-1">
            <span className="mb-1 block text-xs text-muted">Reason (required)</span>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder="e.g. Same listing posted twice" />
          </label>
          <Button size="sm" variant="secondary" disabled={!ready} onClick={() => decide("duplicate")}>Same business</Button>
          <Button size="sm" variant="secondary" disabled={!ready} onClick={() => decide("branch")}>Branches</Button>
          <Button size="sm" variant="quiet" disabled={!ready} onClick={() => decide("not_related")}>Not related</Button>
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap items-end justify-between gap-2">
          <p>
            <strong>{labels.decision}</strong> <span className="text-muted">by {c.decidedBy} · {c.reason}</span>
          </p>
          <span className="flex items-end gap-2">
            <label>
              <span className="mb-1 block text-xs text-muted">Reason to undo</span>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
            </label>
            <Button size="sm" variant="quiet" disabled={!ready} onClick={() => send({ action: "match.undo" })}>Undo</Button>
          </span>
        </div>
      )}
      {err && <p className="mt-2 text-danger">{err}</p>}
    </li>
  );
}
