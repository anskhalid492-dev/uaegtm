import { AccessDenied } from "@/components/admin/access-denied";
import { Notice, PageHeader, Panel } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { lastAiFailure } from "@/lib/ai/diagnostics";
import { aiEnv } from "@/lib/ai/env";
import { AI_KEY_PREFIX, getAiSettings, masterKeys, viewOf } from "@/lib/ai/settings";
import { PrivacyKeyGenerator } from "../system-health/privacy-key";
import { AiIntegrations } from "./form";

export const dynamic = "force-dynamic";

// Admin → AI integrations (C-70). Keys are entered here, encrypted on the server with the
// AI_CONFIG_KEY_n Worker secret, and never shown again: this page only learns whether one is set.
export default async function AiIntegrationsPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const env = await aiEnv();
  const k = await masterKeys(env);
  const view = viewOf(await getAiSettings(env.DB), k.ok ? { ok: true } : { ok: false, reason: k.reason });
  const worker = env.APP_ENV === "production" ? "uaegtm" : "uaegtm-staging";
  const failure = await lastAiFailure(env.KV);
  return (
    <>
      <PageHeader
        title="AI integrations"
        description="OpenAI and Google Gemini power Habibi, the customer search assistant. One provider is active at a time; there's no automatic fallback. Every change and test is recorded in the audit log."
      />
      {!k.ok && (
        <Panel title="Encryption key needed" description="API keys are stored encrypted. Add the encryption key as a Worker secret before entering any provider key.">
          <Notice tone="warn">{k.reason}.</Notice>
          <PrivacyKeyGenerator nextVersion={1} worker={worker} prefix={AI_KEY_PREFIX} />
        </Panel>
      )}
      {failure && (
        <Panel title="Last provider error" description="The most recent failed Habibi or Habibi research request in the last 7 days. It holds the provider's own error text, never keys or customer messages.">
          <dl className="grid gap-2 text-sm sm:grid-cols-[10rem_minmax(0,1fr)]">
            <dt className="text-muted">When</dt><dd>{new Date(failure.at).toLocaleString("en-GB", { timeZone: "Asia/Dubai", dateStyle: "medium", timeStyle: "short" })} UAE</dd>
            <dt className="text-muted">Feature</dt><dd>{failure.feature === "research" ? "Habibi research" : "Habibi"}</dd>
            <dt className="text-muted">Provider and model</dt><dd>{failure.provider} · {failure.model}</dd>
            <dt className="text-muted">Failure</dt><dd className="font-mono text-xs">{failure.code}</dd>
            <dt className="text-muted">Provider said</dt><dd className="break-words font-mono text-xs">{failure.detail ?? "No details"}</dd>
          </dl>
        </Panel>
      )}
      <AiIntegrations initial={view} />
    </>
  );
}
