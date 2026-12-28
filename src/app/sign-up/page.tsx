import type { Metadata } from "next";
import { Contact, ScanSearch, Wallet } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Notice } from "@/components/ui";
import { authConfig } from "@/lib/auth/config";
import { currentPrice } from "@/lib/credits/prices";
import { getCoreDb } from "@/lib/db/core";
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
  const rates = await liveRates();

  return (
    <AuthShell
      copy={copy}
      home={siteHome(env)}
      heading="Create your account"
      intro={copy.body}
      rates={rates}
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

/** What contacts cost, from the price service. Shown only when the prices are real and switched on (never test values). */
async function liveRates() {
  const core = await getCoreDb();
  const [email, phone, local] = await Promise.all(["b2b.email_reveal", "b2b.phone_reveal", "local.contact_reveal"].map((k) => currentPrice(core, k).catch(() => null)));
  const live = (p: typeof email) => (p && p.price.enabled && !p.price.is_test ? p.price.credits : null);
  const credits = (n: number) => `${n.toLocaleString("en-US")} credit${n === 1 ? "" : "s"}`;
  const rows = [
    { label: "Business email reveal", n: live(email) },
    { label: "Phone number reveal", n: live(phone) },
    { label: "Local business contact", n: live(local) },
  ].filter((r): r is { label: string; n: number } => r.n !== null);
  if (!rows.length) return null;
  return {
    rows: [{ label: "Search, filter and preview", value: "Free" }, ...rows.map((r) => ({ label: r.label, value: credits(r.n) }))],
    note: "You pay only for the contacts you reveal. No card to sign up, no subscription.",
  };
}
