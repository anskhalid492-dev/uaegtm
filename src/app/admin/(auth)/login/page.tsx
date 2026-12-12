import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AccessDenied } from "@/components/admin/access-denied";
import { AuthFrame } from "@/components/admin/auth-frame";
import { authMode, missingPasswordSecrets, passwordConfigFromEnv, type AdminAuthEnv } from "@/lib/admin/auth/config";
import { getAdminAccess } from "@/lib/admin/guard";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in · UAEGTM Admin", robots: { index: false, follow: false } };

export default async function AdminLoginPage() {
  const { env: rawEnv } = await getCloudflareContext({ async: true });
  const env = rawEnv as unknown as AdminAuthEnv & { TURNSTILE_SITE_KEY?: string };

  // Environments on Cloudflare Access sign in at the edge; this page doesn't exist there.
  if (authMode(env) !== "password") notFound();
  if (!passwordConfigFromEnv(env)) return <AccessDenied reason="setup_required" missing={missingPasswordSecrets(env)} />;
  if ((await getAdminAccess()).ok) redirect("/admin");

  return (
    <AuthFrame title="Sign in" description="Use your admin email, password and the 6-digit code from your authenticator app.">
      <LoginForm siteKey={env.TURNSTILE_SITE_KEY ?? ""} />
    </AuthFrame>
  );
}
