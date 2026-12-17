import type { Metadata } from "next";
import Link from "next/link";
import { FeatureState } from "@/components/app/feature-state";
import { QuickSearch } from "@/components/app/quick-search";
import { OUTCOME } from "@/components/b2b/export-outcome";
import {
  Card,
  Credits,
  EmptyState,
  PageHeader,
  StatCard,
  StatusBadge,
} from "@/components/ui";
import { dataAccessFor } from "@/lib/access/server";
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

// The workspace's own data only, read through the same services as the rest of the app
// (each checks membership and permissions again). A new workspace sees empty states, never examples.
export default async function AppHome() {
  const { resolved, session, core, actor } = await requireWorkspacePage();
  if (resolved.kind !== "ok") return null; // the layout shows the suspension notice
  const { workspace, role } = resolved.context;
  const ws = workspace.id;
  const first = session.user.name?.trim().split(/\s+/)[0];
  const canExport = can(role, "exports.create");
  const [credits, lists, exports, access] = await Promise.all([
    can(role, "credits.view") ? creditSummary(core, ws) : null,
    listLists(core, actor, ws),
    canExport ? listExports(core, actor, ws) : null,
    dataAccessFor(core),
  ]);
  const all = lists.ok ? lists.lists : [];
  const saved = (kind: List["kind"]) =>
    all.find((l) => l.system === "saved" && l.kind === kind && l.mine)
      ?.itemCount ?? 0;
  const own = all.filter((l) => !l.system);
  const recentExports: ExportSummary[] = exports?.ok
    ? exports.exports.slice(0, 5)
    : [];
  const now = new Date().toISOString();

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader
        title={first ? `Welcome, ${first}` : "Welcome to UAEGTM"}
        description={`You're working in ${workspace.name}.`}
      />
      {(!access.reveals || !access.exports) && (
        <FeatureState kind="access_off" access={access} />
      )}

      <Card
        title="Search the UAE"
        description="People, companies and local businesses that UAEGTM has published."
      >
        <QuickSearch />
      </Card>

      <section aria-labelledby="home-figures" className="space-y-3">
        <h2 id="home-figures" className="text-base font-semibold">
          At a glance
        </h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {credits && (
            <Link
              href="/app/credits"
              className="rounded focus-visible:outline-2 focus-visible:outline-brand-green"
            >
              <StatCard
                className="h-full hover:border-line-strong"
                label="Credits available"
                value={<Credits value={credits.available} unit={false} />}
                hint={
                  credits.reserved > 0
                    ? `${credits.reserved.toLocaleString("en-US")} reserved`
                    : "Shared by the workspace"
                }
              />
            </Link>
          )}
          <StatCard
            label="Saved people"
            value={saved("people").toLocaleString("en-US")}
            hint="Only you see your saved records"
          />
          <StatCard
            label="Saved companies"
            value={saved("companies").toLocaleString("en-US")}
          />
          <StatCard
            label="Saved businesses"
            value={saved("businesses").toLocaleString("en-US")}
          />
        </div>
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
                {own.slice(0, 5).map((l) => (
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
