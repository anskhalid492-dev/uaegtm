"use client";

// Admin → Google Sheets: Overview (switch, setup, stats), Deliveries (failures, refunds), Connections.
// Never shows tokens, spreadsheet contents or contact values.
import { useState } from "react";
import { Button, Choice, ConfirmDialog, CopyValue, DataTable, Field, Notice, Panel, StatCard, StatusBadge, Tabs, Textarea } from "@/components/ui";
import type { StatusTone } from "@/components/ui/badge";
import { formatUaeTime } from "@/lib/format";
import type { AdminConnection, AdminDelivery, SheetsStats } from "@/lib/integrations/google/admin";
import type { GoogleSheetsSettings } from "@/lib/integrations/google/settings";

type Data = { settings: GoogleSheetsSettings; configured: boolean; stats: SheetsStats; deliveries: AdminDelivery[]; connections: AdminConnection[] };
const n = (v: number | null | undefined) => (v ?? 0).toLocaleString("en-US");
const STATUS: Record<string, { tone: StatusTone; label: string }> = {
  queued: { tone: "pending", label: "Queued" },
  writing: { tone: "info", label: "Writing" },
  delivered: { tone: "ok", label: "Delivered" },
  failed: { tone: "error", label: "Failed" },
};
const MODE: Record<string, string> = { new_spreadsheet: "New spreadsheet", new_sheet: "New sheet", append: "Added below", replace: "Replaced sheet" };

async function api(method: "GET" | "PUT" | "POST", body?: unknown) {
  const res = await fetch("/api/admin/google-sheets", { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as Partial<Data> & { error?: string };
  return { ok: res.ok, data };
}

export function SheetsAdmin({ initial, env, callback }: { initial: Data; env: string; callback: string }) {
  const [d, setD] = useState(initial);
  const reload = async () => {
    const r = await api("GET");
    if (r.ok && r.data.settings && r.data.stats) setD(r.data as Data);
  };
  const s = d.stats;
  return (
    <Tabs
      label="Google Sheets sections"
      tabs={[
        {
          id: "overview",
          label: "Overview",
          content: (
            <div className="space-y-5">
              <Switch settings={d.settings} configured={d.configured} env={env} onSaved={reload} />
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <StatCard label="Connected members" value={n(s.activeConnections)} />
                <StatCard label="Exports, last 7 days" value={n(s.exports7d)} />
                <StatCard label="Delivered, last 7 days" value={n(s.delivered7d)} />
                <StatCard label="Failed, last 7 days" value={n(s.failed7d)} />
                <StatCard label="Waiting or writing" value={n(s.pending)} />
                <StatCard label="Rows written, last 7 days" value={n(s.rows7d)} />
              </div>
              <Panel title="Google Cloud setup" description="Separate OAuth clients for staging and production. Credentials live only in Worker secrets.">
                <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
                  <li>
                    Secrets: <span className="font-mono">GOOGLE_SHEETS_CLIENT_ID</span>, <span className="font-mono">GOOGLE_SHEETS_CLIENT_SECRET</span> —{" "}
                    {d.configured ? <StatusBadge tone="ok">Set</StatusBadge> : <StatusBadge tone="warn">Not set</StatusBadge>}
                  </li>
                  <li>Scopes: drive.file (only files UAEGTM creates or the member picks), openid, email.</li>
                  <li>Authorised redirect URI:</li>
                </ul>
                <div className="mt-2 max-w-xl">
                  <CopyValue label="Copy redirect URI" value={callback} />
                </div>
              </Panel>
            </div>
          ),
        },
        { id: "deliveries", label: "Deliveries", content: <Deliveries rows={d.deliveries} onChange={reload} /> },
        { id: "connections", label: "Connections", content: <Connections rows={d.connections} onChange={reload} /> },
      ]}
    />
  );
}

function Switch({ settings, configured, env, onSaved }: { settings: GoogleSheetsSettings; configured: boolean; env: string; onSaved: () => Promise<void> }) {
  const [on, setOn] = useState(settings.enabled);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  return (
    <Panel title="Status" actions={settings.enabled ? <StatusBadge tone="ok">On</StatusBadge> : <StatusBadge tone="neutral">Off</StatusBadge>}>
      <form
        className="space-y-3"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setMsg(null);
          const r = await api("PUT", { settings: { enabled: on }, reason });
          setBusy(false);
          if (r.ok) {
            setReason("");
            setMsg({ tone: "success", text: "Saved." });
            await onSaved();
          } else setMsg({ tone: "error", text: r.data.error ?? "Couldn't save. Try again." });
        }}
      >
        <Choice
          label="Google Sheets exports on"
          description="Off: members can't connect or export to Google Sheets, and waiting deliveries pause (they continue when it's back on). Disconnecting stays possible."
          checked={on}
          onChange={(e) => setOn(e.target.checked)}
        />
        {!configured && <Notice tone="warn">Google OAuth credentials aren&rsquo;t set for this environment, so customers still can&rsquo;t connect even when this is on.</Notice>}
        {env === "production" && <Notice tone="warn">Production stays locked until the founder approves the launch.</Notice>}
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <Field label="Reason for this change" hint="10 to 500 characters. Recorded in the audit log.">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <Button type="submit" disabled={busy || on === settings.enabled || reason.trim().length < 10}>
          Save
        </Button>
      </form>
    </Panel>
  );
}

function Deliveries({ rows, onChange }: { rows: AdminDelivery[]; onChange: () => Promise<void> }) {
  const [target, setTarget] = useState<AdminDelivery | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  return (
    <Panel title="Deliveries" description="The latest 200. A failed delivery is never refunded automatically: the fields stay unlocked and the member can retry or download the CSV free for 7 days. Refund only in exceptional cases.">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <DataTable
        caption="Google Sheets deliveries"
        rows={rows}
        rowKey={(r) => r.export_id}
        empty={{ title: "No Google Sheets exports yet" }}
        columns={[
          { key: "at", header: "Created", render: (r) => formatUaeTime(r.created_at) },
          { key: "ws", header: "Workspace", render: (r) => r.workspace_name ?? "—" },
          { key: "who", header: "Member", render: (r) => r.user_email ?? "—" },
          { key: "kind", header: "Records", render: (r) => `${n(r.records)} ${r.kind}` },
          { key: "mode", header: "Destination", render: (r) => MODE[r.mode] ?? r.mode },
          { key: "status", header: "Status", render: (r) => <StatusBadge tone={STATUS[r.status]?.tone ?? "neutral"}>{STATUS[r.status]?.label ?? r.status}</StatusBadge> },
          { key: "rows", header: "Rows written", align: "right", render: (r) => `${n(r.rows_written)}${r.rows_left_out ? ` (${n(r.rows_left_out)} left out)` : ""}` },
          { key: "err", header: "Error", mono: true, render: (r) => r.last_error ?? "—" },
          { key: "credits", header: "Credits", align: "right", render: (r) => (r.refunded_at ? <StatusBadge tone="neutral">Refunded</StatusBadge> : n(r.credits)) },
          {
            key: "act",
            header: "",
            render: (r) =>
              r.credits > 0 && !r.refunded_at ? (
                <Button variant="secondary" size="sm" onClick={() => (setReason(""), setTarget(r))}>
                  Refund
                </Button>
              ) : null,
          },
        ]}
      />
      <ConfirmDialog
        open={!!target}
        title={`Refund ${n(target?.credits)} credits?`}
        confirmLabel="Refund credits"
        busy={busy}
        confirmDisabled={reason.trim().length < 10}
        onCancel={() => setTarget(null)}
        onConfirm={async () => {
          if (!target) return;
          setBusy(true);
          const r = await api("POST", { action: "refund", exportId: target.export_id, workspaceId: target.workspace_id, reason, idempotencyKey: `sheets-refund-${target.export_id}` });
          setBusy(false);
          setTarget(null);
          setMsg(r.ok ? { tone: "success", text: "Credits refunded." } : { tone: "error", text: r.data.error ?? "Couldn't refund. Try again." });
          await onChange();
        }}
      >
        <p className="text-sm">The credits go back to {target?.workspace_name}. The unlocked fields stay unlocked. Use this only for exceptional cases.</p>
        <Field label="Reason" hint="10 to 500 characters. Recorded with the refund in the credit history and audit log." className="mt-3">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </ConfirmDialog>
    </Panel>
  );
}

function Connections({ rows, onChange }: { rows: AdminConnection[]; onChange: () => Promise<void> }) {
  const [target, setTarget] = useState<AdminConnection | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  return (
    <Panel title="Connections" description="One Google account per member per workspace. Tokens are stored encrypted and never shown.">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <DataTable
        caption="Google Sheets connections"
        rows={rows}
        rowKey={(r) => r.id}
        empty={{ title: "No connections yet" }}
        columns={[
          { key: "ws", header: "Workspace", render: (r) => r.workspace_name ?? "—" },
          { key: "who", header: "Member", render: (r) => r.user_email ?? "—" },
          { key: "g", header: "Google account", render: (r) => r.google_email ?? "—" },
          { key: "status", header: "Status", render: (r) => <StatusBadge tone={r.status === "active" ? "ok" : r.status === "invalid" ? "warn" : "neutral"}>{r.status === "active" ? "Connected" : r.status === "invalid" ? "Needs reconnecting" : "Disconnected"}</StatusBadge> },
          { key: "since", header: "Connected", render: (r) => formatUaeTime(r.created_at) },
          { key: "ok", header: "Last used", render: (r) => (r.last_ok_at ? formatUaeTime(r.last_ok_at) : "—") },
          {
            key: "act",
            header: "",
            render: (r) =>
              r.status === "active" ? (
                <Button variant="secondary" size="sm" onClick={() => (setReason(""), setTarget(r))}>
                  Disconnect
                </Button>
              ) : null,
          },
        ]}
      />
      <ConfirmDialog
        open={!!target}
        title="Disconnect this Google account?"
        confirmLabel="Disconnect"
        busy={busy}
        confirmDisabled={reason.trim().length < 10}
        onCancel={() => setTarget(null)}
        onConfirm={async () => {
          if (!target) return;
          setBusy(true);
          const r = await api("POST", { action: "disconnect", connectionId: target.id, reason });
          setBusy(false);
          setTarget(null);
          setMsg(r.ok ? { tone: "success", text: "Disconnected." } : { tone: "error", text: r.data.error ?? "Couldn't disconnect. Try again." });
          await onChange();
        }}
      >
        <p className="text-sm">{target?.user_email} in {target?.workspace_name} can&rsquo;t export to Google Sheets until they connect again. Waiting deliveries for this connection will fail.</p>
        <Field label="Reason" hint="10 to 500 characters. Recorded in the audit log." className="mt-3">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </ConfirmDialog>
    </Panel>
  );
}
