import type { Metadata } from "next";
import Link from "next/link";
import { FeatureState } from "@/components/app/feature-state";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { ExportsTable } from "@/components/b2b/exports-table";
import { dataAccessFor } from "@/lib/access/server";
import { listExports } from "@/lib/b2b/exports";
import { formatUaeTime } from "@/lib/format";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Exports · UAEGTM" };

export default async function ExportsPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const [r, access] = await Promise.all([
    listExports(core, actor, context.workspace.id),
    dataAccessFor(core),
  ]);
  const now = new Date().toISOString();
  return (
    <div className="space-y-6">
      <PageHeader
        title="Exports"
        description="Your own CSV exports in this workspace. Files are created when you download them and never kept on our servers. Download the same export again for free for 7 days."
      />
      {!access.exports && <FeatureState kind="access_off" access={{ reveals: true, exports: false }}>Earlier exports are listed for your records.</FeatureState>}
      <div>
        {!r.ok ? (
          <Notice tone="error">{r.message}</Notice>
        ) : r.exports.length === 0 ? (
          <EmptyState
            title="No exports yet"
            body="Export people or companies from a list or from search results."
            action={
              <Link href="/app/lists" className="text-brand-green hover:underline">
                Go to your lists
              </Link>
            }
          />
        ) : (
          <ExportsTable
            canDownload={access.exports}
            rows={r.exports.map((e) => ({
              id: e.id,
              kind: e.kind,
              fields: e.fields,
              records: e.records,
              excluded: e.excluded,
              credits: e.credits,
              created: formatUaeTime(e.createdAt),
              validUntil: formatUaeTime(e.validUntil),
              expired: e.status === "expired" || e.validUntil <= now,
              downloads: e.downloads,
              lastOutcome: e.lastOutcome,
            }))}
          />
        )}
      </div>
    </div>
  );
}
