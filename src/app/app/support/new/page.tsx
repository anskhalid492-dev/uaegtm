import type { Metadata } from "next";
import Link from "next/link";
import { NewRequestForm } from "@/components/support/support";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";
import { SupportHeader } from "@/components/support/header";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "New support request · UAEGTM" };

export default async function NewSupportPage() {
  const { context } = await requireActiveWorkspacePage();
  return (
    <div className="mx-auto max-w-[760px] space-y-4">
      <nav aria-label="Breadcrumb" className="text-[13px] text-muted">
        <Link href="/app/support" className="hover:underline">Support</Link> <span aria-hidden>›</span> New request
      </nav>
      <SupportHeader title="New support request" description={`For the ${context.workspace.name} workspace. The UAEGTM team replies here and emails you a link.`} />
      <NewRequestForm workspaceId={context.workspace.id} />
    </div>
  );
}
