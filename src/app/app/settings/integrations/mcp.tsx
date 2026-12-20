"use client";

// Settings → Integrations: AI assistants (MCP). Real connections only; no fake connect buttons:
// connecting starts in the assistant, which opens UAEGTM's consent page.
import { Bot } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SettingsPanel } from "@/components/settings/kit";
import { Button, ConfirmDialog, CopyValue, Notice, StatusBadge, useToast } from "@/components/ui";
import { formatTimeFor } from "@/lib/account/preferences-shared";

export type McpConnectionView = { id: string; clientName: string; clientKind: "claude" | "chatgpt" | "other"; clientDomain: string | null; userEmail: string | null; mine: boolean; createdAt: string; lastUsedAt: string | null; scopes: string[] };

const KIND = { claude: "Claude", chatgpt: "ChatGPT", other: "MCP client" } as const;
const SCOPE: Record<string, string> = { "uaegtm.read": "search and read", "uaegtm.lists": "lists", "uaegtm.reveal": "reveals", "uaegtm.export": "exports" };

export function McpIntegration({ workspaceId, enabled, url, connections, showAll }: { workspaceId: string; enabled: boolean; url: string; connections: McpConnectionView[]; showAll: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [target, setTarget] = useState<McpConnectionView | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <SettingsPanel
      icon={Bot}
      title="AI assistants (MCP)"
      description="Use UAEGTM from Claude or ChatGPT: search people and companies, read profiles, work with lists and check credits. Reveals and exports always ask you to confirm the credit cost first."
      actions={!enabled ? <StatusBadge tone="neutral">Not available</StatusBadge> : connections.length ? <StatusBadge tone="ok">{connections.length} connected</StatusBadge> : <StatusBadge tone="neutral">Not connected</StatusBadge>}
    >
      {!enabled ? (
        <p className="text-sm text-muted">Connecting AI assistants isn&rsquo;t available for your account yet.</p>
      ) : (
        <div className="space-y-4">
          <div>
            <p className="text-sm font-medium">Server URL</p>
            <p className="mt-1 flex items-center gap-2">
              <CopyValue label="Copy server URL" value={url} />
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="text-sm">
              <p className="font-medium">Claude</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-muted">
                <li>In Claude, open Customize → Connectors, choose Add, then Add custom connector. On Team and Enterprise plans an Owner adds it first.</li>
                <li>Paste the server URL, add it, then Connect.</li>
                <li>Sign in to UAEGTM, choose a workspace and what to allow.</li>
              </ol>
            </div>
            <div className="text-sm">
              <p className="font-medium">ChatGPT</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-muted">
                <li>In ChatGPT settings, add a custom app or connector with an MCP server (your plan and admin settings decide whether this is available).</li>
                <li>Paste the server URL and choose OAuth sign-in.</li>
                <li>Sign in to UAEGTM, choose a workspace and what to allow.</li>
              </ol>
            </div>
          </div>
          <p className="text-xs text-muted">An assistant only sees what your role can see in the workspace you choose. Contact details stay masked unless you confirm a paid reveal.</p>
          {error && <Notice tone="error">{error}</Notice>}
          <div>
            <p className="text-sm font-medium">{showAll ? "Connections in this workspace" : "Your connections"}</p>
            {connections.length === 0 ? (
              <p className="mt-1 text-sm text-muted">No assistants connected.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line rounded border border-line">
                {connections.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                    <div className="text-sm">
                      <p className="font-medium">
                        {c.clientName} <span className="font-normal text-muted">({KIND[c.clientKind]}{c.clientDomain ? `, ${c.clientDomain}` : ""})</span>
                      </p>
                      <p className="text-xs text-muted">
                        {showAll && c.userEmail ? `${c.userEmail} · ` : ""}Connected {formatTimeFor(c.createdAt)} · {c.lastUsedAt ? `last used ${formatTimeFor(c.lastUsedAt)}` : "not used yet"} · allows {c.scopes.map((s) => SCOPE[s] ?? s).join(", ")}
                      </p>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => { setError(null); setTarget(c); }}>
                      Disconnect
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
      <ConfirmDialog
        open={!!target}
        title={`Disconnect ${target?.clientName ?? "assistant"}?`}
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
    </SettingsPanel>
  );
}
