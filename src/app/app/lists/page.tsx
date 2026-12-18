/* eslint-disable @next/next/no-img-element -- decorative skyline; next/image's optimiser would need a paid service on Workers */
import { Layers } from "lucide-react";
import type { Metadata } from "next";
import { FeatureState } from "@/components/app/feature-state";
import { ListsBrowser } from "@/components/lists/lists-browser";
import { NewListButton } from "@/components/lists/list-manage";
import { Icon, Notice } from "@/components/ui";
import { listLists, MAX_LISTS_PER_WORKSPACE } from "@/lib/lists/service";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lists · UAEGTM" };

// Lists this person can see in the workspace: their own private lists, every shared list, and their
// "Saved" lists (one per kind, made the first time they save something). Counts are of those lists
// only; nothing here is estimated. Layout from the founder-approved preview (2026-12-18).
export default async function ListsPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const r = await listLists(core, actor, context.workspace.id);
  const lists = r.ok ? r.lists : [];
  const own = lists.filter((l) => !l.system).length;
  const full = own >= MAX_LISTS_PER_WORKSPACE;
  return (
    <div className="mx-auto max-w-[1320px] space-y-4">
      <header className="relative flex items-center gap-4 overflow-hidden rounded-xl border border-line bg-[linear-gradient(90deg,#fff_45%,#eef5fb)] px-4 py-4 sm:gap-[18px] sm:px-6 sm:py-[22px]">
        <img src="/home/hero-burj.webp" alt="" aria-hidden width={303} height={422} className="pointer-events-none absolute bottom-0 end-0 h-[130%] w-auto opacity-25 mix-blend-multiply [mask-image:linear-gradient(to_left,black_40%,transparent)] sm:opacity-50" />
        <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-green-tint text-brand-green sm:h-14 sm:w-14">
          <Icon icon={Layers} className="h-6 w-6 sm:h-7 sm:w-7" />
        </span>
        <div className="relative min-w-0">
          <h1 className="text-[26px] font-semibold leading-tight tracking-tight sm:text-[32px]">Lists</h1>
          <p className="text-sm text-muted sm:text-[15px]">
            Saved records and the lists you share with your workspace. Open one to export or reveal. {own.toLocaleString("en-US")} of {MAX_LISTS_PER_WORKSPACE} lists used.
          </p>
        </div>
      </header>
      {full && (
        <Notice tone="info" title="List limit reached">
          This workspace has {MAX_LISTS_PER_WORKSPACE} lists. Delete one you no longer need to make a new one.
        </Notice>
      )}
      {!r.ok ? (
        <FeatureState kind="unavailable" what="lists" />
      ) : (
        <ListsBrowser
          workspaceId={context.workspace.id}
          newList={<NewListButton workspaceId={context.workspace.id} disabled={full} />}
          lists={lists.map((l) => ({ id: l.id, name: l.name, kind: l.kind, shared: l.visibility === "workspace", saved: l.system === "saved", mine: l.mine, canManage: l.canManage, items: l.itemCount, updatedAt: l.updatedAt }))}
        />
      )}
    </div>
  );
}
