"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, Input, Notice, Panel } from "@/components/ui";

export function ContactEmailForm({ initial, lastSaved }: { initial: string; lastSaved: string }) {
  const router = useRouter();
  const [email, setEmail] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const dirty = email.trim().toLowerCase() !== initial;

  async function test() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/settings/test-email", { method: "POST" });
    const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
    setBusy(false);
    setMsg(res.ok ? { tone: "success", text: data.message ?? "Sent." } : { tone: "error", text: data.error ?? "Couldn't send. Try again." });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/admin/settings", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ contactEmail: email }) });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    setBusy(false);
    if (!res.ok) return setMsg({ tone: "error", text: data.error ?? "Couldn't save. Try again." });
    setMsg({ tone: "success", text: "Contact email saved." });
    router.refresh();
  }

  return (
    <Panel title="Official contact email" description={`Used for customer support and privacy: shown on support and privacy pages and forms, and set as Reply-To on system emails. Last saved: ${lastSaved}.`}>
      <form onSubmit={save} className="flex flex-wrap items-end gap-3 px-4 py-4">
        <Field label="Contact email" className="min-w-72 flex-1">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="off" />
        </Field>
        <Button type="submit" disabled={busy || !dirty}>
          Save
        </Button>
        {dirty && (
          <Button type="button" variant="quiet" onClick={() => setEmail(initial)} disabled={busy}>
            Cancel
          </Button>
        )}
        <Button type="button" variant="secondary" onClick={test} disabled={busy}>
          Send me a test email
        </Button>
      </form>
      {dirty && !msg && <p className="px-4 pb-4 text-xs font-medium text-warn">Unsaved change</p>}
      {msg && (
        <div className="px-4 pb-4">
          <Notice tone={msg.tone}>{msg.text}</Notice>
        </div>
      )}
    </Panel>
  );
}
