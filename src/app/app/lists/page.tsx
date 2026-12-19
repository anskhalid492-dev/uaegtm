import { Bookmark } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { HeaderBand } from "@/components/app/skyline-art";
import { FeatureState } from "@/components/app/feature-state";
import { NewListButton } from "@/components/lists/list-manage";
import { SavedListsBrowser } from "@/components/lists/saved-lists-browser";
import type { SavedItem } from "@/components/lists/saved-model";
import { Icon, Notice } from "@/components/ui";
import { listLists, MAX_LISTS_PER_WORKSPACE } from "@/lib/lists/service";
import { listSavedSearches } from "@/lib/searches/saved";
import { summarizeSearch } from "@/lib/searches/summary";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Saved lists · UAEGTM" };

/** When this request was served: "updated in the last N days" counts back from here. */
function requestTime() {
  return Date.now();
}
const SEARCH_PATH = { people: "/app/people", companies: "/app/companies", local: "/app/search" } as const;

// Saved lists (founder brief, 2026-12-19): this person's lists of selected records and saved searches,
// both private and shared, from the two existing services (each checks workspace access and who may see
// what). They stay separate resources; the page only shows them together. Counts are real: list sizes
// come from the database; a saved search has no stored count because it runs again when opened.
export default async function SavedListsPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const ws = context.workspace.id;
  const [l, s, people, emirates] = await Promise.all([
    listLists(core, actor, ws),
    listSavedSearches(core, actor, ws),
    core.prepare(`SELECT u.id, u.name, u.email, p.avatar_key IS NOT NULL AS photo FROM workspace_members m JOIN "user" u ON u.id = m.user_id LEFT JOIN user_preferences p ON p.user_id = u.id WHERE m.workspace_id = ?`).bind(ws).all<{ id: string; name: string | null; email: string; photo: number }>(),
    core.prepare("SELECT code, name_en FROM emirates").all<{ code: string; name_en: string }>(),
  ]);
  const names = new Map(people.results.map((p) => [p.id, p.name?.trim() || p.email]));
  const owner = (id: string) => names.get(id) ?? "Former member";
  const photos = new Set(people.results.filter((p) => p.photo).map((p) => p.id));
  const emirateNames = Object.fromEntries(emirates.results.map((e) => [e.code, e.name_en]));
  const lists = l.ok ? l.lists : [];
  const searches = s.ok ? s.searches : [];
  const own = lists.filter((x) => !x.system).length;
  const full = own >= MAX_LISTS_PER_WORKSPACE;
  const items: SavedItem[] = [
    ...lists.map((x) => ({
      key: `list:${x.id}`,
      id: x.id,
      resource: "list" as const,
      name: x.name,
      kind: x.kind,
      summary: x.system ? "Records you saved with the bookmark" : "Selected records",
      records: x.itemCount,
      ownerId: x.createdBy,
      ownerName: owner(x.createdBy),
      ownerPhoto: photos.has(x.createdBy),
      mine: x.mine,
      shared: x.visibility === "workspace",
      system: x.system === "saved",
      canManage: x.canManage,
      updatedAt: x.updatedAt,
      href: `/app/lists/${x.id}`,
    })),
    ...searches.map((x) => {
      const q = new URLSearchParams(x.params);
      if (x.sort) q.set("sort", x.sort);
      return {
        key: `search:${x.id}`,
        id: x.id,
        resource: "search" as const,
        name: x.name,
        kind: x.product === "local" ? ("businesses" as const) : x.product,
        summary: summarizeSearch(x.product, x.params, emirateNames),
        records: null,
        ownerId: x.createdBy,
        ownerName: owner(x.createdBy),
        ownerPhoto: photos.has(x.createdBy),
        mine: x.mine,
        shared: x.visibility === "workspace",
        system: false,
        canManage: x.canManage,
        updatedAt: x.updatedAt,
        href: `${SEARCH_PATH[x.product]}${q.toString() ? `?${q}` : ""}`,
      };
    }),
  ];
  return (
    <div className="relative isolate mx-auto max-w-[1320px] space-y-5">
      <header className="relative -mx-4 flex items-center gap-4 px-4 pt-1 pb-6 sm:-mx-5 sm:px-5 lg:-mx-10 lg:-mt-14 lg:px-10 lg:pt-[4.25rem]">
        <HeaderBand className="bottom-0" />
        <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-mint-line bg-white text-forest shadow-[0_8px_20px_-14px_rgb(11_107_58/0.8)] sm:h-14 sm:w-14">
          <Icon icon={Bookmark} className="h-6 w-6 sm:h-7 sm:w-7" />
        </span>
        <div className="min-w-0">
          <h1 className="text-[24px] font-bold leading-tight tracking-[-0.02em] sm:text-[30px]">Saved lists</h1>
          <p className="mt-0.5 text-[13.5px] text-muted sm:text-sm">Your saved searches and prospect lists in one place.</p>
        </div>
      </header>
      {full && (
        <Notice tone="info" title="List limit reached">
          This workspace has {MAX_LISTS_PER_WORKSPACE} lists. Delete one you no longer need to make a new one.
        </Notice>
      )}
      {!l.ok || !s.ok ? (
        <FeatureState kind="unavailable" what="lists" />
      ) : (
        <Suspense>
          <SavedListsBrowser workspaceId={ws} items={items} newList={<NewListButton workspaceId={ws} disabled={full} />} now={requestTime()} />
        </Suspense>
      )}
    </div>
  );
}
