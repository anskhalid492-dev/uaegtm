import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { ARTICLES } from "@/lib/help/articles";
import { getContactEmail } from "@/lib/settings/contact";
import { requireWorkspacePage } from "@/lib/workspaces/server";
import { HelpIndex } from "./index-list";

export const metadata: Metadata = { title: "Documentation · UAEGTM" };

export default async function HelpPage() {
  const { core } = await requireWorkspacePage();
  const contact = await getContactEmail(core);
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Documentation" description="How UAEGTM works: search, Habibi, reveals and credits, lists, exports, your team and settings." />
      <HelpIndex articles={ARTICLES.map(({ slug, title, summary, group }) => ({ slug, title, summary, group }))} />
      <p className="mt-8 text-sm text-muted">
        Can&rsquo;t find an answer?{" "}
        <Link className="font-medium text-brand-green hover:underline" href="/app/support/new">
          Open a support request
        </Link>{" "}
        or email{" "}
        <a className="font-medium text-brand-green hover:underline" href={`mailto:${contact}`}>
          {contact}
        </a>
        .
      </p>
    </div>
  );
}
