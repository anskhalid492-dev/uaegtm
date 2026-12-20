"use client";

// Admin → MCP: Overview, Connections, Usage, Configuration. Never shows tokens, secrets or contact values.
import { useState } from "react";
import { Button, Choice, ConfirmDialog, CopyValue, DataTable, Field, Input, Notice, Panel, StatCard, StatusBadge, Tabs, Textarea, type Column } from "@/components/ui";
import { formatUaeTime } from "@/lib/format";
import type { ConnectionRow, McpStats } from "@/lib/mcp/connections";
import { MCP_TOOLS, type McpSettings, type McpTool } from "@/lib/mcp/settings";

type Data = { settings: McpSettings; stats: McpStats; connections: ConnectionRow[] };
const KIND: Record<ConnectionRow["client_kind"], string> = { claude: "Claude", chatgpt: "ChatGPT", other: "Other MCP client" };
const n = (v: number | null | undefined) => (v ?? 0).toLocaleString("en-US");

async function api(method: "GET" | "PUT" | "POST", body?: unknown) {
  const res = await fetch("/api/admin/mcp", { method, headers: body ? { "content-type": "application/json" } : undefined, body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as Partial<Data> & { error?: string };
  return { ok: res.ok, data };
}

export function McpAdmin({ initial, url, env }: { initial: Data; url: string; env: string }) {
  const [d, setD] = useState(initial);
  const reload = async () => {
    const r = await api("GET");
    if (r.ok && r.data.settings && r.data.stats && r.data.connections) setD({ settings: r.data.settings, stats: r.data.stats, connections: r.data.connections });
  };
  const s = d.stats;
  const errRate = s.calls7d ? `${((s.errors7d / s.calls7d) * 100).toFixed(1)}%` : "—";
  return (
    <Tabs
      label="MCP sections"
      tabs={[
        {
          id: "overview",
          label: "Overview",
          content: (
            <div className="space-y-5">
              <Panel title="Status" actions={d.settings.enabled ? <StatusBadge tone="ok">On</StatusBadge> : <StatusBadge tone="neutral">Off</StatusBadge>}>
                <p className="text-sm text-muted">
                  {d.settings.enabled ? "Customers can connect assistants and tools work for connected workspaces." : "No new connections can be made and every tool call is refused."} Revealed contact values are{" "}
                  {d.settings.returnRevealedValues ? <strong>returned to assistants</strong> : "kept inside UAEGTM (not returned to assistants)"}.
                </p>
                <div className="mt-3 max-w-xl">
                  <CopyValue label="Copy server URL" value={url} />
                </div>
              </Panel>
              <div className="grid gap-3 sm:grid-cols-4">
                <StatCard label="Active connections" value={n(s.activeConnections)} />
                <StatCard label="Tool calls, last 7 days" value={n(s.calls7d)} hint={`${n(s.totalCalls)} in total`} />
                <StatCard label="Errors, last 7 days" value={n(s.errors7d)} />
                <StatCard label="Error rate, last 7 days" value={errRate} hint="Refusals (credits, permissions, limits) count as errors" />
              </div>
              <Panel title="Recent activity" description="The last 50 tool calls. Tool names and results only; no queries or contact values.">
                <DataTable
                  caption="Recent MCP tool calls"
                  rows={s.recent}
                  rowKey={(r) => `${r.created_at}-${r.tool}-${r.workspace_name}`}
                  empty={{ title: "No tool calls yet" }}
                  columns={[
                    { key: "at", header: "Time", render: (r) => formatUaeTime(r.created_at) },
                    { key: "tool", header: "Tool", mono: true, render: (r) => r.tool },
                    { key: "ws", header: "Workspace", render: (r) => r.workspace_name ?? "—" },
                    { key: "client", header: "Client", render: (r) => (r.client_kind ? KIND[r.client_kind as ConnectionRow["client_kind"]] : "—") },
                    { key: "ok", header: "Result", render: (r) => (r.ok ? <StatusBadge tone="ok">OK</StatusBadge> : <StatusBadge tone="warn">{r.error_code ?? "Error"}</StatusBadge>) },
                    { key: "credits", header: "Credits", align: "right", render: (r) => n(r.credits) },
                  ]}
                />
              </Panel>
            </div>
          ),
        },
        { id: "connections", label: "Connections", content: <Connections rows={d.connections} onChange={reload} /> },
        {
          id: "usage",
          label: "Usage",
          content: (
            <div className="space-y-5">
              <Panel title="By type, last 7 days">
                <DataTable
                  caption="MCP usage by type"
                  rows={s.byCategory7d}
                  rowKey={(r) => r.category}
                  empty={{ title: "No usage yet" }}
                  columns={[
                    { key: "c", header: "Type", render: (r) => r.category[0].toUpperCase() + r.category.slice(1) },
                    { key: "calls", header: "Calls", align: "right", sortValue: (r) => r.calls, render: (r) => n(r.calls) },
                    { key: "err", header: "Errors", align: "right", sortValue: (r) => r.errors, render: (r) => n(r.errors) },
                    { key: "cr", header: "Credits", align: "right", sortValue: (r) => r.credits, render: (r) => n(r.credits) },
                  ]}
                />
              </Panel>
              <Panel title="By tool, last 7 days">
                <DataTable
                  caption="MCP usage by tool"
                  rows={s.byTool7d}
                  rowKey={(r) => r.tool}
                  empty={{ title: "No usage yet" }}
                  columns={[
                    { key: "t", header: "Tool", mono: true, render: (r) => r.tool },
                    { key: "calls", header: "Calls", align: "right", sortValue: (r) => r.calls, render: (r) => n(r.calls) },
                    { key: "err", header: "Errors", align: "right", sortValue: (r) => r.errors, render: (r) => n(r.errors) },
                  ]}
                />
              </Panel>
              <Panel title="By workspace, last 7 days">
                <DataTable
                  caption="MCP usage by workspace"
                  rows={s.byWorkspace7d}
                  rowKey={(r) => r.workspace_id}
                  empty={{ title: "No usage yet" }}
                  columns={[
                    { key: "w", header: "Workspace", render: (r) => <a className="text-brand-green hover:underline" href={`/admin/workspaces/${r.workspace_id}`}>{r.workspace_name ?? r.workspace_id}</a> },
                    { key: "calls", header: "Calls", align: "right", sortValue: (r) => r.calls, render: (r) => n(r.calls) },
                    { key: "err", header: "Errors", align: "right", sortValue: (r) => r.errors, render: (r) => n(r.errors) },
                    { key: "cr", header: "Credits", align: "right", sortValue: (r) => r.credits, render: (r) => n(r.credits) },
                  ]}
                />
              </Panel>
            </div>
          ),
        },
        { id: "configuration", label: "Configuration", content: <Configuration settings={d.settings} env={env} url={url} onSaved={reload} /> },
      ]}
    />
  );
}

function Connections({ rows, onChange }: { rows: ConnectionRow[]; onChange: () => Promise<void> }) {
  const [target, setTarget] = useState<ConnectionRow | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const cols: Column<ConnectionRow>[] = [
    { key: "client", header: "Client", sortValue: (r) => r.client_name, render: (r) => (
      <div>
        <div className="font-medium">{r.client_name}</div>
        <div className="text-xs text-muted">{KIND[r.client_kind]}{r.client_domain ? `, ${r.client_domain}` : ", unverified"}</div>
      </div>
    ) },
    { key: "customer", header: "Customer", sortValue: (r) => r.user_email ?? "", render: (r) => r.user_email ?? r.user_id },
    { key: "ws", header: "Workspace", sortValue: (r) => r.workspace_name ?? "", render: (r) => <a className="text-brand-green hover:underline" href={`/admin/workspaces/${r.workspace_id}`}>{r.workspace_name ?? r.workspace_id}</a> },
    { key: "scopes", header: "Access", render: (r) => (JSON.parse(r.scopes) as string[]).map((x) => x.replace("uaegtm.", "")).join(", ") },
    { key: "created", header: "Connected", sortValue: (r) => r.created_at, render: (r) => formatUaeTime(r.created_at) },
    { key: "used", header: "Last used", sortValue: (r) => r.last_used_at ?? "", render: (r) => formatUaeTime(r.last_used_at) },
    { key: "calls", header: "Calls", align: "right", sortValue: (r) => r.calls, render: (r) => n(r.calls) },
    { key: "status", header: "Status", sortValue: (r) => r.status, render: (r) => (r.status === "active" ? <StatusBadge tone="ok">Active</StatusBadge> : <StatusBadge tone="neutral">Revoked</StatusBadge>) },
    { key: "act", header: "", render: (r) => (r.status === "active" ? <Button size="sm" variant="secondary" onClick={() => { setTarget(r); setReason(""); setMsg(null); }}>Revoke</Button> : <span className="text-xs text-muted">{formatUaeTime(r.revoked_at)}</span>) },
  ];
  return (
    <Panel title="Connections" description="Each connection is one customer, one workspace and one assistant. Revoking ends its access immediately.">
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <DataTable caption="MCP connections" rows={rows} rowKey={(r) => r.id} columns={cols} empty={{ title: "No connections yet", body: "Connections appear here when a customer connects an assistant." }} />
      <ConfirmDialog
        open={!!target}
        title={`Revoke ${target?.client_name ?? "connection"}?`}
        confirmLabel="Revoke connection"
        busy={busy}
        confirmDisabled={reason.trim().length < 10}
        onCancel={() => setTarget(null)}
        onConfirm={async () => {
          if (!target) return;
          setBusy(true);
          const r = await api("POST", { connectionId: target.id, reason });
          setBusy(false);
          setTarget(null);
          setMsg(r.ok ? { tone: "success", text: "Connection revoked." } : { tone: "error", text: r.data.error ?? "Couldn't revoke. Try again." });
          await onChange();
        }}
      >
        <p className="text-sm">{target?.user_email} in {target?.workspace_name} loses this assistant&rsquo;s access at once. They can connect again later.</p>
        <Field label="Reason" hint="10 to 500 characters. Recorded in the audit log." className="mt-3">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </ConfirmDialog>
    </Panel>
  );
}

const TOOL_LABEL: Record<McpTool, string> = {
  search_people: "Search people",
  search_companies: "Search companies",
  search_local_businesses: "Search local businesses",
  get_person_profile: "Person profile",
  get_company_profile: "Company profile",
  get_local_business_profile: "Local business profile",
  list_saved_lists: "List saved lists",
  get_list_records: "List records",
  create_list: "Create list",
  add_records_to_list: "Add records to list",
  analyze_list: "Analyse list",
  get_credit_balance: "Credit balance",
  get_credit_usage: "Credit usage",
  reveal_person_email: "Reveal email (charges credits after confirmation)",
  reveal_person_phone: "Reveal phone (charges credits after confirmation)",
  prepare_export: "Prepare export (charges credits after confirmation)",
};

function Configuration({ settings, env, url, onSaved }: { settings: McpSettings; env: string; url: string; onSaved: () => Promise<void> }) {
  const [v, setV] = useState(settings);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const changed = JSON.stringify(v) !== JSON.stringify(settings);
  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMsg(null);
        const r = await api("PUT", { settings: v, reason });
        setBusy(false);
        if (r.ok) {
          setReason("");
          setMsg({ tone: "success", text: "Settings saved." });
          await onSaved();
        } else setMsg({ tone: "error", text: r.data.error ?? "Couldn't save. Try again." });
      }}
    >
      <Panel title="Access">
        <div className="space-y-3">
          <Choice label="MCP on" description="Off: the consent page refuses new connections and every tool call is refused. Existing connections stay listed and work again when it's turned back on." checked={v.enabled} onChange={(e) => setV({ ...v, enabled: e.target.checked })} />
          <Choice
            label="Return revealed contact values to assistants"
            description="Keep off until legal review L3 is cleared. Off: a confirmed reveal still charges and unlocks the field inside UAEGTM, but the email or phone number is never sent to the assistant."
            checked={v.returnRevealedValues}
            onChange={(e) => setV({ ...v, returnRevealedValues: e.target.checked })}
          />
          {v.returnRevealedValues && <Notice tone="warn">Contact values will leave UAEGTM and reach the assistant&rsquo;s provider. Only turn this on after L3 is cleared and with founder approval.</Notice>}
        </div>
      </Panel>
      <Panel title="Allowed tools" description="Tools that aren't allowed are refused on the server, even for existing connections.">
        <div className="grid gap-2 sm:grid-cols-2">
          {MCP_TOOLS.map((t) => (
            <Choice key={t} label={TOOL_LABEL[t]} checked={v.allowedTools.includes(t)} onChange={(e) => setV({ ...v, allowedTools: e.target.checked ? [...v.allowedTools, t] : v.allowedTools.filter((x) => x !== t) })} />
          ))}
        </div>
      </Panel>
      <Panel title="Limits">
        <div className="flex flex-wrap gap-4">
          <Field label="Tool calls per connection per minute" hint="1 to 600. Searches also count toward the workspace search limit.">
            <Input type="number" min={1} max={600} value={v.callsPerMinute} onChange={(e) => setV({ ...v, callsPerMinute: Number(e.target.value) })} />
          </Field>
          <Field label="New app registrations per IP per hour" hint="1 to 100.">
            <Input type="number" min={1} max={100} value={v.registrationsPerHour} onChange={(e) => setV({ ...v, registrationsPerHour: Number(e.target.value) })} />
          </Field>
        </div>
      </Panel>
      <Panel title="Environment">
        <p className="text-sm text-muted">
          Environment: <strong>{env}</strong>. Server URL: <span className="font-mono">{url}</span>.{" "}
          {env !== "production" && "On staging, Cloudflare Access must let assistants reach /mcp, /oauth/token, /oauth/register and /.well-known/oauth-* only; the consent page and everything else stays behind Access."}
        </p>
      </Panel>
      <Panel title="Save">
        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
        <Field label="Reason for this change" hint="10 to 500 characters. Recorded in the audit log with the before and after settings.">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <Button type="submit" className="mt-3" disabled={busy || !changed || reason.trim().length < 10}>
          Save settings
        </Button>
      </Panel>
    </form>
  );
}
