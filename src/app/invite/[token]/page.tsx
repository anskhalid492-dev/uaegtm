import type { Metadata } from "next";
import Link from "next/link";
import { Logo, Notice, buttonClass } from "@/components/ui";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getCustomerSession } from "@/lib/auth/session";
import { siteHome } from "@/lib/hosts";
import { normalizeEmail } from "@/lib/launch/controls";
import { findByToken } from "@/lib/workspaces/invitations";
import { ROLE_LABELS } from "@/lib/workspaces/model";
import { coreDb } from "@/lib/workspaces/server";
import { AcceptInvitation } from "./accept";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Invitation · UAEGTM", robots: { index: false } };

/** Shows an invitation. Only someone signed in with the invited, verified address can accept it. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const inv = /^[A-Za-z0-9_-]{20,100}$/.test(token) ? await findByToken(await coreDb(), token) : null;
  const { session } = await getCustomerSession();
  const next = `/invite/${token}`;
  const home = siteHome((await getCloudflareContext({ async: true })).env);

  let body: React.ReactNode;
  if (!inv || inv.status === "revoked") {
    body = <Notice tone="error" title="This invitation isn't valid">It may have been withdrawn or replaced by a newer one. Ask the person who invited you to send a new invitation.</Notice>;
  } else if (inv.status === "accepted") {
    body = (
      <Notice tone="info" title="This invitation has already been used">
        If it was yours, <Link className="font-medium text-brand-green underline-offset-2 hover:underline" href="/app">open UAEGTM</Link>.
      </Notice>
    );
  } else if (inv.status === "expired") {
    body = <Notice tone="warn" title="This invitation has expired">Invitations last 7 days. Ask the person who invited you to resend it.</Notice>;
  } else if (inv.kind === "workspace" && inv.workspace_status !== "active") {
    body = <Notice tone="error" title="This workspace isn't available">Ask the person who invited you for help.</Notice>;
  } else {
    const what = inv.kind === "workspace" ? `join ${inv.workspace_name} as ${ROLE_LABELS[inv.role ?? "member"].toLowerCase()}` : "join the UAEGTM private beta";
    const who = inv.kind === "workspace" ? (inv.inviter_name?.trim() || "A colleague") : "The UAEGTM team";
    const lead = (
      <p className="text-sm text-muted">
        {who} invited <span className="font-medium text-ink">{inv.email}</span> to {what}.
      </p>
    );
    if (!session) {
      body = (
        <div className="space-y-4">
          {lead}
          <p className="text-sm text-muted">Sign in with that email address to accept.</p>
          <Link href={`/sign-in?next=${encodeURIComponent(next)}`} className={buttonClass({ variant: "primary" })}>
            Sign in to accept
          </Link>
        </div>
      );
    } else if (normalizeEmail(session.user.email) !== inv.email || !session.user.emailVerified) {
      body = (
        <div className="space-y-4">
          {lead}
          <Notice tone="warn" title="You're signed in with a different address">
            You&apos;re signed in as {session.user.email}. Sign out, then sign in as {inv.email} to accept.
          </Notice>
        </div>
      );
    } else {
      body = (
        <div className="space-y-4">
          {lead}
          <AcceptInvitation token={token} kind={inv.kind} />
        </div>
      );
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-surface">
      <div className="mx-auto w-full max-w-md flex-1 px-5 py-16">
        <Link href={home} aria-label="UAEGTM home">
          <Logo size={18} />
        </Link>
        <div className="mt-10 space-y-4 rounded border border-line bg-white p-7">
          <h1 className="text-xl font-semibold">Invitation</h1>
          {body}
        </div>
      </div>
    </main>
  );
}
