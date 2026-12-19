import type { Metadata } from "next";
import { Bookmark, Download, List } from "lucide-react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui";
import { SettingsPageHeader as PageHeader, SettingsPanel as Panel } from "@/components/settings/kit";
import { formatTimeFor } from "@/lib/account/preferences-shared";
import { getPreferences } from "@/lib/account/preferences";
import { can } from "@/lib/workspaces/authz";
import { requireActiveWorkspacePage } from "@/lib/workspaces/server";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Data & resources · UAEGTM" };

type Res = { id: string; name: string; kind: string; visibility: "private" | "workspace"; updated_at: string; owner: string | null; mine: number; items?: number };
const KIND: Record<string, string> = { people: "People", companies: "Companies", businesses: "Local businesses", local: "Local businesses", b2b_people: "People", b2b_companies: "Companies" };

// What the workspace keeps: lists and saved searches, shared with everyone or private to one person.
// Read-only overview; a person sees shared items and their own private ones, never someone else's.
export default async function ResourcesPage() {
  const { core, context, actor } = await requireActiveWorkspacePage();
  const timePrefs = (await getPreferences(core, actor.userId)).time;
  const fmt = (iso: string | null | undefined) => formatTimeFor(iso, timePrefs);
  const ws = context.workspace.id;
  const [lists, searches] = await Promise.all([
    core
      .prepare(`SELECT l.id, l.name, l.kind, l.visibility, l.updated_at, l.item_count AS items, u.name AS owner, (l.created_by = ?) AS mine FROM lists l LEFT JOIN "user" u ON u.id = l.created_by
                 WHERE l.workspace_id = ? AND l.deleted_at IS NULL AND l.system IS NULL AND (l.visibility = 'workspace' OR l.created_by = ?) ORDER BY l.visibility DESC, l.updated_at DESC LIMIT 200`)
      .bind(actor.userId, ws, actor.userId)
      .all<Res>(),
    core
      .prepare(`SELECT s.id, s.name, s.product AS kind, s.visibility, s.updated_at, u.name AS owner, (s.created_by = ?) AS mine FROM saved_searches s LEFT JOIN "user" u ON u.id = s.created_by
                 WHERE s.workspace_id = ? AND s.deleted_at IS NULL AND (s.visibility = 'workspace' OR s.created_by = ?) ORDER BY s.visibility DESC, s.updated_at DESC LIMIT 200`)
      .bind(actor.userId, ws, actor.userId)
      .all<Res>(),
  ]);
  const role = context.role;
  const table = (rows: Res[], what: string, link: (r: Res) => string | null) =>
    rows.length === 0 ? (
      <p className="text-sm text-muted">No {what} yet.</p>
    ) : (
      <div className="relative overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{what}</caption>
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th className="py-2 pr-3 font-medium">Name</th>
              <th className="py-2 pr-3 font-medium">Type</th>
              <th className="py-2 pr-3 font-medium">Access</th>
              <th className="py-2 pr-3 font-medium">Created by</th>
              <th className="py-2 font-medium">Updated (UAE)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const href = link(r);
              return (
                <tr key={r.id} className="border-b border-line last:border-0">
                  <td className="py-2.5 pr-3 font-medium">{href ? <Link className="hover:underline" href={href}>{r.name}</Link> : r.name}{r.items !== undefined && <span className="font-normal text-muted"> · {r.items}</span>}</td>
                  <td className="py-2.5 pr-3">{KIND[r.kind] ?? r.kind}</td>
                  <td className="py-2.5 pr-3"><StatusBadge tone={r.visibility === "workspace" ? "ok" : "neutral"}>{r.visibility === "workspace" ? "Shared with workspace" : "Only you"}</StatusBadge></td>
                  <td className="py-2.5 pr-3">{r.mine ? "You" : r.owner || "A member"}</td>
                  <td className="py-2.5 whitespace-nowrap text-muted">{fmt(r.updated_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  return (
    <div className="space-y-5">
      <PageHeader title="Data & resources" description="Lists and saved searches in this workspace: shared ones, and your private ones." />
      <Panel icon={List} title="Lists">{table(lists.results, "lists", (r) => `/app/lists/${r.id}`)}</Panel>
      <Panel icon={Bookmark} title="Saved searches">{table(searches.results, "saved searches", () => null)}</Panel>
      <Panel icon={Download} title="Exports and reveals">
        <ul className="space-y-1.5 text-sm">
          <li>Owners, admins and members can export and reveal contacts; every export and reveal uses workspace credits and is logged.</li>
          <li>Each member&rsquo;s spending can be turned off or capped in <Link className="font-medium text-brand-green hover:underline" href="/app/settings/credits">Credits &amp; spending</Link>.</li>
          <li>Exported files aren&rsquo;t stored: an export re-downloads free for 7 days by its creator only.</li>
          <li>You {can(role, "exports.create") ? "can" : "can't"} export in this workspace.</li>
        </ul>
      </Panel>
    </div>
  );
}
