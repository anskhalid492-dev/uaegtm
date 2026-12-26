"use client";
// Admin → Billing → Stripe connection (C-147): paste the Stripe secret key and webhook signing secret. They are
// encrypted on the server and never sent back; this panel only shows where each key comes from and when it
// was set. Every change goes through /api/admin/billing/stripe and is audited without the key.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ConfirmDialog, Field, Input, Notice, Panel, StatusBadge } from "@/components/ui";

type Source = "admin" | "worker" | "none";
export type StripeView = {
  encryptionReady: boolean;
  secret: { source: Source; setAt: string | null; setBy: string | null };
  webhook: { source: Source; setAt: string | null; setBy: string | null };
  lastCheck: { at: string; ok: boolean; message: string } | null;
};

const SOURCE: Record<Source, string> = { admin: "Set here", worker: "Set as a Worker secret", none: "Not set" };
const FIELDS = [
  { field: "secret", label: "Secret key", hint: "From Stripe → Developers → API keys. Test keys start with sk_test_ (or rk_test_ for a restricted key).", placeholder: "sk_test_…" },
  { field: "webhook", label: "Webhook signing secret", hint: "From Stripe → Developers → Webhooks → your endpoint → Signing secret. Starts with whsec_.", placeholder: "whsec_…" },
] as const;

async function post(body: Record<string, unknown>) {
  try {
    const r = await fetch("/api/admin/billing/stripe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const d = (await r.json().catch(() => ({}))) as { error?: string; check?: StripeView["lastCheck"] };
    return r.ok ? { ok: true as const, check: d.check } : { ok: false as const, error: d.error ?? "That didn't work. Try again." };
  } catch {
    return { ok: false as const, error: "Couldn't reach the server. Try again." };
  }
}

export function StripeKeys({ view, webhookUrl }: { view: StripeView; webhookUrl: string }) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, string>>({ secret: "", webhook: "" });
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [removing, setRemoving] = useState<"secret" | "webhook" | null>(null);

  const run = async (key: string, body: Record<string, unknown>, done: string) => {
    setBusy(key);
    setMsg(null);
    const r = await post(body);
    setBusy(null);
    if (!r.ok) return setMsg({ tone: "error", text: r.error });
    setMsg({ tone: r.check && !r.check.ok ? "error" : "success", text: r.check ? r.check.message : done });
    router.refresh();
    return true;
  };

  return (
    <Panel title="Stripe connection" description="Paste your Stripe keys here when you're ready. They're encrypted before they're saved and are never shown again, not even to admins.">
      {!view.encryptionReady && (
        <div className="mb-4"><Notice tone="warn" title="One Worker secret is needed first">Keys entered here are encrypted with the Worker secret AI_CONFIG_KEY_1. Add it once in Cloudflare (Admin → System health can generate a value), then save your Stripe keys here.</Notice></div>
      )}
      {msg && <div className="mb-4" role={msg.tone === "error" ? "alert" : "status"}><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      <div className="space-y-6">
        {FIELDS.map((f) => {
          const v = view[f.field];
          return (
            <form
              key={f.field}
              className="space-y-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (await run(`set-${f.field}`, { op: "set", field: f.field, value: values[f.field] }, `${f.label} saved.`)) setValues((o) => ({ ...o, [f.field]: "" }));
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold">{f.label}</h3>
                <StatusBadge tone={v.source === "none" ? "neutral" : "ok"}>{SOURCE[v.source]}</StatusBadge>
                {v.setAt && <span className="text-xs text-muted">Saved {v.setAt.slice(0, 10)} by {v.setBy}</span>}
              </div>
              <Field label={v.source === "none" ? f.label : `Replace the ${f.label.toLowerCase()}`} hint={f.hint}>
                <Input type="password" autoComplete="off" spellCheck={false} placeholder={f.placeholder} value={values[f.field]} onChange={(e) => setValues((o) => ({ ...o, [f.field]: e.target.value }))} />
              </Field>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="primary" size="sm" disabled={!values[f.field].trim() || !view.encryptionReady || busy !== null} busy={busy === `set-${f.field}`}>Save</Button>
                {v.source === "admin" && <Button type="button" size="sm" variant="quiet" disabled={busy !== null} onClick={() => setRemoving(f.field)}>Remove</Button>}
              </div>
            </form>
          );
        })}
        <div className="border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" disabled={view.secret.source === "none" || busy !== null} busy={busy === "check"} onClick={() => void run("check", { op: "check" }, "Checked.")}>Check connection</Button>
            {view.lastCheck && <span className="text-sm text-muted">Last check {view.lastCheck.at.slice(0, 16).replace("T", " ")} UTC: <StatusBadge tone={view.lastCheck.ok ? "ok" : "error"}>{view.lastCheck.ok ? "Working" : "Failed"}</StatusBadge></span>}
          </div>
          <p className="mt-3 text-sm text-muted">Webhook endpoint to add in Stripe: <code className="break-all rounded bg-surface px-1.5 py-0.5 text-xs">{webhookUrl}</code></p>
          <p className="mt-1 text-sm text-muted">Payments stay in test mode: live keys are refused until live billing is approved.</p>
        </div>
      </div>
      <ConfirmDialog
        open={!!removing}
        title={`Remove the ${removing === "webhook" ? "webhook signing secret" : "secret key"}?`}
        confirmLabel="Remove"
        busy={busy !== null}
        onCancel={() => setRemoving(null)}
        onConfirm={async () => {
          const f = removing!;
          if (await run(`clear-${f}`, { op: "clear", field: f }, "Removed. The Worker secret, if any, is used instead.")) setRemoving(null);
        }}
      >
        <p className="text-sm">Checkout and payment confirmations stop working unless the same key is also set as a Worker secret.</p>
      </ConfirmDialog>
    </Panel>
  );
}
