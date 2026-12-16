import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { B2BSearch } from "@/components/search/b2b-search";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "People · UAEGTM" };

export default async function PeoplePage() {
  const { core, context } = await requireActiveWorkspacePage();
  // Emirates come from the core database (never hardcoded).
  const emirates = await core.prepare("SELECT code AS id, name_en AS label FROM emirates ORDER BY sort_order").all<{ id: string; label: string }>();
  return (
    <>
      <PageHeader title="People" description="Search published UAE professionals by name, job title, seniority, function, location and company. Contact details stay hidden: only whether they are on file is shown." />
      <Suspense>
        <B2BSearch product="people" workspaceId={context.workspace.id} emirates={emirates.results} />
      </Suspense>
    </>
  );
}
