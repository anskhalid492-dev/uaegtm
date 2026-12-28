import type { Metadata } from "next";
import { Contact, ScanSearch, Wallet } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Notice } from "@/components/ui";
import { authConfig } from "@/lib/auth/config";
import { TERMS_VERSION } from "@/lib/legal/acceptance";
import { safeNext } from "@/lib/auth/next-path";
import { getAuthEnv } from "@/lib/auth/server";
import { getCustomerSession } from "@/lib/auth/session";
import { siteHome } from "@/lib/hosts";
import { isGated } from "@/lib/launch/controls";
import { copyFor } from "@/lib/marketing/inventory";
import { AuthShell } from "../sign-in/auth-shell";
import { errorMessage } from "../sign-in/messages";
import { SignInForm } from "../sign-in/sign-in-form";

// Sign up (C-103): the same secure email link / Google flow as log in (the first link creates the account,
// one account per verified email, C-40). Who may register is decided on the server by launch controls (C-39);
// this page only words it. An invitation is accepted through its own link, never here.
export const dynamic = "force-dynamic";
const copy = copyFor("sign-up");
export const metadata: Metadata = { title: { absolute: copy.seoTitle }, description: copy.meta, robots: { index: false } };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ error?: string | string[]; next?: string | string[] }> }) {
  const { session, controls } = await getCustomerSession();
  const params = await searchParams;
  const next = safeNext(params.next);
  if (session) redirect(next);
  const { env } = await getAuthEnv();
  const cfg = authConfig(env, "http://localhost");
  const raw = params.error;
  const error = Array.isArray(raw) ? raw.at(-1) : raw;
  const logIn = next === "/app" ? "/sign-in" : `/sign-in?next=${encodeURIComponent(next)}`;
  const site = siteHome(env).replace(/\/$/, "");

  return (
    <AuthShell
      copy={copy}
      home={siteHome(env)}
      heading="Create your account"
      intro={copy.body}
      showcase
      benefits={[
        { icon: ScanSearch, text: "Search and preview before spending credits." },
        { icon: Contact, text: "Reveal only the contacts you actually need." },
        { icon: Wallet, text: "No card details. No monthly subscriptions." },
      ]}
      switcher={<>Already have an account? <Link href={logIn} className="font-semibold text-olive underline decoration-olive/40 underline-offset-4 hover:decoration-olive">Log in</Link></>}
    >
      <div>
        {controls.maintenance ? (
          <Notice tone="warn" title="Down for maintenance">UAEGTM is being updated. Please try again shortly.</Notice>
        ) : !cfg.ok || !controls.customerSignIn || controls.registration === "closed" ? (
          <Notice tone="info" title="Sign-ups open soon">UAEGTM is preparing to launch. New accounts aren&apos;t open yet.</Notice>
        ) : controls.registration === "invite_only" ? (
          <Notice tone="info" title="Invitation only, for now">UAEGTM is open to invited teams. If you were invited, use the link in your invitation email.</Notice>
        ) : (
          <SignInForm
            siteKey={cfg.turnstile.siteKey}
            magicLinkEnabled={controls.magicLinkSignIn}
            googleEnabled={Boolean(cfg.google) && controls.googleSignIn}
            gated={isGated(controls)}
            initialError={error ? errorMessage(error) : null}
            next={next}
            mode="sign-up"
            cta={copy.cta}
            terms={{ version: TERMS_VERSION, termsUrl: `${site}/terms`, privacyUrl: `${site}/privacy-policy` }}
          />
        )}
      </div>
    </AuthShell>
  );
}

