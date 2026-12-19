import { Kanban } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FeatureState } from "@/components/app/feature-state";
import { HeaderBand } from "@/components/app/skyline-art";
import { Board, type BoardLead } from "@/components/leads/board";
import { buttonClass, Icon } from "@/components/ui";
import { getPreferences } from "@/lib/account/preferences";
import { isStatus } from "@/lib/leads/shared";
import { listLeads, teammates, todayIn, type FollowUp } from "@/lib/leads/service";
import { resolveRefs } from "@/lib/lists/resolve";
import { listLists } from "@/lib/lists/service";
import { privacyGuard, searchEnv } from "@/lib/search/env";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pipeline · UAEGTM" };

const FOLLOW: FollowUp[] = ["overdue", "today", "week", "none", "any"];
const kindOf = (ref: string): BoardLead["kind"] => (ref.startsWith("b2b:ct_") ? "people" : ref.startsWith("b2b:co_") ? "companies" : "businesses");

// The lead pipeline (P-22): leads this person can see (their records are in a list they can see),
// filtered on the server from the URL. Names come from what is published now; a record that was removed,
// unpublished or suppressed shows as "No longer available", never its details.
export default async function PipelinePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const prefs = await getPreferences(core, actor.userId);
  const today = todayIn(prefs.time.timezone);
  const status = sp.status && isStatus(sp.status) ? [sp.status] : undefined;
  const followUp = FOLLOW.includes(sp.followUp as FollowUp) ? (sp.followUp as FollowUp) : undefined;
  const owner = typeof sp.owner === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(sp.owner) ? sp.owner : undefined;
  const listId = typeof sp.list === "string" && /^lst_[a-z0-9]{1,40}$/.test(sp.list) ? sp.list : undefined;
  const [r, mates, lists] = await Promise.all([listLeads(core, actor, ws, { status, owner, followUp, listId }, today), teammates(core, ws), listLists(core, actor, ws)]);
  let leads: BoardLead[] | null = null;
  if (r.ok) {
    try {
      const env = await searchEnv();
      const resolved = await resolveRefs({ b2b: env.B2B_DB, local: env.LOCAL_DB, guard: await privacyGuard(env) }, r.leads.map((l) => l.ref));
      const byRef = new Map(resolved.map((x) => [x.ref, x]));
      leads = r.leads.map((l) => {
        const x = byRef.get(l.ref);
        const live = x && !("unavailable" in x) ? x : null;
        return { id: l.id, ref: l.ref, status: l.status, ownerId: l.ownerId, followUpOn: l.followUpOn, version: l.version, notes: l.notes, name: live?.name ?? null, detail: live?.detail ?? null, href: live?.href ?? null, kind: kindOf(l.ref) };
      });
    } catch {
      leads = null; // the privacy check couldn't run: show nothing rather than risk a removed record
    }
  }
  return (
    <div className="relative isolate space-y-5">
      <header className="relative -mx-4 flex flex-wrap items-center gap-4 px-4 pt-1 pb-6 sm:-mx-5 sm:px-5 lg:-mx-10 lg:-mt-14 lg:px-10 lg:pt-[4.25rem]">
        <HeaderBand className="bottom-0" />
        <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-mint-line bg-white text-forest shadow-[0_8px_20px_-14px_rgb(11_107_58/0.8)] sm:h-14 sm:w-14">
          <Icon icon={Kanban} className="h-6 w-6 sm:h-7 sm:w-7" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="text-[24px] font-bold leading-tight tracking-[-0.02em] sm:text-[30px]">Pipeline</h1>
          <p className="mt-0.5 text-[13.5px] text-muted sm:text-sm">Track the records in your lists from New to Won. Only your workspace sees statuses and notes.</p>
        </div>
        <Link href="/app/lists" className={buttonClass({ variant: "secondary" })}>
          Saved lists
        </Link>
      </header>
      {!r.ok || leads === null ? (
        <FeatureState kind="unavailable" what="pipeline" />
      ) : (
        <Suspense>
          <Board workspaceId={ws} initial={leads} mates={mates} lists={lists.ok ? lists.lists.map((l) => ({ id: l.id, name: l.name })) : []} today={today} truncated={r.truncated} />
        </Suspense>
      )}
    </div>
  );
}
