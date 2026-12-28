import type { Metadata } from "next";
import { ListChecks, LockOpen, MapPinned } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Notice } from "@/components/ui";
import { authConfig } from "@/lib/auth/config";
import { getAuthEnv } from "@/lib/auth/server";
import { getCustomerSession } from "@/lib/auth/session";
import { siteHome } from "@/lib/hosts";
import { isGated } from "@/lib/launch/controls";
import { safeNext } from "@/lib/auth/next-path";
import { copyFor } from "@/lib/marketing/inventory";
import { AuthShell } from "./auth-shell";
import { errorMessage } from "./messages";
import { SignInForm } from "./sign-in-form";

export const dynamic = "force-dynamic";
const copy = copyFor("log-in");
export const metadata: Metadata = { title: { absolute: copy.seoTitle }, description: copy.meta, robots: { index: false } };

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
    <AuthShell
      copy={copy}
      home={siteHome(env)}
      heading="Log in"
      intro={copy.body}
      showcase
      points={["Your saved lists, where you left them", "Unlocked contacts stay unlocked", "Every emirate in one search"]}
      benefits={[
        { icon: ListChecks, text: "Your saved lists, right where you left them." },
        { icon: LockOpen, text: "Contacts your workspace unlocked stay unlocked." },
        { icon: MapPinned, text: "Every emirate in one search." },
      ]}
      switcher={<>New to UAEGTM? <Link href={next === "/app" ? "/sign-up" : `/sign-up?next=${encodeURIComponent(next)}`} className="font-semibold text-olive underline decoration-olive/40 underline-offset-4 hover:decoration-olive">Create an account</Link></>}
    >
      <div>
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
            cta={copy.cta}
          />
        )}
      </div>
    </AuthShell>
  );
}
