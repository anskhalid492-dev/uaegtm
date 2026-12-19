import { AccessDenied } from "@/components/admin/access-denied";
import { Notice, PageHeader, Panel } from "@/components/ui";
import { getAdminAccess } from "@/lib/admin/guard";
import { aiEnv } from "@/lib/ai/env";
import { AI_KEY_PREFIX, masterKeys } from "@/lib/ai/settings";
import { evStats } from "@/lib/verification/service";
import { evView, getEvSettings } from "@/lib/verification/settings";
import { PrivacyKeyGenerator } from "../system-health/privacy-key";
import { EmailVerification } from "./form";

export const dynamic = "force-dynamic";

// Admin → Email verification (C-80). The provider's API key is entered here, encrypted on the server
// and never shown again. When verification is on, every email reveal is checked before any charge.
export default async function EmailVerificationPage() {
  const access = await getAdminAccess();
  if (!access.ok) return <AccessDenied reason={access.reason} email={access.email} missing={access.missing} />;
  const env = await aiEnv();
  const k = await masterKeys(env);
  const [s, stats] = await Promise.all([getEvSettings(env.DB), evStats(env.DB)]);
  const worker = env.APP_ENV === "production" ? "uaegtm" : "uaegtm-staging";
  return (
    <>
      <PageHeader
        title="Email verification"
        description="When this is on, a customer's email reveal is verified with your provider before any credits are used. Invalid, disposable and failed checks are never charged. Every change and test is recorded in the audit log."
      />
      {!k.ok && (
        <Panel title="Encryption key needed" description="The provider key is stored encrypted with the same secret as the AI keys. Add it as a Worker secret first.">
          <Notice tone="warn">{k.reason}.</Notice>
          <PrivacyKeyGenerator nextVersion={1} worker={worker} prefix={AI_KEY_PREFIX} />
        </Panel>
      )}
      <EmailVerification initial={evView(s, k.ok ? { ok: true } : { ok: false, reason: k.reason })} initialStats={stats} />
    </>
  );
}
