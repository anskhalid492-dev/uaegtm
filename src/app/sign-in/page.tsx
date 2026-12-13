import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo, Notice } from "@/components/ui";
import { authConfig } from "@/lib/auth/config";
import { getAuthEnv } from "@/lib/auth/server";
import { getCustomerSession } from "@/lib/auth/session";
import { SignInForm } from "./sign-in-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in · UAEGTM" };

const ERRORS: Record<string, string> = {
  link: "That sign-in link has expired or was already used. Enter your email to get a new one.",
  google: "Google sign-in didn't finish. Try again, or use your email instead.",
};

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { session } = await getCustomerSession();
  if (session) redirect("/app");
  const { env } = await getAuthEnv();
  const cfg = authConfig(env, "http://localhost");
  const { error } = await searchParams;

  return (
    <main className="flex min-h-screen flex-col bg-surface">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 py-16">
        <Link href="/" className="self-start" aria-label="UAEGTM home">
          <Logo size={20} />
        </Link>
        <div className="mt-10 rounded border border-line bg-white p-7">
          <h1 className="text-xl font-semibold">Sign in to UAEGTM</h1>
          <p className="mt-1.5 text-sm text-muted">We&apos;ll email you a secure link. No password needed. New here? The same link creates your account.</p>
          <div className="mt-6">
            {cfg.ok ? (
              <SignInForm siteKey={cfg.turnstile.siteKey} googleEnabled={Boolean(cfg.google)} initialError={error ? (ERRORS[error] ?? ERRORS.link) : null} />
            ) : (
              <Notice tone="warn" title="Sign-in isn't available yet">Customer accounts are being set up. Please check back soon.</Notice>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
