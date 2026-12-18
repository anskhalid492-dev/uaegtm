// Home "Recent activity" (C-72): only events UAEGTM already records, read through the same services
// (and permission checks) as the rest of the app. Nothing here records searches or anything new.
// - Lists this member can see, by when they last changed.
// - This member's own exports (if their role may export).
// - Saved searches this member can see, by when they were saved or changed.
import type { Db } from "@/lib/db/types";
import { listExports } from "@/lib/b2b/exports";
import { listLists } from "@/lib/lists/service";
import { listSavedSearches } from "@/lib/searches/saved";
import type { Actor } from "@/lib/workspaces/model";

export type Activity = { kind: "list" | "export" | "saved_search"; title: string; detail: string; at: string; href: string };

const KIND: Record<string, string> = { people: "people", companies: "companies", businesses: "businesses", local: "local businesses" };
const n = (v: number) => v.toLocaleString("en-US");

export async function recentActivity(core: Db, actor: Actor, workspaceId: string, opts: { canExport: boolean; limit?: number }): Promise<Activity[]> {
  const [lists, exports, searches] = await Promise.all([
    listLists(core, actor, workspaceId),
    opts.canExport ? listExports(core, actor, workspaceId) : Promise.resolve(null),
    listSavedSearches(core, actor, workspaceId),
  ]);
  const out: Activity[] = [];
  if (lists.ok)
    for (const l of lists.lists)
      // Empty system "Saved" lists that were never used aren't activity.
      if (!(l.system && l.itemCount === 0))
        out.push({ kind: "list", title: `${l.system ? "Saved" : "List"}: ${l.name}`, detail: `${n(l.itemCount)} ${l.itemCount === 1 ? "record" : "records"}`, at: l.updatedAt, href: `/app/lists/${l.id}` });
  if (exports?.ok)
    for (const e of exports.exports) out.push({ kind: "export", title: `Exported ${n(e.records)} ${KIND[e.kind] ?? "records"}`, detail: "CSV export", at: e.createdAt, href: "/app/exports" });
  if (searches.ok)
    for (const s of searches.searches) out.push({ kind: "saved_search", title: `Saved search: ${s.name}`, detail: `${s.product === "local" ? "Local businesses" : s.product === "people" ? "People" : "Companies"} · ${s.visibility === "workspace" ? "shared" : "private"}`, at: s.updatedAt, href: s.product === "local" ? `/app/search?${s.params}` : `/app/${s.product}?${s.params}` });
  return out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, opts.limit ?? 5);
}

/** "2h ago", "yesterday", "3d ago", else "12 Dec" (UAE time). */
export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 2 * 86_400) return "yesterday";
  if (s < 7 * 86_400) return `${Math.floor(s / 86_400)}d ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Dubai" });
}
