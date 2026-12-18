import { AccessDenied } from "@/components/admin/access-denied";
import { Notice, PageHeader, Panel } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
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
      <AiIntegrations initial={view} />
    </>
  );
}
