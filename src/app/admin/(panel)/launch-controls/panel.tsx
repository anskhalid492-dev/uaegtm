"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Choice, ConfirmDialog, DataTable, Field, Input, Notice, Panel, Select, StatusBadge, type Column } from "@/components/ui";
import { PRESETS, type LaunchControls, type LaunchStatus, type Registration } from "@/lib/launch/controls";

type AccessRow = { email: string; source: "admin" | "invitation"; note: string | null; granted: string; granted_by: string };

const STATUS: Record<LaunchStatus, { label: string; help: string }> = {
  prelaunch: { label: "Pre-launch", help: "Customer sign-in closed. Applies: sign-in off, registration closed." },
  private_beta: { label: "Private beta", help: "Only addresses on the access list can register or sign in." },
  public: { label: "Public", help: "Anyone can register and sign in." },
};
const REGISTRATION: Record<Registration, string> = { closed: "Closed: no new accounts", invite_only: "Invitation only: addresses on the access list", open: "Open: anyone" };

async function send(method: string, url: string, body: unknown) {
  const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  return { ok: res.ok, status: res.status, error: data.error };
}

export function LaunchControlsPanel({ initial, production, lastSaved, access }: { initial: LaunchControls; production: boolean; lastSaved: string | null; access: AccessRow[] }) {
  const router = useRouter();
  const [c, setC] = useState<LaunchControls>(initial);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [accessError, setAccessError] = useState<string | null>(null);
  const dirty = JSON.stringify(c) !== JSON.stringify(initial);
  const preset = PRESETS[c.status];
  const differsFromPreset = c.customerSignIn !== preset.customerSignIn || c.registration !== preset.registration || c.privateBeta !== preset.privateBeta;
  const set = <K extends keyof LaunchControls>(k: K, v: LaunchControls[K]) => setC((p) => ({ ...p, [k]: v }));

  async function save(confirmOpenProduction = false) {
    setBusy(true);
    setMsg(null);
    const r = await send("PUT", "/api/admin/launch-controls", { controls: c, confirmOpenProduction });
    setBusy(false);
    if (r.status === 409) return setConfirmOpen(true);
    setConfirmOpen(false);
    if (!r.ok) return setMsg({ tone: "error", text: r.error ?? "Couldn't save. Try again." });
    setMsg({ tone: "success", text: "Launch controls saved. They apply to new requests immediately." });
    router.refresh();
  }

  async function grant(e: React.FormEvent) {
    e.preventDefault();
    setAccessError(null);
    const r = await send("POST", "/api/admin/launch-controls/access", { email, note });
    if (!r.ok) return setAccessError(r.error ?? "Couldn't add that address.");
    setEmail("");
    setNote("");
    router.refresh();
  }

  const columns: Column<AccessRow>[] = [
    { key: "email", header: "Email", sortValue: (r) => r.email, render: (r) => <span className="font-medium">{r.email}</span> },
    { key: "source", header: "Source", render: (r) => <StatusBadge tone="neutral">{r.source === "admin" ? "Added by admin" : "Invitation"}</StatusBadge> },
    { key: "note", header: "Note", render: (r) => r.note ?? "" },
    { key: "granted", header: "Added (UAE)", sortValue: (r) => r.granted, render: (r) => `${r.granted} · ${r.granted_by}` },
    {
      key: "remove",
      header: "",
      render: (r) => (
        <Button
          size="sm"
          variant="quiet"
          onClick={async () => {
            await send("DELETE", "/api/admin/launch-controls/access", { email: r.email });
            router.refresh();
          }}
        >
          Remove
        </Button>
      ),
    },
  ];

  return (
    <div className="max-w-4xl space-y-6">
      <Notice tone={initial.customerSignIn ? "success" : "info"} title={initial.customerSignIn ? "Customer sign-in is open in this environment" : "Customer sign-in is closed in this environment"}>
        {production ? "This is production." : "This is not production: changes here never affect uaegtm.com."} {lastSaved ? `Last saved ${lastSaved}.` : "Using the default settings for this environment."}
      </Notice>

      <Panel title="Launch status" description="Choosing a status applies its preset. You can still adjust each control below before saving.">
        <div className="space-y-2.5">
          {(Object.keys(STATUS) as LaunchStatus[]).map((s) => (
            <Choice
              key={s}
              type="radio"
              name="status"
              label={STATUS[s].label}
              description={STATUS[s].help}
              checked={c.status === s}
              // onClick as well as onChange: clicking the selected status re-applies its preset.
              onChange={() => setC((p) => ({ ...p, status: s, ...PRESETS[s] }))}
              onClick={() => setC((p) => ({ ...p, status: s, ...PRESETS[s] }))}
            />
          ))}
        </div>
        {differsFromPreset && (
          <p className="mt-3 text-xs text-muted">
            The controls below differ from the {STATUS[c.status].label} preset. Click {STATUS[c.status].label} to reset them.
          </p>
        )}
      </Panel>

      <Panel title="Controls">
        <div className="space-y-4">
          <Choice label="Customer sign-in" description="Master switch. Off: nobody can sign in, and existing customer sessions stop working. Signing out always works." checked={c.customerSignIn} onChange={(e) => set("customerSignIn", e.target.checked)} />
          <Field label="Customer registration" hint="Who can create a new account. Existing customers aren't affected.">
            <Select value={c.registration} onChange={(e) => set("registration", e.target.value as Registration)} className="max-w-md">
              {(Object.keys(REGISTRATION) as Registration[]).map((r) => (
                <option key={r} value={r}>
                  {REGISTRATION[r]}
                </option>
              ))}
            </Select>
          </Field>
          <Choice label="Email magic-link sign-in" checked={c.magicLinkSignIn} onChange={(e) => set("magicLinkSignIn", e.target.checked)} />
          <Choice label="Google sign-in" description="Also needs Google credentials for this environment." checked={c.googleSignIn} onChange={(e) => set("googleSignIn", e.target.checked)} />
          <Choice label="Private beta access" description="Even existing accounts need an address on the access list below. Removing an address signs that customer out." checked={c.privateBeta} onChange={(e) => set("privateBeta", e.target.checked)} />
          <Choice label="Maintenance mode" description="Customers see a maintenance message and can't sign in. The admin panel keeps working." checked={c.maintenance} onChange={(e) => set("maintenance", e.target.checked)} />
        </div>
        {msg && <Notice tone={msg.tone} title={msg.text} className="mt-5" />}
        <div className="mt-5 flex items-center gap-3">
          <Button onClick={() => save()} busy={busy} disabled={!dirty}>
            Save launch controls
          </Button>
          {dirty && (
            <Button variant="quiet" onClick={() => setC(initial)}>
              Discard changes
            </Button>
          )}
        </div>
      </Panel>

      <Panel title="Access list" description="Addresses allowed in during private beta or invitation-only registration. Workspace invitations (Phase 2.3) will add to this list automatically.">
        <form onSubmit={grant} className="mb-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label="Email" error={accessError}>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@agency.ae" />
          </Field>
          <Field label="Note" optional>
            <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="e.g. Agency pilot" />
          </Field>
          <Button type="submit" variant="secondary" disabled={!email.trim()}>
            Add address
          </Button>
        </form>
        <DataTable caption="Customer access list" columns={columns} rows={access} rowKey={(r) => r.email} empty={{ title: "No addresses yet", body: "Add the people you want to let in during private beta." }} />
      </Panel>

      <ConfirmDialog
        open={confirmOpen}
        title="Open customer sign-in on uaegtm.com?"
        confirmLabel="Open sign-in in production"
        tone="primary"
        busy={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => save(true)}
      >
        Real customers will be able to sign in{c.registration === "open" ? " and anyone can create an account" : c.registration === "invite_only" ? ", and addresses on the access list can create accounts" : ""}. You can close it again at any time.
      </ConfirmDialog>
    </div>
  );
}
