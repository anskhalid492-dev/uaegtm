import type { AccessDenial } from "@/lib/admin/access";

const copy: Record<AccessDenial, { title: string; body: string }> = {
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
  email_not_allowed: {
    title: "This account doesn't have admin access",
    body: "Ask the platform owner to add your email to the admin list.",
  },
};

export function AccessDenied({ reason, email }: { reason: AccessDenial; email?: string }) {
  const c = copy[reason];
  return (
    <main className="flex min-h-screen bg-white">
      <div aria-hidden className="w-1.5 bg-brand-red" />
      <div className="mx-auto flex max-w-md flex-col justify-center gap-3 px-6">
        <p className="text-sm text-muted">UAEGTM Admin</p>
        <h1 className="text-xl font-semibold">{c.title}</h1>
        <p className="text-sm text-muted">{c.body}</p>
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
