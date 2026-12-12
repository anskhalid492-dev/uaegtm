import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { AuthFrame } from "@/components/admin/auth-frame";
import { authMode, missingPasswordSecrets, passwordModeEmail, type AdminAuthEnv } from "@/lib/admin/auth/config";
import { SetupWizard } from "./setup-wizard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Set up sign-in · UAEGTM Admin", robots: { index: false, follow: false } };

// Only reachable while password sign-in is NOT set up. Everything is generated in
// the visitor's browser and nothing is saved, so a stranger who opens this page
// gains nothing. Once the three secrets exist, this page returns 404.
export default async function AdminSetupPage() {
  const { env: rawEnv } = await getCloudflareContext({ async: true });
  const env = rawEnv as unknown as AdminAuthEnv;

  if (authMode(env) !== "password") notFound();
  const email = passwordModeEmail(env);
  if (!email) return <AccessDenied reason="not_configured" />;
  const missing = missingPasswordSecrets(env);
  if (missing.length === 0) notFound();

  return (
    <AuthFrame
      title="Set up admin sign-in"
      description="Connect your authenticator app and choose a password. This page creates three secret values for you to add to the Worker. Nothing is sent or saved by this page."
    >
      <SetupWizard email={email} />
    </AuthFrame>
  );
}
