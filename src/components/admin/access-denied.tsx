import Link from "next/link";
import { redirect } from "next/navigation";
import type { AccessDenial } from "@/lib/admin/access";

const copy: Record<Exclude<AccessDenial, "signed_out">, { title: string; body: string }> = {
  not_configured: {
    title: "Admin access isn't set up for this environment",
    body: "Cloudflare Access settings are missing, so the admin panel is locked. See docs/operations/admin-access.md.",
  },
  missing_token: {
    title: "Sign in through Cloudflare Access",
    body: "This page is only reachable through the UAEGTM Cloudflare Access login.",
  },
  invalid_token: {
    title: "Your sign-in couldn't be verified",
    body: "Sign out of Cloudflare Access and sign in again.",
  },
  setup_required: {
    title: "Admin sign-in isn't set up yet",
    body: "The admin password and authenticator secrets haven't been added to this environment, so the admin panel is locked.",
  },
  email_not_allowed: {
    title: "This account doesn't have admin access",
    body: "Ask the platform owner to add your email to the admin list.",
  },
};

export function AccessDenied({ reason, email, missing }: { reason: AccessDenial; email?: string; missing?: string[] }) {
  if (reason === "signed_out") redirect("/admin/login");
  const c = copy[reason];
  return (
    <main className="flex min-h-screen bg-white">
      <div aria-hidden className="w-1.5 bg-brand-red" />
      <div className="mx-auto flex max-w-md flex-col justify-center gap-3 px-6">
        <p className="text-sm text-muted">UAEGTM Admin</p>
        <h1 className="text-xl font-semibold">{c.title}</h1>
        <p className="text-sm text-muted">{c.body}</p>
        {reason === "setup_required" && missing && missing.length > 0 && (
          <div className="text-sm text-muted">
            <p>The Worker can&apos;t read these secrets, or their values aren&apos;t in the expected format:</p>
            <ul className="mt-1 list-disc pl-5 font-mono text-xs text-ink">
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}
        {reason === "setup_required" && (
          <Link href="/admin/setup" className="text-sm font-medium text-brand-green underline underline-offset-4 hover:text-brand-green-hover">
            Set up admin sign-in
          </Link>
        )}
        {reason === "email_not_allowed" && (
          <p className="text-sm text-muted">
            {email ? (
              <>
                You&apos;re signed in as <span className="font-medium text-ink">{email}</span>.
              </>
            ) : (
              "Your sign-in didn't include an email address."
            )}
          </p>
        )}
      </div>
    </main>
  );
}
