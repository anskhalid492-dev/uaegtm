"use client";

import Link from "next/link";
import { DataTable, Panel, StatusBadge } from "@/components/ui";
import type { TrialAttemptRow } from "@/lib/credits/trials";
import { formatUaeTime } from "@/lib/format";

const OUTCOME: Record<string, [string, "ok" | "warn" | "neutral"]> = {
  granted: ["Granted", "ok"],
  override: ["Override", "ok"],
  denied_person: ["Denied: already had a trial", "warn"],
  denied_domain: ["Denied: domain already had a trial", "warn"],
  disabled: ["Trials off", "neutral"],
};

export function TrialTables({ attempts, suspicious }: { attempts: TrialAttemptRow[]; suspicious: { email_domain: string; attempts: number; denied: number; last_at: string }[] }) {
  return (
    <>
      <Panel title="Possible trial abuse" description="Email domains with two or more refused trials.">
        <DataTable
          caption="Possible trial abuse"
          rows={suspicious}
          rowKey={(r) => r.email_domain}
          empty={{ title: "Nothing suspicious", body: "Domains with repeated refused trials appear here." }}
          columns={[
            { key: "d", header: "Domain", render: (r) => r.email_domain },
            { key: "a", header: "Attempts", align: "right", render: (r) => r.attempts },
            { key: "x", header: "Refused", align: "right", render: (r) => r.denied },
            { key: "l", header: "Last attempt", render: (r) => formatUaeTime(r.last_at) },
          ]}
        />
      </Panel>
      <Panel title="Trial decisions">
        <DataTable
          caption="Trial decisions"
          rows={attempts}
          rowKey={(r) => r.id}
          empty={{ title: "No trial decisions yet", body: "Each automatic decision and each override is recorded here." }}
          columns={[
            { key: "at", header: "When", render: (r) => formatUaeTime(r.created_at) },
            { key: "ws", header: "Workspace", render: (r) => <Link href={`/admin/credits/workspaces/${r.workspace_id}`} className="underline underline-offset-4">{r.workspace_name}</Link> },
            { key: "who", header: "Person", render: (r) => r.user_email ?? "—" },
            { key: "o", header: "Outcome", render: (r) => <StatusBadge tone={OUTCOME[r.outcome]?.[1] ?? "neutral"}>{OUTCOME[r.outcome]?.[0] ?? r.outcome}</StatusBadge> },
            { key: "by", header: "Decided by", render: (r) => (r.decided_by ? `${r.decided_by}${r.reason ? `: ${r.reason}` : ""}` : "Automatic") },
          ]}
        />
      </Panel>
    </>
  );
}
