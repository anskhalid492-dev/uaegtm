"use client";

// Admin → AI integrations form. Keys are write-only: typed here, sent once over the same-origin admin
// API, encrypted on the server and never returned. The page only ever learns "key set / not set".
import { useState } from "react";
import { Button, Choice, DescriptionList, Field, Input, Notice, Panel, Select, StatusBadge } from "@/components/ui";
import { AI_PROVIDER_NAMES, AI_PROVIDERS, type AiProvider, type AiSettingsView } from "@/lib/ai/types";
import { formatUaeTime } from "@/lib/format";

type Msg = { tone: "success" | "error"; text: string } | null;

async function call(method: "PUT" | "POST", body: unknown): Promise<{ ok: boolean; data: { error?: string; message?: string; models?: string[]; settings?: AiSettingsView } }> {
  const res = await fetch("/api/admin/ai", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as { error?: string; message?: string; models?: string[]; settings?: AiSettingsView };
  return { ok: res.ok && (method === "PUT" || (data as { ok?: boolean }).ok !== false), data };
}

const MODEL_HINT: Record<AiProvider, string> = {
  openai: "As OpenAI names it, e.g. a current GPT model that supports Structured Outputs. Test the connection to see the models this key can use.",
  gemini: "As Google names it, e.g. a current Gemini Flash model. Use a paid-tier key: free-tier prompts may be used by Google to improve its products.",
};

function ProviderPanel({ provider, view, onChange, disabled }: { provider: AiProvider; view: AiSettingsView; onChange: (v: AiSettingsView) => void; disabled: boolean }) {
  const p = view.providers[provider];
  const name = AI_PROVIDER_NAMES[provider];
  const [key, setKey] = useState("");
  const [model, setModel] = useState(p.model);
  const [enabled, setEnabled] = useState(p.enabled);
  const [models, setModels] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  async function run(method: "PUT" | "POST", body: unknown, success: string) {
    setBusy(true);
    setMsg(null);
    const r = await call(method, body);
    setBusy(false);
    if (r.data.settings) onChange(r.data.settings);
    if (r.data.models?.length) setModels(r.data.models);
    setMsg(r.ok ? { tone: "success", text: r.data.message ?? success } : { tone: "error", text: r.data.error ?? r.data.message ?? "Couldn't save. Try again." });
    return r.ok;
  }

  const status = view.active === provider ? <StatusBadge tone="ok">Active</StatusBadge> : p.enabled ? <StatusBadge tone="info">On, not active</StatusBadge> : <StatusBadge tone="neutral">Off</StatusBadge>;
  const test = p.lastTest;
  return (
    <Panel title={name} actions={status}>
      <div className="space-y-5">
        <DescriptionList
          columns={2}
          items={[
            { term: "API key", value: p.keySet ? `Set ${formatUaeTime(p.keySetAt)} by ${p.keySetBy}` : "Not set" },
            { term: "Model", value: p.model || "Not chosen" },
            { term: "Last test", value: test ? `${test.ok ? "Passed" : "Failed"}, ${formatUaeTime(test.at)}: ${test.message}` : "Never tested" },
            { term: "Last successful test", value: p.lastSuccessAt ? formatUaeTime(p.lastSuccessAt) : "None" },
          ]}
        />

        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run("PUT", { action: "set_key", provider, apiKey: key }, `${name} key saved and encrypted. It won't be shown again.`)) setKey("");
          }}
        >
          <Field label={p.keySet ? `Replace ${name} API key` : `${name} API key`} hint="Write-only: after saving, nobody can view it, including admins." className="min-w-72 flex-1">
            <Input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false} disabled={disabled || busy} />
          </Field>
          <Button type="submit" disabled={disabled || busy || key.trim().length < 20}>
            Save key
          </Button>
          {p.keySet && (
            <Button type="button" variant="secondary" disabled={busy} onClick={() => run("PUT", { action: "clear_key", provider }, `${name} key removed.`)}>
              Remove key
            </Button>
          )}
        </form>

        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run("PUT", { action: "provider", provider, enabled, model: model.trim() }, `${name} settings saved.`);
          }}
        >
          <Field label="Model" hint={MODEL_HINT[provider]} className="min-w-72 flex-1">
            <Input value={model} onChange={(e) => setModel(e.target.value)} list={`${provider}-models`} autoComplete="off" spellCheck={false} disabled={busy} />
          </Field>
          <datalist id={`${provider}-models`}>
            {models.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
          <Choice label={`${name} on`} checked={enabled} onChange={(e) => setEnabled(e.target.checked)} disabled={busy} />
          <Button type="submit" disabled={busy || (model.trim() === p.model && enabled === p.enabled)}>
            Save
          </Button>
          <Button type="button" variant="secondary" disabled={busy || !p.keySet} onClick={() => run("POST", { provider }, "Connection tested.")}>
            Test connection
          </Button>
        </form>
        {msg && (
          <Notice tone={msg.tone}>{msg.text}</Notice>
        )}
      </div>
    </Panel>
  );
}

export function AiIntegrations({ initial }: { initial: AiSettingsView }) {
  const [view, setView] = useState(initial);
  const [active, setActive] = useState<string>(initial.active ?? "");
  const [limits, setLimits] = useState({ u: String(initial.limits.perUserPerDay), w: String(initial.limits.perWorkspacePerDay) });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [limitMsg, setLimitMsg] = useState<Msg>(null);
  const ready = (p: AiProvider) => view.providers[p].enabled && view.providers[p].keySet && !!view.providers[p].model;

  async function save(body: unknown, set: (m: Msg) => void, success: string) {
    setBusy(true);
    set(null);
    const r = await call("PUT", body);
    setBusy(false);
    if (r.data.settings) setView(r.data.settings);
    set(r.ok ? { tone: "success", text: success } : { tone: "error", text: r.data.error ?? "Couldn't save. Try again." });
  }

  return (
    <div className="space-y-6">
      <Panel title="Active provider" description="Habibi uses only the active provider. If it fails, Habibi tells customers it's unavailable; it never switches to the other provider on its own.">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save({ action: "activate", provider: active || null }, setMsg, active ? `${AI_PROVIDER_NAMES[active as AiProvider]} is now active.` : "Habibi is switched off.");
          }}
        >
          <Field label="Provider for Habibi" className="min-w-64">
            <Select value={active} onChange={(e) => setActive(e.target.value)} disabled={busy}>
              <option value="">None (Habibi off)</option>
              {AI_PROVIDERS.map((p) => (
                <option key={p} value={p} disabled={!ready(p)}>
                  {AI_PROVIDER_NAMES[p]}
                  {ready(p) ? "" : " (needs a key, a model and to be on)"}
                </option>
              ))}
            </Select>
          </Field>
          <Button type="submit" disabled={busy || active === (view.active ?? "")}>
            Save
          </Button>
        </form>
        {msg && (
          <div className="mt-3">
            <Notice tone={msg.tone}>{msg.text}</Notice>
          </div>
        )}
      </Panel>

      {AI_PROVIDERS.map((p) => (
        <ProviderPanel key={p} provider={p} view={view} onChange={setView} disabled={!view.masterKey.ok} />
      ))}

      <Panel title="Daily message limits" description="Habibi messages don't cost customers credits; these limits cap provider costs. Counted per UAE calendar day. Repeated identical questions are answered from a short cache and don't count.">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save({ action: "limits", perUserPerDay: Number(limits.u), perWorkspacePerDay: Number(limits.w) }, setLimitMsg, "Limits saved.");
          }}
        >
          <Field label="Per person per day">
            <Input type="number" min={0} max={10000} step={1} inputMode="numeric" value={limits.u} onChange={(e) => setLimits({ ...limits, u: e.target.value })} className="w-36" disabled={busy} />
          </Field>
          <Field label="Per workspace per day">
            <Input type="number" min={0} max={100000} step={1} inputMode="numeric" value={limits.w} onChange={(e) => setLimits({ ...limits, w: e.target.value })} className="w-36" disabled={busy} />
          </Field>
          <Button type="submit" disabled={busy}>
            Save limits
          </Button>
        </form>
        {limitMsg && (
          <div className="mt-3">
            <Notice tone={limitMsg.tone}>{limitMsg.text}</Notice>
          </div>
        )}
      </Panel>
    </div>
  );
}
