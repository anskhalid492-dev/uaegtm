"use client";

// Admin → Email verification form. The key is write-only: typed here, sent once to the same-origin
// admin API, encrypted on the server and never returned (the page learns only "key set").
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Choice, DescriptionList, Field, Icon, Input, Notice, Panel, Select, StatCard, StatusBadge } from "@/components/ui";
import { formatUaeTime } from "@/lib/format";
import { EV_LABELS, EV_STATUSES, type EvMapping, type EvSettingsView, type EvStats, type EvStatus } from "@/lib/verification/types";

type Msg = { tone: "success" | "error"; text: string } | null;
type Resp = { error?: string; message?: string; ok?: boolean; settings?: EvSettingsView; stats?: EvStats };

async function call(method: "PUT" | "POST", body: unknown): Promise<{ ok: boolean; data: Resp }> {
  const res = await fetch("/api/admin/email-verification", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = (await res.json().catch(() => ({}))) as Resp;
  return { ok: res.ok && data.ok !== false, data };
}

const n = (x: number) => x.toLocaleString("en-US");

export function EmailVerification({ initial, initialStats }: { initial: EvSettingsView; initialStats: EvStats }) {
  const [v, setV] = useState(initial);
  const [stats, setStats] = useState(initialStats);
  const [cfg, setCfg] = useState({ providerName: v.providerName, endpoint: v.endpoint, method: v.method, auth: v.auth, authName: v.authName, authTemplate: v.authTemplate, mapping: v.mapping });
  const [policy, setPolicy] = useState({ enabled: v.enabled, allowCatchAll: v.allowCatchAll, validityDays: String(v.validityDays), timeoutMs: String(v.timeoutMs) });
  const [key, setKey] = useState("");
  const [testEmail, setTestEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Record<string, Msg>>({});
  const disabled = !v.masterKey.ok;

  async function run(section: string, method: "PUT" | "POST", body: unknown, success: string) {
    setBusy(section);
    setMsg((m) => ({ ...m, [section]: null }));
    const r = await call(method, body);
    setBusy(null);
    if (r.data.settings) setV(r.data.settings);
    if (r.data.stats) setStats(r.data.stats);
    setMsg((m) => ({ ...m, [section]: r.ok ? { tone: "success", text: r.data.message ?? success } : { tone: "error", text: r.data.error ?? r.data.message ?? "Couldn't save. Try again." } }));
    return r.ok;
  }
  const show = (s: string) => msg[s] && <Notice tone={msg[s]!.tone === "success" ? "success" : "error"}>{msg[s]!.text}</Notice>;
  const setMap = (m: Partial<EvMapping>) => setCfg((c) => ({ ...c, mapping: { ...c.mapping, ...m } }));
  const rows = cfg.mapping.values;
  const outcome = (k: string) => stats.byOutcome[k] ?? 0;
  const failures = ["timeout", "rate_limited", "auth_error", "provider_error", "bad_response", "not_configured", "busy"].reduce((a, k) => a + outcome(k), 0);

  return (
    <div className="space-y-6">
      <Panel
        title="Status"
        actions={v.enabled ? <StatusBadge tone="ok">On: every email reveal is verified</StatusBadge> : <StatusBadge tone="neutral">Off: reveals aren&rsquo;t verified</StatusBadge>}
      >
        <DescriptionList
          columns={2}
          items={[
            { term: "Provider", value: v.providerName || "Not set" },
            { term: "API key", value: v.keySet ? `Set ${v.keySetAt ? formatUaeTime(v.keySetAt) : ""}${v.keySetBy ? ` by ${v.keySetBy}` : ""}` : "Not set" },
            { term: "Last successful verification", value: stats.lastSuccessAt ? formatUaeTime(stats.lastSuccessAt) : "None yet" },
            { term: "Last connection test", value: v.lastTest ? `${v.lastTest.ok ? "Passed" : "Failed"} · ${formatUaeTime(v.lastTest.at)}` : "Not tested" },
            { term: "Health", value: !v.lastTest ? "Unknown until tested" : v.lastTest.ok ? "Healthy at last test" : v.lastTest.message },
            { term: "Policy", value: `Valid only${v.allowCatchAll ? " + catch-all" : ""} · results reused ${v.validityDays} days` },
          ]}
        />
      </Panel>

      <Panel title="Usage (last 30 days)" description="From UAEGTM's own log. Costs appear only when your provider reports them in its responses; nothing is estimated.">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="Verification requests" value={n(stats.requests)} />
          <StatCard label="Verified valid" value={n(outcome("valid"))} />
          <StatCard label="Invalid" value={n(outcome("invalid"))} />
          <StatCard label="Disposable" value={n(outcome("disposable"))} />
          <StatCard label="Catch-all" value={n(outcome("catch_all"))} />
          <StatCard label="Unknown" value={n(outcome("unknown"))} />
          <StatCard label="API failures" value={n(failures)} />
          <StatCard label="Cache hit rate" value={stats.requests ? `${Math.round((stats.cacheHits / stats.requests) * 100)}%` : "—"} />
        </div>
        <p className="mt-3 text-xs text-muted">{stats.costUnits === null ? "Provider cost: not reported by the provider." : `Provider cost reported: ${stats.costUnits.toLocaleString("en-US", { maximumFractionDigits: 4 })} units.`}</p>
      </Panel>

      <Panel title="Provider API" description="Fill this in from your provider's API documentation. Nothing here is assumed: the request and the response mapping are exactly what you enter.">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run("config", "PUT", { action: "config", ...cfg }, "Provider settings saved.");
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Provider name">
              <Input value={cfg.providerName} onChange={(e) => setCfg({ ...cfg, providerName: e.target.value })} placeholder="e.g. ZeroBounce" maxLength={60} />
            </Field>
            <Field label="API address" hint="The full https address of the single-email check.">
              <Input value={cfg.endpoint} onChange={(e) => setCfg({ ...cfg, endpoint: e.target.value })} placeholder="https://api.provider.example/v1/verify" inputMode="url" />
            </Field>
            <Field label="HTTP method">
              <Select value={cfg.method} onChange={(e) => setCfg({ ...cfg, method: e.target.value as "GET" | "POST" })}>
                <option value="GET">GET (email as a query parameter)</option>
                <option value="POST">POST (email in a JSON body)</option>
              </Select>
            </Field>
            <Field label="Email parameter name" hint='As documented, e.g. "email".'>
              <Input value={cfg.mapping.emailParam} onChange={(e) => setMap({ emailParam: e.target.value })} />
            </Field>
            <Field label="How the key is sent">
              <Select value={cfg.auth} onChange={(e) => setCfg({ ...cfg, auth: e.target.value as "header" | "query", authName: e.target.value === "query" ? "api_key" : "Authorization" })}>
                <option value="header">In a header</option>
                <option value="query">As a query parameter</option>
              </Select>
            </Field>
            <Field label={cfg.auth === "header" ? "Header name" : "Query parameter name"}>
              <Input value={cfg.authName} onChange={(e) => setCfg({ ...cfg, authName: e.target.value })} />
            </Field>
            {cfg.auth === "header" && (
              <Field label="Header value" hint='Use {key} where the key goes, e.g. "Bearer {key}" or "{key}".'>
                <Input value={cfg.authTemplate} onChange={(e) => setCfg({ ...cfg, authTemplate: e.target.value })} />
              </Field>
            )}
          </div>

          <fieldset className="space-y-3 rounded-lg border border-line p-4">
            <legend className="px-1 text-sm font-semibold">Response mapping</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Status field" hint='Where the result is in the JSON, e.g. "status" or "data.result".'>
                <Input value={cfg.mapping.statusPath} onChange={(e) => setMap({ statusPath: e.target.value })} />
              </Field>
              <Field label="Disposable flag (optional)" hint="A true/false field that marks throwaway addresses.">
                <Input value={cfg.mapping.disposablePath} onChange={(e) => setMap({ disposablePath: e.target.value })} />
              </Field>
              <Field label="Reason field (optional)" hint="A sub-status kept for diagnostics.">
                <Input value={cfg.mapping.categoryPath} onChange={(e) => setMap({ categoryPath: e.target.value })} />
              </Field>
              <Field label="Cost field (optional)" hint="Only if the provider returns a number per check.">
                <Input value={cfg.mapping.costPath} onChange={(e) => setMap({ costPath: e.target.value })} />
              </Field>
            </div>
            <div>
              <p className="text-sm font-medium">Provider values</p>
              <p className="text-xs text-muted">Map each status value the provider documents. Anything not listed is treated as Unknown, never as Valid.</p>
              <ul className="mt-2 space-y-2">
                {rows.map((r, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <Input aria-label={`Provider value ${i + 1}`} value={r.provider} placeholder="e.g. deliverable" className="max-w-56" onChange={(e) => setMap({ values: rows.map((x, j) => (j === i ? { ...x, provider: e.target.value } : x)) })} />
                    <span aria-hidden className="text-muted">→</span>
                    <Select aria-label={`UAEGTM status for value ${i + 1}`} value={r.status} className="max-w-44" onChange={(e) => setMap({ values: rows.map((x, j) => (j === i ? { ...x, status: e.target.value as EvStatus } : x)) })}>
                      {EV_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s === "valid" ? "Valid" : EV_LABELS[s]}
                        </option>
                      ))}
                    </Select>
                    <Button size="sm" variant="quiet" aria-label={`Remove value ${i + 1}`} onClick={() => setMap({ values: rows.filter((_, j) => j !== i) })}>
                      <Icon icon={Trash2} />
                    </Button>
                  </li>
                ))}
              </ul>
              <Button size="sm" variant="secondary" className="mt-2" disabled={rows.length >= 40} onClick={() => setMap({ values: [...rows, { provider: "", status: "valid" }] })}>
                <Icon icon={Plus} /> Add a value
              </Button>
            </div>
          </fieldset>
          {show("config")}
          <Button type="submit" busy={busy === "config"}>
            Save provider settings
          </Button>
        </form>
      </Panel>

      <Panel title="API key" description="Stored encrypted and never shown again. Replace it any time; removing it switches verification off.">
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await run("key", "PUT", { action: "set_key", apiKey: key }, "Key saved.")) setKey("");
          }}
        >
          <p className="text-sm">{v.keySet ? <>A key is set ({"•".repeat(12)}). Entering a new one replaces it.</> : "No key set yet."}</p>
          <Field label={v.keySet ? "New API key" : "API key"}>
            <Input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} disabled={disabled} />
          </Field>
          {show("key")}
          <div className="flex gap-2">
            <Button type="submit" busy={busy === "key"} disabled={disabled || !key.trim()}>
              {v.keySet ? "Replace key" : "Save key"}
            </Button>
            {v.keySet && (
              <Button variant="secondary" busy={busy === "clear"} onClick={() => void run("key", "PUT", { action: "clear_key" }, "Key removed. Verification is off.")}>
                Remove key
              </Button>
            )}
          </div>
        </form>
      </Panel>

      <Panel title="Test connection" description="Sends one check from the server with an address you choose (use your provider's documented test address). The key never reaches this page.">
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run("test", "POST", { email: testEmail }, "Connected.");
          }}
        >
          <Field label="Test email address" className="min-w-64 flex-1">
            <Input type="email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="valid@provider-test.example" />
          </Field>
          <Button type="submit" variant="secondary" busy={busy === "test"} disabled={!v.keySet || !v.endpoint}>
            Test connection
          </Button>
        </form>
        <div className="mt-3">{show("test")}</div>
      </Panel>

      <Panel title="Reveal policy" description="Which results allow a reveal. Verification never authorises a reveal on its own: permissions, credits and spending limits still apply.">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run("policy", "PUT", { action: "policy", enabled: policy.enabled, allowCatchAll: policy.allowCatchAll, validityDays: Number(policy.validityDays), timeoutMs: Number(policy.timeoutMs) }, "Policy saved.");
          }}
        >
          <Choice label="Verify every email before it's revealed" description="Off: reveals work as before, without verification." checked={policy.enabled} onChange={(e) => setPolicy({ ...policy, enabled: e.target.checked })} />
          <Choice label="Allow catch-all results" description="Catch-all domains accept every address, so the mailbox may not exist. Off by default." checked={policy.allowCatchAll} onChange={(e) => setPolicy({ ...policy, allowCatchAll: e.target.checked })} />
          <p className="text-xs text-muted">Valid always passes. Invalid, disposable and unknown never pass. Provider errors never pass and never charge.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Reuse results for (days)" hint="1–180. Expired results are checked again.">
              <Input inputMode="numeric" value={policy.validityDays} onChange={(e) => setPolicy({ ...policy, validityDays: e.target.value.replace(/\D/g, "") })} />
            </Field>
            <Field label="Provider timeout (ms)" hint="2,000–15,000.">
              <Input inputMode="numeric" value={policy.timeoutMs} onChange={(e) => setPolicy({ ...policy, timeoutMs: e.target.value.replace(/\D/g, "") })} />
            </Field>
          </div>
          {show("policy")}
          <Button type="submit" busy={busy === "policy"}>
            Save policy
          </Button>
        </form>
      </Panel>
    </div>
  );
}
