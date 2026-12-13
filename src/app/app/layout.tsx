import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui";
import { getCustomerSession } from "@/lib/auth/session";
import { SignOutButton } from "./sign-out-button";

export const dynamic = "force-dynamic";

const SOON = ["People", "Companies", "Local businesses", "Saved lists", "Exports"];

export default async function CustomerLayout({ children }: { children: React.ReactNode }) {
  const { session, controls } = await getCustomerSession();
  if (controls.maintenance) redirect("/sign-in");
  if (!session) redirect("/sign-in");

  return (
    <div className="flex min-h-screen flex-col bg-white lg:flex-row">
      <aside aria-label="Product navigation" className="flex shrink-0 flex-col gap-6 border-b border-line bg-surface px-4 py-5 lg:min-h-screen lg:w-60 lg:border-b-0 lg:border-e">
        <Link href="/app" aria-label="UAEGTM home">
          <Logo size={17} />
        </Link>
        <nav className="flex flex-wrap gap-1 lg:flex-col">
          <Link href="/app" className="rounded px-2.5 py-2 text-sm font-medium text-brand-green-hover hover:bg-white">
            Home
          </Link>
          {SOON.map((n) => (
            <span key={n} className="hidden items-center justify-between gap-3 rounded px-2.5 py-2 text-sm text-muted lg:flex">
              {n}
              <span className="text-xs">Soon</span>
            </span>
          ))}
        </nav>
        <div className="space-y-2 border-t border-line pt-4 lg:mt-auto">
          <p className="truncate text-sm font-medium" title={session.user.email}>
            {session.user.email}
          </p>
          <div className="flex gap-3 text-sm">
            <Link href="/app/account" className="text-muted hover:text-ink">
              Account
            </Link>
            <SignOutButton />
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-5 py-8 lg:px-10">{children}</main>
    </div>
  );
}
