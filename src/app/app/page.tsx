/* eslint-disable @next/next/no-img-element -- small, pre-sized WebP files in public/home (C-72); next/image optimisation would need a paid image service on Workers (C-50) */
import type { Metadata } from "next";
import { Activity as ActivityIcon, ArrowRight, Bookmark, CalendarClock, Building2, ChartColumnIncreasing, Download, Layers, List, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { FeatureState } from "@/components/app/feature-state";
import { Habibi } from "@/components/habibi/habibi";
import { FollowUp, StatusPill } from "@/components/leads/board";
import { Icon } from "@/components/ui";
import { dataAccessFor } from "@/lib/access/server";
import { getAiSettings, habibiEnabled } from "@/lib/ai/settings";
import { getPreferences } from "@/lib/account/preferences";
import { FinishSetup } from "@/components/onboarding/finish-setup";
import { getWorkspacePreferences } from "@/lib/workspaces/preferences";
import { recentActivity, timeAgo, type Activity } from "@/lib/home/activity";
import { listLeads, todayIn } from "@/lib/leads/service";
import { resolveRefs } from "@/lib/lists/resolve";
import { privacyGuard, searchEnv } from "@/lib/search/env";
import { listLists, type List as ListT } from "@/lib/lists/service";
import { can } from "@/lib/workspaces/authz";
import { requireWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Home · UAEGTM" };

const ACTIVITY_ICON: Record<Activity["kind"], typeof List> = { list: List, export: Download, saved_search: Bookmark };

/** Real recorded events only (C-72): lists, this member's exports, saved searches. */
function RecentActivity({ items }: { items: Activity[] }) {
  return (
    <section aria-labelledby="activity-title" className="rounded-xl border border-line bg-white/95 p-4 text-start shadow-[0_12px_30px_-22px_rgb(23_23_23/0.4)]">
      <div className="flex items-center gap-2">
        <Icon icon={ActivityIcon} className="h-5 w-5 text-brand-green" />
        <h2 id="activity-title" className="text-base font-semibold">
          Recent activity
        </h2>
        <Link href="/app/lists" className="ms-auto inline-flex items-center gap-1 text-sm font-semibold text-brand-green hover:underline">
          View all
          <Icon icon={ArrowRight} />
        </Link>
      </div>
      {items.length === 0 ? (
        <div className="mt-4 rounded bg-surface px-3 py-4 text-sm">
          <p className="font-medium">No activity yet</p>
          <p className="mt-1 text-muted">Saved searches, lists and exports from your workspace show up here.</p>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {items.map((a) => (
            <li key={`${a.kind}-${a.href}-${a.at}`}>
              <Link href={a.href} className="flex items-center gap-3 rounded py-2.5 hover:bg-surface/60">
                <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-surface text-ink">
                  <Icon icon={ACTIVITY_ICON[a.kind]} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{a.title}</span>
                  <span className="block text-xs text-muted">
                    {a.detail} · {timeAgo(a.at)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Follow-ups assigned to this person that are due today or overdue (P-22), inside UAEGTM only: no email,
 * SMS or WhatsApp reminders. Hidden when there are none.
 */
async function FollowUps({ core, actor, ws, today }: { core: Parameters<typeof listLeads>[0]; actor: Parameters<typeof listLeads>[1]; ws: string; today: string }) {
  const [late, due] = await Promise.all([listLeads(core, actor, ws, { owner: "me", followUp: "overdue" }, today), listLeads(core, actor, ws, { owner: "me", followUp: "today" }, today)]);
  const items = [...(late.ok ? late.leads : []), ...(due.ok ? due.leads.filter((l) => l.status !== "won" && l.status !== "lost") : [])];
  if (items.length === 0) return null;
  let names = new Map<string, string>();
  try {
    const env = await searchEnv();
    const r = await resolveRefs({ b2b: env.B2B_DB, local: env.LOCAL_DB, guard: await privacyGuard(env) }, items.slice(0, 5).map((l) => l.ref));
    names = new Map(r.flatMap((x) => ("unavailable" in x ? [] : [[x.ref, x.name] as [string, string]])));
  } catch {
    names = new Map(); // privacy check unavailable: show counts and statuses, never names
  }
  const overdue = late.ok ? late.leads.length : 0;
  return (
    <section aria-labelledby="followups-title" className="rounded-2xl border border-mint-line bg-white p-4 shadow-[0_1px_3px_rgb(16_40_28/0.06)]">
      <div className="flex flex-wrap items-center gap-2">
        <Icon icon={CalendarClock} className="h-5 w-5 text-forest" />
        <h2 id="followups-title" className="text-base font-semibold">
          Your follow-ups
        </h2>
        <span className="text-sm text-muted">
          {overdue ? <span className="font-semibold text-danger">{overdue} overdue</span> : null}
          {overdue && items.length - overdue ? " · " : ""}
          {items.length - overdue ? `${items.length - overdue} due today` : ""}
        </span>
        <Link href={`/app/lists/pipeline?owner=me&followUp=${overdue ? "overdue" : "today"}`} className="ms-auto inline-flex items-center gap-1 text-sm font-semibold text-brand-green hover:underline">
          Open pipeline
          <Icon icon={ArrowRight} />
        </Link>
      </div>
      <ul className="mt-2 divide-y divide-line">
        {items.slice(0, 5).map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
            <span className="min-w-0 flex-1 truncate font-semibold">{names.get(l.ref) ?? "No longer available"}</span>
            <StatusPill status={l.status} />
            <FollowUp day={l.followUpOn} status={l.status} today={today} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const QUICK: { href: string; label: string; icon: typeof List }[] = [
  { href: "/app/search", label: "Explore UAE businesses", icon: Building2 },
  { href: "/app/people", label: "Find decision-makers", icon: Users },
  { href: "/app/lists", label: "Build prospect lists", icon: Layers },
  { href: "/app/companies", label: "Company research", icon: ChartColumnIncreasing },
];

// Home = the founder's concept (C-72): Habibi hero with mascot and recent activity, suggested
// searches, quick links and the UAE banner. Everything shown is the workspace's own data, read
// through the same services (and permission checks) as the rest of the app; no invented examples.
export default async function AppHome() {
  const { resolved, session, core, actor } = await requireWorkspacePage();
  if (resolved.kind !== "ok") return null; // the layout shows the suspension notice
  const { workspace, role } = resolved.context;
  const ws = workspace.id;
  const first = session.user.name?.trim().split(/\s+/)[0] ?? null;
  const canExport = can(role, "exports.create");
  const [lists, access, ai, emirates, categories, activity, prefs, wsPrefs] = await Promise.all([
    listLists(core, actor, ws),
    dataAccessFor(core),
    getAiSettings(core),
    core.prepare("SELECT code AS id, name_en AS label FROM emirates ORDER BY sort_order").all<{ id: string; label: string }>(),
    core.prepare("SELECT id, name_en AS label FROM taxonomy_nodes WHERE kind = 'category' AND status = 'active' ORDER BY name_en LIMIT 10000").all<{ id: string; label: string }>(),
    recentActivity(core, actor, ws, { canExport }),
    getPreferences(core, actor.userId),
    getWorkspacePreferences(core, ws),
  ]);
  // Only "Habibi is on" reaches the page: never keys, settings or which AI provider is used (founder, 2026-12-18).
  const enabled = habibiEnabled(ai);
  const own = lists.ok ? lists.lists.filter((l) => !l.system) : [];
  const listsOf = (kind: ListT["kind"]) => own.filter((l) => l.kind === kind).map((l) => ({ id: l.id, name: l.name }));
  const banner = !access.reveals || !access.exports ? <FeatureState kind="access_off" access={access} /> : undefined;

  return (
    <div className="space-y-8">
      {banner}
      {!prefs.onboardingCompletedAt && <FinishSetup step={prefs.onboardingStep} />}
      <Suspense>
        <Habibi
          workspaceId={ws}
          firstName={first}
          enabled={enabled}
          defaultScope={prefs.defaultSearch}
          // The workspace's first target emirate (setup / Settings → Preferences), for Habibi's example only.
          exampleEmirate={emirates.results.find((e) => wsPrefs.targetEmirates[0] && e.id === wsPrefs.targetEmirates[0])?.label ?? null}
          emirates={emirates.results}
          categories={categories.results}
          lists={{ people: listsOf("people"), companies: listsOf("companies"), local: listsOf("businesses") }}
          access={access}
          can={{ reveal: can(role, "credits.use"), export: canExport }}
          activity={<RecentActivity items={activity} />}
        />
      </Suspense>

      <FollowUps core={core} actor={actor} ws={ws} today={todayIn(prefs.time.timezone)} />

      <nav aria-label="Quick links" className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {QUICK.map((q) => (
          <Link
            key={q.href}
            href={q.href}
            className="group flex items-center gap-3 rounded border border-line bg-white px-5 py-4 font-semibold shadow-[0_1px_2px_rgb(23_23_23/0.05)] transition-shadow hover:border-line-strong hover:shadow-[0_8px_20px_-12px_rgb(23_23_23/0.35)]"
          >
            <Icon icon={q.icon} className="h-7 w-7 text-brand-green" />
            <span className="flex-1">{q.label}</span>
            <Icon icon={ArrowRight} className="text-brand-green transition-transform group-hover:translate-x-0.5" />
          </Link>
        ))}
      </nav>

      <section aria-labelledby="gateway-title" className="relative isolate overflow-hidden rounded border border-line bg-gradient-to-r from-white via-white to-[#f2f8f4]">
        <img src="/home/banner-flag.webp" alt="" aria-hidden width={316} height={158} className="pointer-events-none absolute inset-y-0 start-0 -z-10 h-full w-auto max-w-[30%] object-cover object-left [mask-image:linear-gradient(to_right,black_60%,transparent)]" />
        <img src="/home/banner-skyline.webp" alt="" aria-hidden width={344} height={158} className="pointer-events-none absolute inset-y-0 end-0 -z-10 hidden h-full w-auto object-cover object-right [mask-image:linear-gradient(to_left,black_70%,transparent)] md:block" />
        <div className="mx-auto flex max-w-2xl flex-col items-center px-6 py-8 text-center max-md:ms-[30%] max-md:items-start max-md:text-start sm:py-10">
          <h2 id="gateway-title" className="text-xl font-semibold tracking-tight sm:text-2xl">
            Your gateway to UAE business opportunities
          </h2>
          <p className="mt-1 text-base text-ink">Discover. Connect. Grow.</p>
          <Link href="/app/lists" className="mt-4 inline-flex h-10 items-center gap-2 rounded bg-brand-green px-5 font-semibold text-white hover:bg-brand-green-hover">
            Explore lists
            <Icon icon={ArrowRight} />
          </Link>
        </div>
      </section>
    </div>
  );
}
