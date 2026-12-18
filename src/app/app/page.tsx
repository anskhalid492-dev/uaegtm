import type { Metadata } from "next";
import Link from "next/link";
import { FeatureState } from "@/components/app/feature-state";
import { Habibi } from "@/components/habibi/habibi";
import { OUTCOME } from "@/components/b2b/export-outcome";
import { Suspense } from "react";
import { Card, Credits, EmptyState, StatusBadge } from "@/components/ui";
import { dataAccessFor } from "@/lib/access/server";
import { getAiSettings } from "@/lib/ai/settings";
import { AI_PROVIDER_NAMES } from "@/lib/ai/types";
import { listExports, type ExportSummary } from "@/lib/b2b/exports";
import { creditSummary } from "@/lib/credits/reports";
import { formatUaeTime } from "@/lib/format";
import { listLists, type List } from "@/lib/lists/service";
import { can } from "@/lib/workspaces/authz";
import { requireWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Home · UAEGTM" };

const KIND_LABEL: Record<List["kind"], string> = {
  people: "People",
  companies: "Companies",
  businesses: "Local businesses",
};
const count = (n: number, one: string, many: string) =>
  `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const link = "font-medium text-brand-green underline-offset-2 hover:underline";

// Home = Habibi (C-70) + the workspace's own figures, lists and exports, read through the same services
// as the rest of the app (each checks membership and permissions again). A new workspace sees empty
// states, never examples. Habibi's results are the existing search components, embedded.
export default async function AppHome() {
  const { resolved, session, core, actor } = await requireWorkspacePage();
  if (resolved.kind !== "ok") return null; // the layout shows the suspension notice
  const { workspace, role } = resolved.context;
  const ws = workspace.id;
  const first = session.user.name?.trim().split(/\s+/)[0];
  const canExport = can(role, "exports.create");
  const [credits, lists, exports, access, ai, emirates, categories] = await Promise.all([
    can(role, "credits.view") ? creditSummary(core, ws) : null,
    listLists(core, actor, ws),
    canExport ? listExports(core, actor, ws) : null,
    dataAccessFor(core),
    getAiSettings(core),
    core.prepare("SELECT code AS id, name_en AS label FROM emirates ORDER BY sort_order").all<{ id: string; label: string }>(),
    core.prepare("SELECT id, name_en AS label FROM taxonomy_nodes WHERE kind = 'category' AND status = 'active' ORDER BY name_en LIMIT 500").all<{ id: string; label: string }>(),
  ]);
  // Only the active provider's name reaches the page (never keys or settings), and only when it's usable.
  const active = ai.active && ai.providers[ai.active].enabled && ai.providers[ai.active].key && ai.providers[ai.active].model ? AI_PROVIDER_NAMES[ai.active] : null;
  const all = lists.ok ? lists.lists : [];
  const saved = (kind: List["kind"]) =>
    all.find((l) => l.system === "saved" && l.kind === kind && l.mine)
      ?.itemCount ?? 0;
  const own = all.filter((l) => !l.system);
  const recentExports: ExportSummary[] = exports?.ok
    ? exports.exports.slice(0, 3)
    : [];
  const now = new Date().toISOString();
  const listsOf = (kind: List["kind"]) => own.filter((l) => l.kind === kind).map((l) => ({ id: l.id, name: l.name }));
  const banner = !access.reveals || !access.exports ? <FeatureState kind="access_off" access={access} /> : undefined;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-base font-semibold">{first ? `Welcome, ${first}` : "Welcome to UAEGTM"}</h1>
        <p className="text-sm text-muted">You&apos;re working in {workspace.name}.</p>
      </header>
      {banner}

      <Suspense>
        <Habibi
          workspaceId={ws}
          provider={active}
          emirates={emirates.results}
          categories={categories.results}
          lists={{ people: listsOf("people"), companies: listsOf("companies"), local: listsOf("businesses") }}
          access={access}
          can={{ reveal: can(role, "credits.use"), export: canExport }}
        />
      </Suspense>

      <section aria-labelledby="home-figures" className="space-y-3">
        <h2 id="home-figures" className="text-base font-semibold">
          At a glance
        </h2>
        <dl className="grid grid-cols-2 divide-line rounded border border-line bg-white sm:grid-cols-4 sm:divide-x">
          {credits && (
            <div className="px-4 py-3">
              <dt className="text-xs text-muted">Credits available</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums">
                <Link href="/app/credits" className="hover:underline">
                  <Credits value={credits.available} unit={false} />
                </Link>
                {credits.reserved > 0 && <span className="ms-2 text-xs font-normal text-muted">{credits.reserved.toLocaleString("en-US")} reserved</span>}
              </dd>
            </div>
          )}
          {(
            [
              ["Saved people", "people"],
              ["Saved companies", "companies"],
              ["Saved businesses", "businesses"],
            ] as const
          ).map(([label, kind]) => (
            <div key={kind} className="px-4 py-3">
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums">{saved(kind).toLocaleString("en-US")}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-label="Recent lists">
          <Card
            className="h-full"
            title="Recent lists"
            footer={
              own.length > 0 ? (
                <Link href="/app/lists" className={link}>
                  All lists
                </Link>
              ) : undefined
            }
          >
            {!lists.ok ? (
              <FeatureState kind="unavailable" what="lists" />
            ) : own.length === 0 ? (
              <EmptyState
                title="No lists yet"
                body="Build lists from search results or profiles. Shared lists are visible to everyone in this workspace."
                action={
                  <Link href="/app/lists" className={link}>
                    Create a list
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {own.slice(0, 3).map((l) => (
                  <li
                    key={l.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <span className="min-w-0">
                      <Link
                        href={`/app/lists/${l.id}`}
                        className="block truncate text-sm font-medium hover:underline"
                      >
                        {l.name}
                      </Link>
                      <span className="text-xs text-muted">
                        {KIND_LABEL[l.kind]} ·{" "}
                        {count(l.itemCount, "record", "records")} ·{" "}
                        {l.visibility === "workspace" ? "Shared" : "Only you"}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">
                      {formatUaeTime(l.updatedAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </section>

        {canExport && (
          <section aria-label="Your recent exports">
            <Card
              className="h-full"
              title="Your recent exports"
              footer={
                recentExports.length > 0 ? (
                  <Link href="/app/exports" className={link}>
                    All exports
                  </Link>
                ) : undefined
              }
            >
              {recentExports.length === 0 ? (
                <EmptyState
                  title="No exports yet"
                  body="Export a list or a selection of people or companies as CSV. You see the credit cost before anything is charged."
                />
              ) : (
                <ul className="divide-y divide-line">
                  {recentExports.map((e) => (
                    <li
                      key={e.id}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <span className="min-w-0 text-sm">
                        <span className="block font-medium">
                          {KIND_LABEL[e.kind]}:{" "}
                          {count(e.records, "record", "records")}
                        </span>
                        <span className="text-xs text-muted">
                          {formatUaeTime(e.createdAt)}
                        </span>
                      </span>
                      {e.status === "expired" || e.validUntil <= now ? (
                        <StatusBadge tone="neutral">Window ended</StatusBadge>
                      ) : e.lastOutcome ? (
                        <StatusBadge
                          tone={OUTCOME[e.lastOutcome]?.tone ?? "neutral"}
                        >
                          {OUTCOME[e.lastOutcome]?.label ?? e.lastOutcome}
                        </StatusBadge>
                      ) : (
                        <StatusBadge tone="pending">
                          Not downloaded yet
                        </StatusBadge>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>
        )}
      </div>

      {can(role, "members.invite") && (
        <p className="text-sm text-muted">
          Working with colleagues?{" "}
          <Link href="/app/settings/team" className={link}>
            Invite them to {workspace.name}
          </Link>
          . Lists, exports and credits belong to the workspace, so your team
          shares them.
        </p>
      )}
    </div>
  );
}
