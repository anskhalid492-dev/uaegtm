import { ArrowRight, Download, List } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { FeatureState } from "@/components/app/feature-state";
import { SkylineArt } from "@/components/app/skyline-art";
import { ExportsTable } from "@/components/b2b/exports-table";
import { Icon, Notice } from "@/components/ui";
import { dataAccessFor } from "@/lib/access/server";
import { listExports } from "@/lib/b2b/exports";
import { formatTimeFor } from "@/lib/account/preferences-shared";
import { getPreferences } from "@/lib/account/preferences";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Exports · UAEGTM" };

/** A CSV file, drawn for the empty state (UAEGTM's own drawing). */
function CsvFile() {
  return (
    <svg viewBox="0 0 120 120" width="96" height="96" aria-hidden fill="none" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" className="text-brand-green">
      <path d="M38 22h34l20 20v54a6 6 0 0 1-6 6H38a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6z" fill="#f2f8f4" />
      <path d="M72 22v14a6 6 0 0 0 6 6h14" />
      <rect x="20" y="58" width="48" height="24" rx="5" fill="currentColor" stroke="none" />
      <text x="44" y="75" textAnchor="middle" fontWeight="600" fontSize="14" fill="#fff" stroke="none">
        CSV
      </text>
      <path d="M100 14v8M106 24l-6 6M108 34h-8" strokeWidth="2.5" />
    </svg>
  );
}

// The member's own exports in this workspace (listExports checks the workspace and returns only the
// caller's). Files are streamed when downloaded and never stored; the same export downloads again
// for free for 7 days (C-57). Layout from the founder-approved preview (2026-12-18).
export default async function ExportsPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const timePrefs = (await getPreferences(core, actor.userId)).time;
  const fmt = (iso: string | null | undefined) => formatTimeFor(iso, timePrefs);
  const [r, access] = await Promise.all([listExports(core, actor, context.workspace.id), dataAccessFor(core)]);
  const now = new Date().toISOString();
  return (
    <div className="mx-auto max-w-[1320px] space-y-4">
      <header className="relative flex items-center gap-4 overflow-hidden pb-4 pt-1">
        <div aria-hidden className="pointer-events-none absolute bottom-0 end-0 h-24 w-[520px] max-w-full bg-[radial-gradient(70%_100%_at_100%_100%,#d7eedf_0,rgb(215_238_223/0)_70%)]" />
        <SkylineArt className="absolute bottom-0 end-6 h-[84px] w-[220px] text-[#7cc29a] opacity-45 lg:h-[110px] lg:w-[300px] lg:opacity-75" />
        <span aria-hidden className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-green-tint text-brand-green sm:h-[52px] sm:w-[52px]">
          <Icon icon={Download} className="h-6 w-6 sm:h-[26px] sm:w-[26px]" />
        </span>
        <div className="relative max-w-[560px]">
          <h1 className="text-[24px] font-semibold leading-tight tracking-tight sm:text-[30px]">Exports</h1>
          <p className="mt-1 text-[13px] text-muted sm:text-[14.5px]">Your own CSV exports in this workspace. Files are created when you download them and never kept on our servers. Download the same export again for free for 7 days.</p>
        </div>
      </header>
      {!access.exports && <FeatureState kind="access_off" access={{ reveals: true, exports: false }}>Earlier exports are listed for your records.</FeatureState>}
      {!r.ok ? (
        <Notice tone="error">{r.message}</Notice>
      ) : r.exports.length === 0 ? (
        <section aria-labelledby="exports-empty" className="relative flex flex-col items-center overflow-hidden rounded-[14px] border border-line bg-[#fcfdfc] px-5 pb-16 pt-14 text-center">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-[radial-gradient(60%_100%_at_15%_120%,#e3f2e8_0,rgb(227_242_232/0)_70%),radial-gradient(50%_100%_at_90%_130%,#e3f2e8_0,rgb(227_242_232/0)_70%)]" />
          <span className="relative">
            <CsvFile />
          </span>
          <h2 id="exports-empty" className="relative mt-3.5 text-[20px] font-semibold tracking-tight sm:text-[24px]">
            No exports yet
          </h2>
          <p className="relative mt-1.5 text-muted">Export people, companies or local businesses from a list or from search results, as CSV or to Google Sheets.</p>
          <Link href="/app/lists" className="relative mt-6 inline-flex h-[46px] items-center gap-2 rounded-[10px] bg-brand-green px-5 font-semibold text-white hover:bg-brand-green-hover">
            <Icon icon={List} />
            Go to your Lists
            <Icon icon={ArrowRight} />
          </Link>
        </section>
      ) : (
        <section aria-labelledby="exports-count" className="overflow-hidden rounded-[14px] border border-line bg-white">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line px-4 py-3">
            <h2 id="exports-count" className="text-[15px]">
              <strong className="font-semibold tabular-nums">{r.exports.length.toLocaleString("en-US")}</strong> {r.exports.length === 1 ? "export" : "exports"}
            </h2>
            <p className="text-[12.5px] text-muted">Only your own exports in this workspace</p>
          </div>
          <ExportsTable
            canDownload={access.exports}
            rows={r.exports.map((e) => ({
              id: e.id,
              kind: e.kind,
              fields: e.fields,
              records: e.records,
              excluded: e.excluded,
              credits: e.credits,
              created: fmt(e.createdAt),
              validUntil: fmt(e.validUntil),
              expired: e.status === "expired" || e.validUntil <= now,
              downloads: e.downloads,
              lastOutcome: e.lastOutcome,
              format: e.format,
              delivery: e.delivery,
              refunded: e.refunded,
            }))}
            workspaceId={context.workspace.id}
          />
        </section>
      )}
    </div>
  );
}
