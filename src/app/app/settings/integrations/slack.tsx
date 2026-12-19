"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { act } from "@/components/app/act";
import { Button, Choice, ConfirmDialog, Field, Input, Notice, StatusBadge, useToast } from "@/components/ui";
import { formatTimeFor } from "@/lib/account/preferences-shared";
import type { Policy, SlackEvent } from "@/lib/workspaces/policies";

const EVENTS: { key: SlackEvent; label: string }[] = [
  { key: "low_credits", label: "Low credit balance" },
  { key: "team", label: "Team changes" },
  { key: "purchases", label: "Credit purchases" },
];

/** Slack incoming webhook (owners). The address is a secret: sent once, stored encrypted, never shown again. */
export function SlackIntegration({ workspaceId, slack, canManage }: { workspaceId: string; slack: Policy["slack"]; canManage: boolean }) {
  const router = useRouter();
  const { toast } = useToast();
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<SlackEvent[]>(slack.events);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const run = async (name: string, body: Record<string, unknown>, done: string) => {
    setBusy(name);
    setError(null);
    const r = await act({ workspaceId, ...body });
    setBusy(null);
    if (!r.ok) return setError(r.error);
    toast({ title: done });
    setUrl("");
    setConfirm(false);
    router.refresh();
  };
  return (
    <section className="rounded-xl border border-line p-5" aria-labelledby="slack-h">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="slack-h" className="text-base font-semibold">Slack</h2>
        {slack.connected ? <StatusBadge tone="ok">Connected</StatusBadge> : <StatusBadge tone="neutral">Not connected</StatusBadge>}
      </div>
      <p className="mt-1 text-sm text-muted">Post workspace notifications to a Slack channel through an incoming webhook.</p>
      {slack.connected && (
        <p className="mt-2 text-xs text-muted">
          Connected {slack.setAt ? formatTimeFor(slack.setAt) : ""}
          {slack.setBy ? ` by ${slack.setBy}` : ""}. {slack.lastOkAt ? `Last message delivered ${formatTimeFor(slack.lastOkAt)}.` : "No message delivered yet."}
        </p>
      )}
      {slack.lastError && <Notice tone="warn">{slack.lastError}</Notice>}
      {canManage ? (
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run("save", { action: "slack.connect", url: url.trim() || null, events }, slack.connected && !url.trim() ? "Slack settings saved" : "Slack connected");
          }}
        >
          <Field label={slack.connected ? "New webhook address (optional)" : "Webhook address"} hint="In Slack: create an app with Incoming Webhooks, add it to a channel, and copy the address. It's stored encrypted and never shown again.">
            <Input type="password" autoComplete="off" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://hooks.slack.com/services/…" />
          </Field>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Post about</legend>
            {EVENTS.map((ev) => (
              <Choice key={ev.key} label={ev.label} checked={events.includes(ev.key)} onChange={(e) => setEvents(e.target.checked ? [...events, ev.key] : events.filter((x) => x !== ev.key))} />
            ))}
          </fieldset>
          {error && <Notice tone="error">{error}</Notice>}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" busy={busy === "save"} disabled={!slack.connected && !url.trim()}>
              {slack.connected ? "Save" : "Connect Slack"}
            </Button>
            {slack.connected && (
              <>
                <Button variant="secondary" busy={busy === "test"} onClick={() => void run("test", { action: "slack.test" }, "Test message sent")}>
                  Send test message
                </Button>
                <Button variant="quiet" onClick={() => setConfirm(true)}>
                  Disconnect
                </Button>
              </>
            )}
          </div>
          <ConfirmDialog open={confirm} title="Disconnect Slack?" confirmLabel="Disconnect" busy={busy === "off"} onCancel={() => setConfirm(false)} onConfirm={() => void run("off", { action: "slack.disconnect" }, "Slack disconnected")}>
            <p>Notifications stop posting to Slack. The saved address is deleted.</p>
          </ConfirmDialog>
        </form>
      ) : (
        <p className="mt-3 text-sm text-muted">Only the workspace owner can connect or change integrations.</p>
      )}
    </section>
  );
}
