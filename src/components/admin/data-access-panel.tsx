"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Choice, DataTable, Field, Input, Notice, Panel, type Column } from "@/components/ui";
import type { AccessSettings } from "@/lib/access/settings";

export type UsageRow = { workspaceId: string; name: string; emails: number; phones: number; exports: number; exportedRecords: number; last: string };
export type AuditRow = { id: number; at: string; actor: string; changes: string };
export type RecentExport = { id: string; created: string; workspace: string; user: string; what: string; excluded: number; credits: number; downloads: string; status: string };

type NumKey = Exclude<keyof AccessSettings, "revealsEnabled" | "exportsEnabled">;
const LIMITS: [NumKey, string, string][] = [
  ["maxBulkRevealRecords", "Bulk reveal limit (records)", "Most records one bulk reveal can cover. 1 to 1,000."],
  ["maxExportRecords", "Export limit (records)", "Most records in one export. 1 to 10,000."],
  ["exportsPerUserPerDay", "Exports per user per day", "0 blocks exports for everyone."],
  ["exportsPerWorkspacePerDay", "Exports per workspace per day", ""],
  ["concurrentDownloadsPerUser", "Downloads at once per user", "1 to 5."],
  ["concurrentDownloadsPerWorkspace", "Downloads at once per workspace", "1 to 20."],
  ["exportRequestsPerMinute", "Export requests per user per minute", "1 to 60."],
  ["redownloadDays", "Free re-download window (days)", "How long the same export can be downloaded again without a new charge. Its record list is deleted afterwards. 1 to 7."],
];

const n = (v: number) => v.toLocaleString("en-US");

export function DataAccessPanel({ initial, usage, audit, recent }: { initial: AccessSettings; usage: UsageRow[]; audit: AuditRow[]; recent: RecentExport[] }) {
  const router = useRouter();
  const [reveals, setReveals] = useState(initial.revealsEnabled);
  const [exportsOn, setExportsOn] = useState(initial.exportsEnabled);
  const [v, setV] = useState<Record<NumKey, string>>(Object.fromEntries(LIMITS.map(([k]) => [k, String(initial[k])])) as Record<NumKey, string>);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const body = { revealsEnabled: reveals, exportsEnabled: exportsOn, ...Object.fromEntries(LIMITS.map(([k]) => [k, Number(v[k])])) };
    const res = await fetch("/api/admin/data-access", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!res.ok) return setMsg({ tone: "error", text: data.error ?? "Couldn't save. Try again." });
    setMsg({ tone: "success", text: "Saved. Changes apply to the next request." });
    router.refresh();
  }

  const usageCols: Column<UsageRow>[] = [
    { key: "name", header: "Workspace", sortValue: (r) => r.name, render: (r) => <span className="font-medium">{r.name}</span> },
    { key: "emails", header: "Emails revealed", align: "right", sortValue: (r) => r.emails, render: (r) => n(r.emails) },
    { key: "phones", header: "Phones revealed", align: "right", sortValue: (r) => r.phones, render: (r) => n(r.phones) },
    { key: "exports", header: "Exports", align: "right", sortValue: (r) => r.exports, render: (r) => n(r.exports) },
    { key: "records", header: "Records exported", align: "right", sortValue: (r) => r.exportedRecords, render: (r) => n(r.exportedRecords) },
    { key: "last", header: "Last reveal (UAE)", sortValue: (r) => r.last, render: (r) => r.last },
  ];
  const recentCols: Column<RecentExport>[] = [
    { key: "created", header: "Created (UAE)", render: (r) => r.created },
    { key: "workspace", header: "Workspace", sortValue: (r) => r.workspace, render: (r) => r.workspace },
    { key: "user", header: "User", sortValue: (r) => r.user, render: (r) => r.user },
    { key: "what", header: "Contents", render: (r) => r.what },
    { key: "excluded", header: "Left out", align: "right", render: (r) => n(r.excluded) },
    { key: "credits", header: "Credits", align: "right", sortValue: (r) => r.credits, render: (r) => n(r.credits) },
    { key: "downloads", header: "Downloads", render: (r) => r.downloads },
    { key: "status", header: "Status", render: (r) => (r.status === "expired" ? "Expired (record list deleted)" : r.status === "downloaded" ? "Downloaded" : "Confirmed") },
  ];
  const auditCols: Column<AuditRow>[] = [
    { key: "at", header: "When (UAE)", render: (r) => r.at },
    { key: "actor", header: "By", render: (r) => r.actor },
    { key: "changes", header: "Changes", render: (r) => r.changes },
  ];

  return (
    <div className="space-y-6">
      <Panel title="Switches and limits">
        <form onSubmit={save} noValidate className="space-y-5 p-4">
          <div className="space-y-3">
            <Choice label="Reveals on" description="Customers can unlock masked emails and phone numbers with credits." checked={reveals} onChange={(e) => setReveals(e.target.checked)} />
            <Choice label="Exports on" description="Customers can export records as CSV, streamed and never stored." checked={exportsOn} onChange={(e) => setExportsOn(e.target.checked)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {LIMITS.map(([k, label, hint]) => (
              <Field key={k} label={label} hint={hint || undefined}>
                <Input type="number" inputMode="numeric" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
              </Field>
            ))}
          </div>
          {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
          <Button type="submit" variant="primary" busy={busy}>
            Save settings
          </Button>
        </form>
      </Panel>
      <Panel title="Usage, last 30 days" description="Counts only. Contact values are never shown here.">
        <DataTable caption="Reveal and export usage per workspace, last 30 days" columns={usageCols} rows={usage} rowKey={(r) => r.workspaceId} empty={{ title: "No reveals or exports yet", body: "Usage appears here once a workspace reveals a field or exports records." }} />
      </Panel>
      <Panel title="Recent exports" description="The last 50 exports on the platform, for spotting unusual activity. Metadata only: no record identifiers, values or files.">
        <DataTable caption="Recent exports" columns={recentCols} rows={recent} rowKey={(r) => r.id} empty={{ title: "No exports yet", body: "Exports appear here when customers confirm them." }} />
      </Panel>
      <Panel title="Settings history" description="The last 20 changes to this page.">
        <DataTable caption="Changes to reveal and export settings" columns={auditCols} rows={audit} rowKey={(r) => String(r.id)} empty={{ title: "No changes yet", body: "Saved changes appear here with who made them." }} />
      </Panel>
    </div>
  );
}
