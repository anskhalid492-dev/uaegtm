"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Panel, StatusBadge } from "@/components/ui";
import { adminPost } from "./api";

type Run = { kind: string; started_at: string; finished_at: string | null; status: string; summary: Record<string, number | string[]>; actor: string; when: string };
const LABEL: Record<string, string> = { privacy_sweep: "Privacy sweep", retention: "Retention", reconcile: "Reconciliation" };
const PURPOSE: Record<string, string> = {
  privacy_sweep: "Applies removal requests to data that already exists: erases suppressed contact values, withdraws suppressed records.",
  retention: "Deletes drafts of failed or cancelled normalisations after 30 days; erases contact values nothing links to.",
  reconcile: "Compares the identity and Local Business databases: missing or merged organisations, dangling links, batch counts.",
};
const TONE: Record<string, "ok" | "warn" | "error" | "neutral"> = { ok: "ok", issues: "warn", failed: "error", running: "neutral" };
const words = (k: string) => k.replace(/([A-Z])/g, " $1").toLowerCase();

export function IdentityChecks({ runs, available }: { runs: Run[]; available: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <Panel
      title="Identity checks"
      description="Run every night, and on demand. Results show counts and ids only."
      actions={
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || !available}
          onClick={async () => {
            setBusy(true);
            const r = await adminPost("/api/admin/datamgmt", { action: "identity.checks" });
            setBusy(false);
            setMsg(r.ok ? "Started. Results appear here when each check finishes." : r.error);
            router.refresh();
          }}
        >
          Run checks now
        </Button>
      }
    >
      {msg && <p className="mb-2 text-sm">{msg}</p>}
      <ul className="divide-y divide-line text-sm">
        {["privacy_sweep", "retention", "reconcile"].map((k) => {
          const r = runs.find((x) => x.kind === k);
          return (
            <li key={k} className="flex flex-wrap items-start justify-between gap-3 py-2">
              <span className="max-w-prose">
                <span className="font-medium">{LABEL[k]}</span>
                <span className="block text-muted">{PURPOSE[k]}</span>
                {r && (
                  <span className="block text-muted">
                    {r.when} by {r.actor}:{" "}
                    {Object.entries(r.summary)
                      .filter(([, v]) => typeof v === "number" || typeof v === "string")
                      .map(([key, v]) => `${words(key)} ${v}`)
                      .join(", ")}
                  </span>
                )}
              </span>
              <StatusBadge tone={r ? (TONE[r.status] ?? "neutral") : "neutral"}>{r ? r.status : "Never run"}</StatusBadge>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
