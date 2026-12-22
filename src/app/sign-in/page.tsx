import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo, Notice } from "@/components/ui";
import { authConfig } from "@/lib/auth/config";
import { getAuthEnv } from "@/lib/auth/server";
import { getCustomerSession } from "@/lib/auth/session";
import { siteHome } from "@/lib/hosts";
import { isGated } from "@/lib/launch/controls";
import { safeNext } from "@/lib/auth/next-path";
import { SignInForm } from "./sign-in-form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in · UAEGTM" };

const LINK = "That sign-in link has expired or was already used. Enter your email to get a new one.";
const NOT_LINKED =
  "An account with this email already exists, and Google hasn't confirmed this address is verified, so we didn't connect them. Sign in with an email link instead.";

/** Messages for the error codes Better Auth and our launch gate put on the redirect. */
function errorMessage(code: string): string {
  switch (code.toLowerCase()) {
    case "invalid_token":
    case "expired_token":
    case "attempts_exceeded":
      return LINK;
    case "account_not_linked":
    case "unable_to_link_account":
    case "email_doesn't_match":
    case "email_does_not_match":
      return NOT_LINKED;
    case "email_not_verified":
      return "Google hasn't verified this email address, so we can't use it to sign in. Use an email link instead.";
    case "access_denied":
      return "This account can't sign in right now. If you were invited, use the address the invitation was sent to.";
    case "method_off":
      return "That sign-in method isn't available right now. Try another one.";
    case "closed":
      return "Customer sign-in isn't open yet.";
    case "maintenance":
      return "UAEGTM is down for maintenance. Please try again shortly.";
    default:
      return "Sign-in didn't finish. Please try again.";
  }
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string | string[]; next?: string | string[] }> }) {
  const { session, controls } = await getCustomerSession();
  const params = await searchParams;
  const next = safeNext(params.next);
  if (session) redirect(next);
  const { env } = await getAuthEnv();
  const cfg = authConfig(env, "http://localhost");
  const raw = params.error;
  const error = Array.isArray(raw) ? raw.at(-1) : raw;

  return (
    <main className="flex min-h-screen flex-col bg-surface">
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 py-16">
        <Link href={siteHome(env)} className="self-start" aria-label="UAEGTM home">
          <Logo size={20} />
        </Link>
        <div className="mt-10 rounded border border-line bg-white p-7">
          <h1 className="text-xl font-semibold">Sign in to UAEGTM</h1>
          <p className="mt-1.5 text-sm text-muted">We&apos;ll email you a secure link. No password needed. New here? The same link creates your account.</p>
          <div className="mt-6">
            {controls.maintenance ? (
              <Notice tone="warn" title="Down for maintenance">UAEGTM is being updated. Please try again shortly.</Notice>
            ) : !cfg.ok || !controls.customerSignIn ? (
              <Notice tone="info" title="Sign-in isn't open yet">UAEGTM is preparing to launch. Customer accounts open soon.</Notice>
            ) : (
              <SignInForm
                siteKey={cfg.turnstile.siteKey}
                magicLinkEnabled={controls.magicLinkSignIn}
                googleEnabled={Boolean(cfg.google) && controls.googleSignIn}
                gated={isGated(controls)}
                initialError={error ? errorMessage(error) : null}
                next={next}
              />
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
