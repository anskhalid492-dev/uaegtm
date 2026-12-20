"use client";

// Settings → Integrations (founder layout, 2026-12-20): a summary row, then one card per integration.
// Every status shown is real (this member's Google connection, the workspace's Slack, MCP connections);
// nothing is connected by a button that only looks connected. All checks happen again on the server.

import { CircleCheck, ExternalLink, FileText, Link2, Network } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, ConfirmDialog, CopyValue, Drawer, Icon, Notice, cx, useToast } from "@/components/ui";
import { formatTimeFor } from "@/lib/account/preferences-shared";
import type { Policy } from "@/lib/workspaces/policies";
import { SlackForm } from "./slack";

export type McpConnectionView = { id: string; clientName: string; clientKind: "claude" | "chatgpt" | "other"; clientDomain: string | null; userEmail: string | null; mine: boolean; createdAt: string; lastUsedAt: string | null; scopes: string[] };
export type SheetsView = { available: boolean; reason: string | null; connected: boolean; email: string | null; since: string | null; problem: "reconnect" | null; canConnect: boolean };

const LOGO = { sheets: "/integrations/google-sheets.png", slack: "/integrations/slack.png", claude: "/integrations/claude.png", chatgpt: "/integrations/chatgpt.png" } as const;

function Logo({ src, size = 56 }: { src: string; size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-xl border border-line bg-white" style={{ width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- small static brand files supplied by the founder */}
      <img src={src} alt="" width={size * 0.6} height={size * 0.6} className="object-contain" style={{ width: size * 0.6, height: size * 0.6 }} />
    </span>
  );
}

function GlyphTile({ icon }: { icon: typeof Network }) {
  return (
    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl border border-[#cfe6d8] bg-[#f1f8f4] text-brand-green">
      <Icon icon={icon} className="h-7 w-7" />
    </span>
  );
}

type Tone = "off" | "on" | "warn";
function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-1.5 text-[13.5px] font-medium",
        tone === "on" ? "bg-[#e3f1e8] text-[#0b5d2e]" : tone === "warn" ? "bg-warn-tint text-warn" : "border border-line bg-white text-ink",
      )}
    >
      <span aria-hidden className={cx("h-2 w-2 rounded-full", tone === "on" ? "bg-brand-green" : tone === "warn" ? "bg-warn" : "bg-subtle")} />
      {children}
    </span>
  );
}

function Card({ logo, title, status, children, actions }: { logo: React.ReactNode; title: string; status: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col rounded-2xl border border-line bg-white p-6">
      <header className="flex items-center gap-4 border-b border-line pb-5">
        {logo}
        <h2 className="min-w-0 flex-1 text-[22px] font-bold tracking-[-0.01em]">{title}</h2>
        {status}
      </header>
      <div className="flex-1 pt-5">{children}</div>
      {actions && <div className="mt-6 flex flex-wrap gap-3">{actions}</div>}
    </section>
  );
}

function Features({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-x-6 gap-y-2.5">
      {items.map((t) => (
        <li key={t} className="inline-flex items-center gap-2 text-[14px]">
          <Icon icon={CircleCheck} className="h-[18px] w-[18px] text-brand-green" />
          {t}
        </li>
      ))}
    </ul>
  );
}

const primary = "inline-flex h-11 items-center gap-2 rounded-lg bg-brand-green px-5 text-[15px] font-semibold text-white hover:bg-brand-green-hover disabled:cursor-not-allowed disabled:opacity-60";
const outline = "inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-white px-5 text-[15px] font-medium text-ink hover:border-[#8cc5a3]";

function GuideButton({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={outline} onClick={() => setOpen(true)}>
        View guide
        <Icon icon={ExternalLink} className="h-4 w-4" />
      </button>
      <Drawer open={open} title={title} onClose={() => setOpen(false)}>
        <div className="space-y-4 text-sm">{children}</div>
      </Drawer>
    </>
  );
}

export function Summary({ total, connected, builtIn }: { total: number; connected: number; builtIn: number }) {
  const box = (icon: typeof Network, value: number, label: string) => (
    <div className="flex items-center gap-4 rounded-2xl border border-line bg-white px-5 py-4">
      <span className="grid h-12 w-12 place-items-center rounded-xl border border-line text-brand-green">
        <Icon icon={icon} className="h-6 w-6" />
      </span>
      <span className="text-[28px] font-bold tabular-nums">{value}</span>
      <span className="text-[17px]">{label}</span>
    </div>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {box(Network, total, total === 1 ? "Integration" : "Integrations")}
      {box(Link2, connected, "Connected")}
      {box(FileText, builtIn, "Built-in")}
    </div>
  );
}

// ── Google Sheets ──────────────────────────────────────────────────────────────────────────────────

export function GoogleSheetsCard({ workspaceId, view, flag }: { workspaceId: string; view: SheetsView; flag: string | null }) {
  const router = useRouter();
  const { toast } = useToast();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const status = !view.available && !view.connected ? <Pill tone="off">Not available</Pill> : view.connected ? <Pill tone="on">Connected</Pill> : view.problem ? <Pill tone="warn">Reconnect needed</Pill> : <Pill tone="off">Not connected</Pill>;
  const message: Record<string, { tone: "success" | "warn" | "error"; text: string }> = {
    connected: { tone: "success", text: "Google Sheets is connected." },
    cancelled: { tone: "warn", text: "Google Sheets wasn't connected (you cancelled on Google's page)." },
    scope: { tone: "warn", text: "Google Sheets needs permission to create and edit the spreadsheets UAEGTM makes. Connect again and allow it." },
    failed: { tone: "error", text: "Connecting didn't work. Try again." },
    expired: { tone: "warn", text: "That sign-in took too long or was already used. Connect again." },
    unavailable: { tone: "warn", text: "Google Sheets isn't available for your account right now." },
  };
  const m = flag ? message[flag] : null;
  return (
    <Card
      logo={<Logo src={LOGO.sheets} />}
      title="Google Sheets"
      status={status}
      actions={
        <>
          {view.connected ? (
            <Button variant="secondary" className="h-11 px-5" onClick={() => setConfirm(true)}>
              Disconnect
            </Button>
          ) : (
            <form method="POST" action="/api/integrations/google-sheets/connect">
              <input type="hidden" name="workspaceId" value={workspaceId} />
              <input type="hidden" name="back" value="/app/settings/integrations" />
              <button type="submit" className={primary} disabled={!view.available || !view.canConnect}>
                <Icon icon={Link2} className="h-5 w-5" />
                {view.problem ? "Reconnect Google Sheets" : "Connect Google Sheets"}
              </button>
            </form>
          )}
          <GuideButton title="Export to Google Sheets">
            <p>Send any export straight to your own Google Drive instead of downloading a CSV. It&rsquo;s the same export: the same cost, the same records and the same 7-day free re-download.</p>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>Choose Connect Google Sheets and sign in with your Google account.</li>
              <li>In People, Companies, Local businesses or a list, choose Export, then Google Sheets.</li>
              <li>Pick a new spreadsheet, or an existing one (add a new sheet, add below its rows, or replace a sheet after you confirm).</li>
              <li>Follow progress on the Exports page, and open the spreadsheet from there.</li>
            </ol>
            <p className="font-medium">What UAEGTM can access</p>
            <p className="text-muted">Only spreadsheets UAEGTM creates for you and ones you pick yourself. It can&rsquo;t see the rest of your Drive. Your connection is yours alone: teammates connect their own Google accounts.</p>
            <p className="font-medium">If something goes wrong</p>
            <p className="text-muted">Nothing is charged twice. Retry from the Exports page, or download the same export as CSV for free within 7 days.</p>
          </GuideButton>
        </>
      }
    >
      <Features items={["Export people", "Export companies", "Export local businesses", "Export lists"]} />
      {view.connected && (
        <p className="mt-4 text-[13.5px] text-muted">
          Connected as <strong className="text-ink">{view.email ?? "your Google account"}</strong>
          {view.since ? ` since ${formatTimeFor(view.since)}` : ""}. Only you can export with this account.
        </p>
      )}
      {!view.available && view.reason && <p className="mt-4 text-[13.5px] text-muted">{view.reason}</p>}
      {view.problem && <p className="mt-4 text-[13.5px] text-muted">Google access for {view.email ?? "your account"} expired or was removed. Reconnect to keep exporting.</p>}
      {m && (
        <div className="mt-4">
          <Notice tone={m.tone}>{m.text}</Notice>
        </div>
      )}
      <ConfirmDialog
        open={confirm}
        title="Disconnect Google Sheets?"
        confirmLabel="Disconnect"
        busy={busy}
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          setBusy(true);
          const r = await act({ action: "sheets.disconnect", workspaceId });
          setBusy(false);
          setConfirm(false);
          toast(r.ok ? { title: "Google Sheets disconnected" } : { title: r.error, tone: "info" });
          router.refresh();
        }}
      >
        <p className="text-sm">UAEGTM loses access to your Google account. Spreadsheets already exported stay in your Drive. Exports still being sent to Google Sheets will stop; you can download them as CSV from Exports.</p>
      </ConfirmDialog>
    </Card>
  );
}

// ── Slack ──────────────────────────────────────────────────────────────────────────────────────────

export function SlackCard({ workspaceId, slack, canManage }: { workspaceId: string; slack: Policy["slack"]; canManage: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Card
      logo={<Logo src={LOGO.slack} />}
      title="Slack"
      status={slack.connected ? <Pill tone="on">Connected</Pill> : <Pill tone="off">Not connected</Pill>}
      actions={
        <>
          <button type="button" className={primary} onClick={() => setOpen(true)} disabled={!canManage && !slack.connected}>
            <Icon icon={Link2} className="h-5 w-5" />
            {slack.connected ? "Manage Slack" : "Connect Slack"}
          </button>
          <GuideButton title="Slack notifications">
            <p>Post workspace notifications to a Slack channel: low credit balance, team changes and credit purchases.</p>
            <ol className="list-decimal space-y-1.5 pl-5">
              <li>In Slack, create an app (or use an existing one) and turn on Incoming Webhooks.</li>
              <li>Add a webhook to the channel you want, and copy its address (it starts with https://hooks.slack.com/services/).</li>
              <li>Here, choose Connect Slack, paste the address and pick what to post about.</li>
              <li>Send a test message to check it.</li>
            </ol>
            <p className="text-muted">The address is stored encrypted and never shown again. Only the workspace owner can connect or change it.</p>
          </GuideButton>
        </>
      }
    >
      <Features items={["Workspace notifications"]} />
      {slack.connected && slack.lastError && (
        <div className="mt-4">
          <Notice tone="warn">{slack.lastError}</Notice>
        </div>
      )}
      {!canManage && !slack.connected && <p className="mt-4 text-[13.5px] text-muted">Only the workspace owner can connect Slack.</p>}
      <Drawer open={open} title="Slack" onClose={() => setOpen(false)}>
        <SlackForm workspaceId={workspaceId} slack={slack} canManage={canManage} onDone={() => setOpen(false)} />
      </Drawer>
    </Card>
  );
}

// ── AI assistants (MCP) ──────────────────────────────────────────────────────────────────────────────

const KIND = { claude: "Claude", chatgpt: "ChatGPT", other: "MCP client" } as const;

export function McpCard({ workspaceId, enabled, url, connections, showAll }: { workspaceId: string; enabled: boolean; url: string; connections: McpConnectionView[]; showAll: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [target, setTarget] = useState<McpConnectionView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <Card
      logo={<GlyphTile icon={Network} />}
      title="AI Assistants (MCP)"
      status={!enabled ? <Pill tone="off">Not available</Pill> : connections.length ? <Pill tone="on">{connections.length} connected</Pill> : <Pill tone="off">Not connected</Pill>}
    >
      {!enabled ? (
        <p className="text-[14px] text-muted">Connecting AI assistants isn&rsquo;t available for your account yet.</p>
      ) : (
        <div className="space-y-4">
          {connections.length === 0 ? (
            <p className="text-[14px] text-muted">No assistants connected. Add the server URL below in Claude or ChatGPT, then sign in to UAEGTM when they ask.</p>
          ) : (
            <ul className="divide-y divide-line">
              {connections.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-4 py-3.5">
                  {c.clientKind === "other" ? <GlyphTile icon={Network} /> : <Logo src={LOGO[c.clientKind]} size={44} />}
                  <div className="min-w-0 flex-1">
                    <p className="text-[16px] font-semibold">{c.clientKind === "other" ? c.clientName : KIND[c.clientKind]}</p>
                    <p className="text-xs text-muted">
                      {showAll && c.userEmail ? `${c.userEmail} · ` : ""}
                      {c.lastUsedAt ? `Last used ${formatTimeFor(c.lastUsedAt)}` : `Connected ${formatTimeFor(c.createdAt)}`}
                    </p>
                  </div>
                  <Pill tone="on">Connected</Pill>
                  <Button
                    variant="secondary"
                    className="h-10 px-5"
                    onClick={() => {
                      setError(null);
                      setTarget(c);
                    }}
                  >
                    Disconnect
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line px-4 py-3">
            <span className="text-[14px] font-semibold">Server URL</span>
            <span className="min-w-0 flex-1 truncate font-mono text-[13.5px] text-muted">{url}</span>
            <CopyValue label="Copy server URL" value={url} iconOnly />
          </div>
          <p className="text-xs text-muted">Assistants see only what your role can see in the workspace you choose. Reveals and exports always ask you to confirm the credit cost first.</p>
        </div>
      )}
      <ConfirmDialog
        open={!!target}
        title={`Disconnect ${target ? (target.clientKind === "other" ? target.clientName : KIND[target.clientKind]) : "assistant"}?`}
        confirmLabel="Disconnect"
        busy={busy}
        onCancel={() => setTarget(null)}
        onConfirm={async () => {
          if (!target) return;
          setBusy(true);
          const res = await fetch("/api/app/mcp-connections", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ workspaceId, connectionId: target.id }) });
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setBusy(false);
          setTarget(null);
          if (!res.ok) return setError(data.error ?? "Couldn't disconnect. Try again.");
          toast({ title: "Disconnected" });
          router.refresh();
        }}
      >
        <p className="text-sm">The assistant loses access to this workspace immediately. You can connect it again later.</p>
      </ConfirmDialog>
    </Card>
  );
}

// ── CSV export ─────────────────────────────────────────────────────────────────────────────────────

export function CsvCard() {
  return (
    <Card
      logo={<GlyphTile icon={FileText} />}
      title="CSV Export"
      status={<Pill tone="on">Built-in</Pill>}
      actions={
        <Link href="/app/exports" className="inline-flex h-11 items-center gap-2 rounded-lg border-2 border-brand-green bg-white px-5 text-[15px] font-semibold text-[#0b5d2e] hover:bg-[#f1f8f4]">
          View Exports
          <Icon icon={ExternalLink} className="h-4 w-4" />
        </Link>
      }
    >
      <Features items={["Export search results and lists"]} />
      <p className="mt-4 text-[13.5px] text-muted">Ready for any CRM import (HubSpot, Salesforce, Zoho, Pipedrive). Direct CRM connections aren&rsquo;t available yet.</p>
    </Card>
  );
}
