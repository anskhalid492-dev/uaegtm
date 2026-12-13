import type { Metadata } from "next";
import Link from "next/link";
import { Notice, PageHeader } from "@/components/ui";
import { getCustomerSession } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Home · UAEGTM" };

export default async function AppHome() {
  const { session } = await getCustomerSession();
  return (
    <div className="max-w-3xl">
      <PageHeader title="Welcome to UAEGTM" description={`Signed in as ${session?.user.email ?? ""}.`} />
      <Notice tone="info" title="Your account is ready">
        Search for people, companies and local businesses across the UAE opens here when the product launches. Your account settings and active sessions are under{" "}
        <Link href="/app/account" className="font-medium text-brand-green underline-offset-2 hover:underline">
          Account
        </Link>
        .
      </Notice>
    </div>
  );
}
